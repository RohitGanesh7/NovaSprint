"""Choose the AI model: the platform Super Admin for everyone, or a company with its own key.

Only the Super Admin may enter an address, because the server connects to whatever is entered.
"""
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from app.database import get_db
from core.auth import get_current_user, get_super_admin_user
from security.rate_limiter import limiter
from services import ai_settings, llm
from services.billing import require_feature

router = APIRouter(prefix="/ai-settings", tags=["AI settings"])


class AISettings(BaseModel):
    provider: Literal["off", "ollama", "anthropic", "openai"]
    base_url: str = Field("", max_length=300)
    model: str = Field("", max_length=100)
    api_key: Optional[str] = Field(None, max_length=500)  # leave empty to keep the saved key


def _public(config):
    return {"provider": config["provider"], "base_url": config["base_url"], "model": config["model"],
            "has_api_key": bool(config["api_key"]), "enabled": ai_settings.is_enabled(config),
            "default_anthropic_model": ai_settings.DEFAULT_ANTHROPIC_MODEL}


def _merge(db, body: AISettings) -> dict:
    current = ai_settings.load(db)
    config = {"provider": body.provider, "base_url": body.base_url.strip(), "model": body.model.strip()}
    if config["provider"] in ("ollama", "openai"):
        if not config["base_url"].lower().startswith(("http://", "https://")):
            raise HTTPException(status_code=400, detail="The address must start with http:// or https://")
    if config["provider"] != "off" and not config["model"]:
        raise HTTPException(status_code=400, detail="Enter the model name")
    # A saved key is only ever sent to the place it was saved for.
    same_place = (current["provider"], current["base_url"]) == (config["provider"], config["base_url"])
    config["api_key"] = (body.api_key or "").strip() or (current["api_key"] if same_place else "")
    return config


@router.get("")
def read_settings(db: Session = Depends(get_db), _: models.User = Depends(get_super_admin_user)):
    return _public(ai_settings.load(db))


@router.put("")
def save_settings(body: AISettings, db: Session = Depends(get_db),
                  _: models.User = Depends(get_super_admin_user)):
    config = _merge(db, body)
    stored = {**config, "api_key": ai_settings.encrypt(config["api_key"]) if config["api_key"] else ""}
    row = db.get(models.AppSetting, ai_settings.KEY)
    if row:
        row.value = stored
    else:
        db.add(models.AppSetting(key=ai_settings.KEY, value=stored))
    db.commit()
    return _public(ai_settings.load(db))


@router.post("/test")
def test_settings(body: AISettings, db: Session = Depends(get_db),
                  _: models.User = Depends(get_super_admin_user)):
    """Send a tiny question to the model, using the values in the form."""
    schema = {"type": "object", "additionalProperties": False, "required": ["ok"],
              "properties": {"ok": {"type": "boolean"}}}
    try:
        llm.complete_json(_merge(db, body), "Reply with JSON only.", 'Return {"ok": true}.', schema)
    except llm.AIError as error:
        return {"ok": False, "message": str(error)}
    return {"ok": True, "message": "The model answered."}


class CompanyAI(BaseModel):
    provider: Literal["anthropic", "openai"]
    model: str = Field(min_length=1, max_length=100)
    api_key: Optional[str] = Field(None, max_length=500)  # leave empty to keep the saved key


def _company_admin(user: models.User = Depends(get_current_user)):
    if user.role != models.UserRole.COMPANY_ADMIN or user.tenant_id is None:
        raise HTTPException(status_code=403, detail="Only the company admin can change the AI key")
    return user


def _company_public(db, tenant_id):
    own = ai_settings.stored_company(db, tenant_id)
    return {"own": bool(own), "provider": own["provider"] if own else "anthropic",
            "model": own["model"] if own else "",
            "has_api_key": bool(own and ai_settings.decrypt(own["api_key"])),
            "platform_ai": ai_settings.is_enabled(ai_settings.load(db)),
            "default_anthropic_model": ai_settings.DEFAULT_ANTHROPIC_MODEL}


def _company_merge(db, tenant_id, body: CompanyAI) -> dict:
    model = body.model.strip()
    if not model:
        raise HTTPException(status_code=400, detail="Enter the model name")
    own = ai_settings.stored_company(db, tenant_id)
    # A saved key is only ever sent to the service it was saved for.
    saved = ai_settings.decrypt(own["api_key"]) if own and own["provider"] == body.provider else ""
    key = (body.api_key or "").strip() or saved
    if not key:
        raise HTTPException(status_code=400, detail="Paste the API key")
    return ai_settings.company_config(body.provider, model, key)


@router.get("/company")
def read_company(db: Session = Depends(get_db), user: models.User = Depends(_company_admin)):
    return _company_public(db, user.tenant_id)


@router.put("/company")
def save_company(body: CompanyAI, db: Session = Depends(get_db), user: models.User = Depends(_company_admin)):
    require_feature(db, user.tenant_id, "ai")
    config = _company_merge(db, user.tenant_id, body)
    stored = {"provider": config["provider"], "model": config["model"],
              "api_key": ai_settings.encrypt(config["api_key"])}
    row = db.get(models.AppSetting, ai_settings.company_key(user.tenant_id))
    if row:
        row.value = stored
    else:
        db.add(models.AppSetting(key=ai_settings.company_key(user.tenant_id), value=stored))
    db.commit()
    return _company_public(db, user.tenant_id)


@router.delete("/company")
def remove_company(db: Session = Depends(get_db), user: models.User = Depends(_company_admin)):
    """Forget the company's key and go back to the platform's AI."""
    row = db.get(models.AppSetting, ai_settings.company_key(user.tenant_id))
    if row:
        db.delete(row)
        db.commit()
    return _company_public(db, user.tenant_id)


@router.post("/company/test")
@limiter.limit("5/minute")
def test_company(request: Request, body: CompanyAI, db: Session = Depends(get_db),
                 user: models.User = Depends(_company_admin)):
    require_feature(db, user.tenant_id, "ai")
    schema = {"type": "object", "additionalProperties": False, "required": ["ok"],
              "properties": {"ok": {"type": "boolean"}}}
    try:
        llm.complete_json(_company_merge(db, user.tenant_id, body), "Reply with JSON only.", 'Return {"ok": true}.', schema)
    except llm.AIError as error:
        return {"ok": False, "message": str(error)}
    return {"ok": True, "message": "The model answered."}
