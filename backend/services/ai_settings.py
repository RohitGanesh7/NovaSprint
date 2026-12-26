"""Which AI model the app uses. Set by the platform Super Admin; environment variables are the defaults."""
import base64
import hashlib
import os

from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy import select

import models
from core.config import settings

PROVIDERS = ("off", "ollama", "anthropic", "openai")
KEY = "ai"
DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-6"
# A company may use its own key, but only with these services: letting it type an address
# would let it make this server call machines on the server's own network.
COMPANY_PROVIDERS = {"anthropic": "", "openai": "https://api.openai.com/v1"}


def company_key(tenant_id: int) -> str:
    return f"{KEY}:tenant:{tenant_id}"


def _fernet() -> Fernet:
    digest = hashlib.sha256(f"{settings.SECRET_KEY}:ai-settings".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt(value: str) -> str:
    return _fernet().encrypt(value.encode()).decode()


def decrypt(value: str) -> str:
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken:  # SECRET_KEY changed: the key has to be entered again
        return ""


def _defaults() -> dict:
    base_url = os.getenv("OLLAMA_BASE_URL", "").strip()
    return {
        "provider": os.getenv("AI_PROVIDER", "").strip() or ("ollama" if base_url else "off"),
        "base_url": base_url,
        "model": os.getenv("OLLAMA_MODEL", "").strip(),
        "api_key": "",
    }


def stored_company(executor, tenant_id):
    table = models.AppSetting.__table__
    return executor.execute(select(table.c.value).where(table.c.key == company_key(tenant_id))).scalar()


def company_config(provider: str, model: str, api_key: str) -> dict:
    # No key means off: the company's text must not quietly go to another account instead.
    return {"provider": provider if api_key else "off", "model": model, "api_key": api_key,
            "base_url": COMPANY_PROVIDERS[provider], "own": True}


def load_for_project(executor, project_id: int) -> dict:
    table = models.Project.__table__
    return load(executor, executor.execute(select(table.c.tenant_id).where(table.c.id == project_id)).scalar())


def load(executor, tenant_id=None) -> dict:
    """The company's own settings if it saved some, else the platform's. `executor` is a Session or Connection."""
    own = stored_company(executor, tenant_id) if tenant_id is not None else None
    if own:
        return company_config(own["provider"], own["model"], decrypt(own["api_key"]))
    table = models.AppSetting.__table__
    stored = executor.execute(select(table.c.value).where(table.c.key == KEY)).scalar()
    config = _defaults()
    if stored:
        config.update(stored)
        config["api_key"] = decrypt(stored["api_key"]) if stored.get("api_key") else ""
    return config


def is_enabled(config: dict) -> bool:
    provider = config["provider"]
    if provider == "anthropic":
        return bool(config["model"] and (config["api_key"] or os.getenv("ANTHROPIC_API_KEY")))
    return provider in ("ollama", "openai") and bool(config["model"] and config["base_url"])
