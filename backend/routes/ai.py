"""AI Analysis routes — wraps the ai_agent pipeline."""
from __future__ import annotations

import asyncio
import io
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

import models
from services import ai_settings, llm
from services.billing import require_feature
from app.database import get_db
from core.auth import get_current_user
from core.tenant_scope import get_project_for_user

# Make the ai_agent package importable from the main backend
_AI_AGENT_DIR = Path(__file__).resolve().parent.parent / "ai_agent"
if str(_AI_AGENT_DIR) not in sys.path:
    sys.path.insert(0, str(_AI_AGENT_DIR))

router = APIRouter(prefix="/ai", tags=["AI Analysis"])


# ---------------------------------------------------------------------------
# Permission helper
# ---------------------------------------------------------------------------

def _require_manager(current_user: models.User = Depends(get_current_user),
                     db: Session = Depends(get_db)) -> models.User:
    from core.tenant_scope import reject_platform_super_admin
    reject_platform_super_admin(current_user)
    allowed_roles = {
        models.UserRole.COMPANY_ADMIN,
        models.UserRole.PROJECT_MANAGER,
        models.UserRole.SCRUM_MASTER,
        models.UserRole.PRODUCT_OWNER,
    }
    if current_user.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins, project managers, scrum masters and product owners can run AI analysis.",
        )
    require_feature(db, current_user.tenant_id, "ai")
    return current_user


# ---------------------------------------------------------------------------
# JSON helpers
# ---------------------------------------------------------------------------

def _safe_parse_json(raw: Any, default: Any) -> Any:
    if not isinstance(raw, str):
        return raw if raw is not None else default
    text = raw.strip()
    text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*```$", "", text).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    for start_char, end_char in [('{', '}'), ('[', ']')]:
        idx = text.find(start_char)
        if idx == -1:
            continue
        ridx = text.rfind(end_char)
        if ridx != -1 and ridx > idx:
            try:
                return json.loads(text[idx:ridx + 1])
            except json.JSONDecodeError:
                continue
    return default


# ---------------------------------------------------------------------------
# Normalize ai_agent output → frontend format
# ---------------------------------------------------------------------------

def _normalize_epics(epics: List[Dict]) -> List[Dict]:
    """Convert ai_agent epic/feature/story structure to the format the frontend expects."""
    normalized = []
    for ei, epic in enumerate(epics):
        features = []
        for fi, feat in enumerate(epic.get("features", [])):
            stories = []
            for si, story in enumerate(feat.get("stories", [])):
                as_a = story.get("as_a", "user")
                i_want = story.get("i_want", story.get("title", ""))
                so_that = story.get("so_that", "business needs are fulfilled")
                description = f"As a {as_a}, I want {i_want} so that {so_that}."
                ac = story.get("acceptance_criteria", [])
                acceptance_criteria = "\n".join(ac) if isinstance(ac, list) else str(ac)
                stories.append({
                    "_id": story.get("id", f"story-{ei}-{fi}-{si}"),
                    "title": story.get("title", ""),
                    "description": description,
                    "acceptance_criteria": acceptance_criteria,
                    "effort_points": 3,
                    "priority": story.get("priority", "medium").lower(),
                    "sprint_index": 1,
                    # Keep original fields for richer display in the UI
                    "as_a": as_a,
                    "i_want": i_want,
                    "so_that": so_that,
                    "raw_acceptance_criteria": ac if isinstance(ac, list) else [],
                })
            features.append({
                "title": feat.get("title", ""),
                "description": feat.get("description", ""),
                "user_stories": stories,
            })
        normalized.append({
            "_id": epic.get("id", f"epic-{ei}"),
            "name": epic.get("title", ""),
            "description": epic.get("description", ""),
            "priority": "high",
            "features": features,
        })
    return normalized


# ---------------------------------------------------------------------------
# Synchronous pipeline — runs in a thread via asyncio.to_thread
# ---------------------------------------------------------------------------

def _run_pipeline(pdf_bytes: bytes) -> Dict[str, Any]:
    """Run the full ai_agent pipeline and return raw outputs."""
    # Import here so sys.path is already patched
    from pdf_parser import extract_text_from_pdf
    from chunker import chunk_text
    from requirement_extractor import extract_requirements
    from sprint_planner import create_sprint_plan
    from test_generator import generate_test_cases, generate_test_strategy

    print("[ai] Parsing PDF...")
    raw_text = extract_text_from_pdf(io.BytesIO(pdf_bytes))
    if not raw_text or len(raw_text.strip()) < 50:
        raise ValueError("Could not extract readable text from the PDF. Check that it is not a scanned image.")

    print("[ai] Chunking text...")
    chunks = chunk_text(raw_text)
    print(f"[ai] {len(chunks)} chunks created")

    print("[ai] Extracting requirements...")
    requirements = extract_requirements(chunks)
    reqs_str = requirements.get("raw", "{}") if isinstance(requirements, dict) else str(requirements)

    print("[ai] Generating sprint plan...")
    sprint_plan_raw = create_sprint_plan(reqs_str)

    print("[ai] Generating test cases...")
    test_cases_raw = generate_test_cases(reqs_str)

    print("[ai] Generating test strategy...")
    strategy = generate_test_strategy(reqs_str)

    return {
        "reqs_str": reqs_str,
        "sprint_plan_raw": sprint_plan_raw,
        "test_cases_raw": test_cases_raw,
        "strategy": strategy,
    }


# ---------------------------------------------------------------------------
# POST /ai/analyze/{project_id}  — upload PDF, run pipeline
# ---------------------------------------------------------------------------

@router.post("/analyze/{project_id}")
async def analyze_project(
    project_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(_require_manager),
) -> Dict[str, Any]:
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    pdf_bytes = await file.read()
    if len(pdf_bytes) < 100:
        raise HTTPException(status_code=422, detail="Uploaded file appears to be empty.")

    config = ai_settings.load(db, project.tenant_id)
    if config.get("own") and not ai_settings.is_enabled(config):
        raise HTTPException(status_code=400, detail="Your company's AI key has to be entered again in AI settings")
    from llm_client import chosen_model

    # With no model chosen anywhere, the OptGPT server in ai_agent/config.py is used as before.
    token = chosen_model.set((lambda prompt, limit: llm.complete_text(config, prompt, limit))
                             if ai_settings.is_enabled(config) else None)
    try:
        outputs = await asyncio.to_thread(_run_pipeline, pdf_bytes)
    except llm.AIError as exc:
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {exc}")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        print(f"[ai] analyze/{project_id} failed: {type(exc).__name__}: {exc}")
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {exc}")
    finally:
        chosen_model.reset(token)

    reqs_json = _safe_parse_json(outputs["reqs_str"], {"epics": []})
    if isinstance(reqs_json, str):
        reqs_json = _safe_parse_json(reqs_json, {"epics": []})

    raw_epics = reqs_json.get("epics", []) if isinstance(reqs_json, dict) else []
    epics = _normalize_epics(raw_epics)

    test_cases = _safe_parse_json(outputs["test_cases_raw"], {"cases": []})
    sprint_plan = _safe_parse_json(outputs["sprint_plan_raw"], None) or outputs["sprint_plan_raw"]

    story_count = sum(len(f.get("user_stories", [])) for e in epics for f in e.get("features", []))

    return {
        "epics": epics,
        "sprint_plan": sprint_plan,
        "test_cases": test_cases if isinstance(test_cases, dict) else {"cases": []},
        "strategy": outputs["strategy"],
        "stats": {
            "epic_count": len(epics),
            "feature_count": sum(len(e.get("features", [])) for e in epics),
            "story_count": story_count,
        },
    }


# ---------------------------------------------------------------------------
# POST /ai/create/{project_id}  — commit approved artifacts to DB
# ---------------------------------------------------------------------------

class _Story(BaseModel):
    title: str
    description: Optional[str] = None
    acceptance_criteria: Optional[str] = None
    effort_points: Optional[int] = 3
    priority: str = "medium"


class _Feature(BaseModel):
    title: str
    description: Optional[str] = None
    user_stories: List[_Story] = []


class _Epic(BaseModel):
    name: str
    description: Optional[str] = None
    features: List[_Feature] = []


class CreateRequest(BaseModel):
    epics: List[_Epic]


@router.post("/create/{project_id}")
def create_artifacts(
    project_id: int,
    body: CreateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(_require_manager),
) -> Dict[str, Any]:
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    epic_count = feature_count = story_count = 0

    for ep in body.epics:
        db_epic = models.Epic(
            name=ep.name,
            description=ep.description or "",
            project_id=project_id,
        )
        db.add(db_epic)
        db.flush()
        epic_count += 1

        for feat in ep.features:
            db_feat = models.Feature(
                title=feat.title,
                description=feat.description or "",
                project_id=project_id,
                epic_id=db_epic.id,
                created_by=current_user.id,
            )
            db.add(db_feat)
            db.flush()
            feature_count += 1

            for story in feat.user_stories:
                db_story = models.UserStory(
                    title=story.title,
                    description=story.description or "",
                    acceptance_criteria=story.acceptance_criteria or "",
                    story_points=story.effort_points or 3,
                    priority=story.priority,
                    project_id=project_id,
                    epic_id=db_epic.id,
                    approval_status=models.BacklogStatus.APPROVED,
                    created_by=current_user.id,
                )
                db.add(db_story)
                story_count += 1

    db.commit()

    return {
        "success": True,
        "created": {
            "epics": epic_count,
            "features": feature_count,
            "user_stories": story_count,
        },
    }
