import hashlib
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from security import security_config
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.database import get_db
from core.tenant_scope import is_platform_super_admin, reject_platform_super_admin
import models
import os, uuid
from services.billing import require_paid_up

# Security configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-here-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

# Roles allowed to approve/reject backlog & user stories (must match product-backlog governance).
USER_STORY_GOVERNANCE_ROLES = frozenset(
    {
        models.UserRole.PRODUCT_OWNER,
        models.UserRole.COMPANY_ADMIN,
        models.UserRole.SCRUM_MASTER,
        models.UserRole.PROJECT_MANAGER,
    }
)

_TENANT_APP_ROLES = frozenset(
    {
        models.UserRole.DEVELOPER,
        models.UserRole.TESTER,
        models.UserRole.COMPANY_ADMIN,
        models.UserRole.SCRUM_MASTER,
        models.UserRole.PROJECT_MANAGER,
        models.UserRole.PRODUCT_OWNER,
        models.UserRole.CLIENT,
    }
)


def effective_user_role(user: models.User) -> Optional[models.UserRole]:
    """Normalize role from ORM (enum or legacy string) for permission checks."""
    r = getattr(user, "role", None)
    if r is None:
        return None
    if isinstance(r, models.UserRole):
        return r
    if isinstance(r, str):
        key = r.strip()
        try:
            return models.UserRole(key)
        except ValueError:
            return None
    try:
        return models.UserRole(str(r).strip())
    except ValueError:
        return None


SPRINT_DELETE_ROLES = frozenset(
    {
        models.UserRole.COMPANY_ADMIN,
        models.UserRole.PRODUCT_OWNER,
    }
)

# Permanent deletes (bugs, projects, backlog items, epics, features, users, etc.) — not Scrum Master.
TENANT_RESOURCE_DELETE_ROLES = frozenset(
    {
        models.UserRole.COMPANY_ADMIN,
        models.UserRole.PRODUCT_OWNER,
        models.UserRole.PROJECT_MANAGER,
    }
)


# bcrypt rejects secrets longer than 72 bytes; normalize so hashing never crashes.
_BCRYPT_MAX_BYTES = 72


def _prepare_password_for_bcrypt(password: object) -> str:
    if password is None:
        raw = ""
    elif isinstance(password, str):
        raw = password
    else:
        raw = str(password)
    encoded = raw.encode("utf-8")
    if len(encoded) <= _BCRYPT_MAX_BYTES:
        return raw
    return hashlib.sha256(encoded).hexdigest()


def verify_password(plain_password, hashed_password):
    prepared = _prepare_password_for_bcrypt(plain_password)
    return pwd_context.verify(prepared, hashed_password)


def get_password_hash(password):
    prepared = _prepare_password_for_bcrypt(password)
    return pwd_context.hash(prepared)

# def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
#     to_encode = data.copy()
#     if expires_delta:
#         expire = datetime.utcnow() + expires_delta
#     else:
#         expire = datetime.utcnow() + timedelta(minutes=15)
#     to_encode.update({"exp": expire})
#     encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
#     return encoded_jwt
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    
    # ✅ ADD JTI (JWT ID) - Unique identifier for this token
    to_encode.update({
        "exp": expire,
        "jti": str(uuid.uuid4())  # ✅ GENERATE UNIQUE JTI
    })
    
    encoded_jwt = jwt.encode(
        to_encode, security_config.SECRET_KEY, algorithm=security_config.ALGORITHM
    )
    return encoded_jwt
def verify_token(token: str, credentials_exception):
    try:
        payload = jwt.decode(
            token,
            security_config.SECRET_KEY,
            algorithms=[security_config.ALGORITHM],
        )
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
        return email
    except JWTError:
        raise credentials_exception

# core/auth.py

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db),
                     request: Request = None):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        # Decode token
        payload = jwt.decode(
            token, 
            security_config.SECRET_KEY, 
            algorithms=[security_config.ALGORITHM]
        )
        email: str = payload.get("sub")
        jti: str = payload.get("jti")  # Get token's unique ID
        
        if email is None or jti is None:
            raise credentials_exception
        
        # Get user from database
        user = db.query(models.User).filter(models.User.email == email).first()
        if user is None:
            raise credentials_exception
        
        if jti not in (user.active_jtis or []):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session expired or logged out.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        if request is not None:
            require_paid_up(db, user, request.method, request.url.path)
        db.info["actor_id"] = user.id  # recorded in ticket history
        return user
        
    except JWTError:
        raise credentials_exception


def require_sprint_delete_access(current_user: models.User = Depends(get_current_user)):
    """Destructive sprint removal: Company Admin or Product Owner only."""
    reject_platform_super_admin(current_user)
    er = effective_user_role(current_user)
    if er not in SPRINT_DELETE_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Company Admin or Product Owner can delete sprints.",
        )
    return current_user


def require_tenant_resource_delete(current_user: models.User = Depends(get_current_user)):
    """Roles allowed to permanently delete tenant-owned records (not Scrum Master or Tester)."""
    reject_platform_super_admin(current_user)
    er = effective_user_role(current_user)
    if er not in TENANT_RESOURCE_DELETE_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to delete this resource.",
        )
    return current_user


def require_user_delete_access(current_user: models.User = Depends(get_current_user)):
    """User accounts: only tenant Company Admin or platform Super Admin (not Scrum Master, PM, PO, etc.)."""
    if is_platform_super_admin(current_user):
        return current_user
    reject_platform_super_admin(current_user)
    er = effective_user_role(current_user)
    if er != models.UserRole.COMPANY_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a Company Admin or platform Super Administrator can delete users.",
        )
    return current_user


def require_delete_eligible(current_user: models.User = Depends(get_current_user)):
    """Testers and Scrum Masters may create and update but must not delete these resources."""
    reject_platform_super_admin(current_user)
    er = effective_user_role(current_user)
    if er == models.UserRole.TESTER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Testers do not have permission to delete this resource.",
        )
    if er == models.UserRole.SCRUM_MASTER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Scrum Masters do not have permission to delete this resource.",
        )
    return current_user


def get_super_admin_user(current_user: models.User = Depends(get_current_user)):
    if not (
        getattr(current_user, "is_super_admin", False)
        or current_user.role == models.UserRole.SUPER_ADMIN
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super administrator access required",
        )
    return current_user


def get_admin_or_platform_super(current_user: models.User = Depends(get_current_user)):
    """Tenant COMPANY_ADMIN or platform Super Admin (e.g. account unlock)."""
    if getattr(current_user, "is_super_admin", False) or current_user.role == models.UserRole.SUPER_ADMIN:
        return current_user
    if current_user.role != models.UserRole.COMPANY_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )
    return current_user


def get_admin_user(current_user: models.User = Depends(get_current_user)):
    reject_platform_super_admin(current_user)
    if current_user.role != models.UserRole.COMPANY_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions"
        )
    return current_user
def get_all_user(current_user: models.User = Depends(get_current_user)):
    er = effective_user_role(current_user)
    if getattr(current_user, "is_super_admin", False) or er == models.UserRole.SUPER_ADMIN:
        return current_user
    if er not in _TENANT_APP_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this resource",
        )
    return current_user
def get_developer_user(current_user: models.User = Depends(get_current_user)):
    reject_platform_super_admin(current_user)
    if current_user.role not in [models.UserRole.COMPANY_ADMIN, models.UserRole.DEVELOPER]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions"
        )
    return current_user
def get_admin_and_scrum_master_user(current_user: models.User = Depends(get_current_user)):
    reject_platform_super_admin(current_user)
    er = effective_user_role(current_user)
    if er not in {
        models.UserRole.COMPANY_ADMIN,
        models.UserRole.SCRUM_MASTER,
        models.UserRole.PROJECT_MANAGER,
        models.UserRole.PRODUCT_OWNER,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this resource",
        )
    return current_user

def get_admin_and_scrum_master_and_dev_user(current_user: models.User = Depends(get_current_user)):
    reject_platform_super_admin(current_user)
    er = effective_user_role(current_user)
    if er not in {
        models.UserRole.COMPANY_ADMIN,
        models.UserRole.SCRUM_MASTER,
        models.UserRole.PROJECT_MANAGER,
        models.UserRole.DEVELOPER,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this resource",
        )
    return current_user

def get_tester_user(current_user: models.User = Depends(get_current_user)):
    reject_platform_super_admin(current_user)
    if current_user.role not in [models.UserRole.COMPANY_ADMIN, models.UserRole.TESTER]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions"
        )
    return current_user