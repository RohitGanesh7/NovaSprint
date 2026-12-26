from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from pathlib import Path
import os
import shutil

import models
from services.billing import require_project_room
import schemas
from app.database import get_db
from core.auth import (
    get_all_user,
    get_current_user,
    get_admin_and_scrum_master_user,
    require_tenant_resource_delete,
)
from core.tenant_scope import filter_projects_query, get_project_for_user
from core.project_members import validate_and_sync_project_members
from core.project_teams import sync_project_teams_and_members, get_project_team_ids
from core.project_status import refresh_projects_auto_status
from services.notification_helpers import (
    notify_project_created,
    get_project_team_members,
)
from core.workflow import is_done
from security.rate_limiter import limiter
from security.security_config import security_config
from security.file_validator import file_validator
from fastapi import Request

router = APIRouter(prefix="/projects", tags=["Projects"])

_BACKEND_ROOT = Path(__file__).resolve().parent.parent
PROJECT_UPLOAD_DIR = str(_BACKEND_ROOT / "uploads" / "projects")
os.makedirs(PROJECT_UPLOAD_DIR, exist_ok=True)

_PROJECT_DOC_EXTENSIONS = {
    ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv",
    ".png", ".jpg", ".jpeg", ".drawio", ".sql", ".md",
}

_ALLOWED_PROJECT_FIELDS = frozenset(
    {
        "title", "description", "start_date", "end_date", "status", "client_id",
        "dev_url", "uat_url", "git_frontend", "git_middle_tier", "git_db",
        "requirements_file", "analysis_output_file", "analysis_questions_file",
        "design_sad_file", "design_file2", "design_db_erd_file",
    }
)


_DOCUMENT_FIELDS = frozenset(
    {
        "requirements_file", "analysis_output_file", "analysis_questions_file",
        "design_sad_file", "design_file2", "design_db_erd_file",
    }
)


def _save_project_document(project_id: int, field_name: str, upload: UploadFile) -> str:
    ext = Path(upload.filename or "").suffix.lower()
    if ext not in _PROJECT_DOC_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type for {field_name}. Allowed: {', '.join(sorted(_PROJECT_DOC_EXTENSIONS))}",
        )
    upload.file.seek(0, 2)
    size = upload.file.tell()
    upload.file.seek(0)
    if size == 0:
        raise HTTPException(status_code=400, detail=f"File for {field_name} is empty.")
    if size > security_config.MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File for {field_name} exceeds max size of {security_config.MAX_FILE_SIZE // (1024 * 1024)}MB.",
        )
    safe_name = file_validator.sanitize_filename(upload.filename or "document")
    unique = f"project_{project_id}_{field_name}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}{ext}"
    dest = os.path.join(PROJECT_UPLOAD_DIR, unique)
    with open(dest, "wb") as buffer:
        shutil.copyfileobj(upload.file, buffer)
    return f"/uploads/projects/{unique}"


def _dump(project_schema):
    return (
        project_schema.model_dump()
        if hasattr(project_schema, "model_dump")
        else project_schema.dict()
    )


def _check_client(db: Session, client_id, tenant_id):
    """A project's client must belong to the same company."""
    if client_id is None:
        return
    client = db.get(models.User, client_id)
    if not client or client.tenant_id != tenant_id:
        raise HTTPException(status_code=400, detail="That client was not found in your organization")


def _project_response(db: Session, p: models.Project) -> schemas.ProjectResponse:
    mids = [
        r[0]
        for r in db.query(models.ProjectMember.user_id)
        .filter(models.ProjectMember.project_id == p.id)
        .order_by(models.ProjectMember.user_id)
        .all()
    ]
    pr = schemas.ProjectResponse.model_validate(p)
    tids = get_project_team_ids(db, p.id)
    return pr.model_copy(update={"member_user_ids": mids, "team_ids": tids})


@router.post("/", response_model=schemas.ProjectResponse)
@limiter.limit("20/minute")
async def create_project(
    request: Request,
    project: schemas.ProjectCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user),
):
    tid = getattr(current_user, "tenant_id", None)

    payload = _dump(project)
    member_ids = list(dict.fromkeys(payload.pop("member_user_ids", []) or []))
    team_ids = list(dict.fromkeys(payload.pop("team_ids", []) or []))
    # Documents are attached only by uploading them, never by naming a path.
    row = {
        k: v for k, v in payload.items()
        if k in _ALLOWED_PROJECT_FIELDS and k not in _DOCUMENT_FIELDS
    }

    _check_client(db, row.get("client_id"), tid)
    require_project_room(db, tid)

    db_project = models.Project(
        **row,
        owner_id=current_user.id,
        tenant_id=tid,
    )
    db.add(db_project)
    db.commit()
    db.refresh(db_project)

    if team_ids:
        sync_project_teams_and_members(db, db_project, team_ids=team_ids, member_user_ids=member_ids)
    else:
        sync_project_teams_and_members(db, db_project, member_user_ids=member_ids)
    db.commit()
    db.refresh(db_project)
    refresh_projects_auto_status(db, [db_project])

    try:
        team_members = await get_project_team_members(db, db_project.id)
        if team_members:
            await notify_project_created(db, db_project, current_user, team_members)
    except Exception as e:
        print(f"Error sending project creation notification: {e}")

    return _project_response(db, db_project)


@router.post("/{project_id}/setup-files", response_model=schemas.ProjectResponse)
@limiter.limit("10/minute")
async def upload_project_setup_files(
    request: Request,
    project_id: int,
    requirements_file: Optional[UploadFile] = File(None),
    analysis_output_file: Optional[UploadFile] = File(None),
    analysis_questions_file: Optional[UploadFile] = File(None),
    design_sad_file: Optional[UploadFile] = File(None),
    design_file2: Optional[UploadFile] = File(None),
    design_db_erd_file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user),
):
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    uploads = {
        "requirements_file": requirements_file,
        "analysis_output_file": analysis_output_file,
        "analysis_questions_file": analysis_questions_file,
        "design_sad_file": design_sad_file,
        "design_file2": design_file2,
        "design_db_erd_file": design_db_erd_file,
    }
    for field_name, upload in uploads.items():
        if upload and upload.filename:
            setattr(project, field_name, _save_project_document(project_id, field_name, upload))

    db.commit()
    db.refresh(project)
    return _project_response(db, project)


@router.get("/", response_model=List[schemas.ProjectResponse])
def get_projects(
    skip: int = 0,
    limit: int = 10,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_all_user),
):
    query = db.query(models.Project)
    query = filter_projects_query(db, query, current_user)
    projects = query.offset(skip).limit(limit).all()
    refresh_projects_auto_status(db, projects)
    return [_project_response(db, p) for p in projects]


@router.get("/{project_id}", response_model=schemas.ProjectResponse)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_all_user),
):
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )
    refresh_projects_auto_status(db, [project])
    return _project_response(db, project)


@router.put("/{project_id}", response_model=schemas.ProjectResponse)
def update_project(
    project_id: int,
    project_update: schemas.ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user),
):
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    update_data = (
        project_update.model_dump(exclude_unset=True)
        if hasattr(project_update, "model_dump")
        else project_update.dict(exclude_unset=True)
    )
    member_ids = update_data.pop("member_user_ids", None)
    team_ids = update_data.pop("team_ids", None)

    _check_client(db, update_data.get("client_id"), project.tenant_id)

    for key, value in update_data.items():
        if key in _DOCUMENT_FIELDS and value:
            continue  # may be cleared here, but only an upload can set it
        setattr(project, key, value)

    db.flush()

    if team_ids is not None:
        sync_project_teams_and_members(
            db, project, team_ids=team_ids, member_user_ids=member_ids or []
        )
    elif member_ids is not None:
        sync_project_teams_and_members(db, project, member_user_ids=member_ids)
    elif "client_id" in update_data:
        existing = [
            r[0]
            for r in db.query(models.ProjectMember.user_id).filter(
                models.ProjectMember.project_id == project.id
            ).all()
        ]
        validate_and_sync_project_members(db, project, existing)

    db.commit()
    db.refresh(project)
    refresh_projects_auto_status(db, [project])
    return _project_response(db, project)


@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_tenant_resource_delete),
):
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    db.delete(project)
    db.commit()
    return {"message": "Project deleted successfully"}


@router.get("/{project_id}/report", response_model=schemas.ProjectReport)
def get_project_report(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    refresh_projects_auto_status(db, [project])

    tasks = db.query(models.Task).filter(models.Task.project_id == project_id).all()

    task_report = {
        "total_tasks": len(tasks),
        "completed_tasks": len([t for t in tasks if is_done(t.status)]),
        "in_progress_tasks": len([t for t in tasks if t.status == models.TaskStatus.IN_PROGRESS]),
        "testing_tasks": len(
            [
                t
                for t in tasks
                if t.status
                in [models.TaskStatus.READY_FOR_TESTING, models.TaskStatus.TESTING]
            ]
        ),
        "tasks_by_status": {},
        "tasks_by_type": {},
    }

    for task_status in models.TaskStatus:
        count = len([t for t in tasks if t.status == task_status])
        task_report["tasks_by_status"][task_status.value] = count

    for task_type in models.TaskType:
        count = len([t for t in tasks if t.type == task_type])
        task_report["tasks_by_type"][task_type.value] = count

    completed_tasks = [
        t for t in tasks if is_done(t.status) and t.completed_at
    ]
    if completed_tasks:
        total_time = sum([(t.completed_at - t.created_at).days for t in completed_tasks])
        task_report["average_completion_time"] = total_time / len(completed_tasks)
    else:
        task_report["average_completion_time"] = None

    team_member_ids = set()
    for task in tasks:
        if task.assigned_to:
            team_member_ids.add(task.assigned_to)
        team_member_ids.add(task.created_by)

    team_members = db.query(models.User).filter(models.User.id.in_(team_member_ids)).all()

    return {
        "project": _project_response(db, project),
        "task_report": task_report,
        "team_members": team_members,
    }


@router.get("/{project_id}/members", response_model=List[schemas.UserResponse])
def get_project_members(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_all_user),
):
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    members = (
        db.query(models.User)
        .join(models.ProjectMember, models.User.id == models.ProjectMember.user_id)
        .filter(models.ProjectMember.project_id == project_id)
        .all()
    )

    return members
