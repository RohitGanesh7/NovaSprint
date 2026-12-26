# security/security_config.py
import os
import secrets
from typing import List

class SecurityConfig:
    """Central security configuration"""
    
    # JWT Settings
    SECRET_KEY: str = os.getenv("SECRET_KEY")
    if not SECRET_KEY:
        raise ValueError("❌ SECRET_KEY must be set in environment variables!")
    
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60  # Reduced from 1440 to 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # Password Policy
    PASSWORD_MIN_LENGTH: int = 8
    PASSWORD_MAX_LENGTH: int = 100
    PASSWORD_REQUIRE_UPPERCASE: bool = True
    PASSWORD_REQUIRE_LOWERCASE: bool = True
    PASSWORD_REQUIRE_DIGIT: bool = True
    PASSWORD_REQUIRE_SPECIAL: bool = True
    
    # Rate Limiting
    LOGIN_RATE_LIMIT: str = "5/minute"
    REGISTER_RATE_LIMIT: str = "3/minute"
    API_RATE_LIMIT: str = "100/minute"
    
    # CORS Settings
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "https://avarta.techoptima.ai"
    ]
    
    ALLOWED_METHODS: List[str] = ["GET", "POST", "PUT", "DELETE", "PATCH"]
    ALLOWED_HEADERS: List[str] = [
        "Authorization",
        "Content-Type",
        "Accept",
        "Origin",
        "X-Requested-With"
    ]
    
    # File Upload Settings
    MAX_FILE_SIZE: int = 10 * 1024 * 1024  # 10MB
    ALLOWED_EXTENSIONS: set = {'.jpg', '.jpeg', '.png', '.pdf', '.doc', '.docx'}
    ALLOWED_MIME_TYPES: List[str] = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
        "image/bmp",
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
    
    # Security Headers
    HSTS_MAX_AGE: int = 31536000  # 1 year
    
    # Trusted Hosts
    ALLOWED_HOSTS: List[str] = ["localhost", "127.0.0.1", "avartab.techoptima.ai"]
    
    # Account Lockout
    MAX_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_DURATION_MINUTES: int = 15

# Create singleton instance
security_config = SecurityConfig()


def _split_csv(value: str) -> List[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


# The address this server is published on, e.g. APP_DOMAIN=app.example.com
_domain = os.getenv("APP_DOMAIN", "").strip()
if _domain:
    security_config.ALLOWED_HOSTS = [*security_config.ALLOWED_HOSTS, _domain]
    security_config.ALLOWED_ORIGINS = [*security_config.ALLOWED_ORIGINS, f"https://{_domain}"]

# Render automatically injects RENDER_EXTERNAL_HOSTNAME
_render_host = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip()
if _render_host and _render_host not in security_config.ALLOWED_HOSTS:
    security_config.ALLOWED_HOSTS = [*security_config.ALLOWED_HOSTS, _render_host]

# Extra comma-separated hosts/origins for Render + Vercel deployments
_extra_hosts = _split_csv(os.getenv("ALLOWED_HOSTS", ""))
if _extra_hosts:
    security_config.ALLOWED_HOSTS = list(dict.fromkeys([*security_config.ALLOWED_HOSTS, *_extra_hosts]))

_extra_origins = _split_csv(os.getenv("ALLOWED_ORIGINS", ""))
if _extra_origins:
    security_config.ALLOWED_ORIGINS = list(dict.fromkeys([*security_config.ALLOWED_ORIGINS, *_extra_origins]))

_app_url = os.getenv("APP_URL", "").strip().rstrip("/")
if _app_url.startswith(("http://", "https://")) and _app_url not in security_config.ALLOWED_ORIGINS:
    security_config.ALLOWED_ORIGINS = [*security_config.ALLOWED_ORIGINS, _app_url]