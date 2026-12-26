"""Refuse to start a public server with settings that would leave it open."""
import os

PRODUCTION = os.getenv("ENVIRONMENT", "").lower() == "production"


def problems(env) -> list:
    found = []
    secret = env.get("SECRET_KEY") or ""
    if len(secret) < 32 or "change" in secret.lower():
        found.append("SECRET_KEY must be a random value of at least 32 characters")
    password = env.get("SUPER_ADMIN_PASSWORD") or ""
    if password and (len(password) < 12 or "change" in password.lower()):
        found.append("SUPER_ADMIN_PASSWORD must be at least 12 characters and not the example value")
    if not (env.get("APP_URL") or "").startswith("https://"):
        found.append("APP_URL must be your https:// address (it is used in emailed links)")
    if (env.get("SEED_DEMO_USERS") or "").lower() == "true":
        found.append("SEED_DEMO_USERS must be false: demo accounts have public passwords")
    return found


def check_settings() -> None:
    if not PRODUCTION:
        return
    found = problems(os.environ)
    if found:
        raise SystemExit("Not starting. Fix these settings:\n- " + "\n- ".join(found))
