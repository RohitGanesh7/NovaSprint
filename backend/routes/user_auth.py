
import datetime
import os
import dotenv
from fastapi import APIRouter, Depends, HTTPException, status, Request, BackgroundTasks  # ✅ Import Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import timedelta
from typing import List, Optional

from security.password_validator import password_validator
from security.rate_limiter import limiter
from security.security_logger import security_log
from security.security_config import security_config
import models
import schemas
from app.database import get_db
from core.auth import (
    get_password_hash,
    verify_password,
    create_access_token,
    get_current_user,
    get_admin_user,
    get_developer_user,
    get_all_user,
    get_admin_and_scrum_master_user,
    get_admin_or_platform_super,
    require_user_delete_access,
    oauth2_scheme,
)
from core.tenant_scope import ensure_actor_can_manage_target_user, is_platform_super_admin
from security.email_attack_tracker import email_tracker
# 💬 To enable IP tracking, uncomment:
# from security.email_attack_tracker import ip_tracker
from security.account_lock import account_lock
from security.credentials import (
    create_reset_token,
    generate_temporary_password,
    user_from_reset_token,
)
from jose import jwt
from dotenv import load_dotenv
from services.billing import require_feature, require_seat
from services.email_service import EmailService  # make sure this import exists

load_dotenv()

router = APIRouter(prefix="/auth", tags=["Authentication"])


from services.email_templates import EmailTemplates  # if you want to use a template



from dotenv import load_dotenv

load_dotenv()
APP_URL = (os.getenv("APP_URL") or "http://localhost:3000").rstrip("/")

def _tenant_name_for_user(db: Session, user: models.User) -> Optional[str]:
    if not user.tenant_id:
        return None
    row = db.query(models.Tenant).filter(models.Tenant.id == user.tenant_id).first()
    return row.name if row else None


def send_welcome_email(user: models.User, password: str) -> bool:
    """Email a new account its temporary password. Returns False if it was not sent."""
    try:
        subject, plain_text, html_body = EmailTemplates.welcome_user({
            "user_name": user.name,
            "email": user.email,
            "password": password,
            "login_url": f"{APP_URL}/login",
            "role": user.role.value if hasattr(user.role, "value") else str(user.role),
        })
        return EmailService.send_email(
            subject=subject, body=plain_text, to_email=user.email, html_body=html_body
        )
    except Exception as e:
        print(f"Error sending welcome email: {e}")
        return False


def _check_can_assign_role(actor: models.User, role) -> models.UserRole:
    """Nobody can grant platform access, and only a Company Admin can make another one."""
    try:
        role = models.UserRole(role)
    except ValueError:
        raise HTTPException(status_code=400, detail="Unknown role")
    if role == models.UserRole.SUPER_ADMIN or (
        role == models.UserRole.COMPANY_ADMIN and actor.role != models.UserRole.COMPANY_ADMIN
    ):
        raise HTTPException(status_code=403, detail="You cannot assign this role")
    return role


@router.post("/register")
@limiter.limit(security_config.REGISTER_RATE_LIMIT)
async def register(request: Request):
    """Accounts are created by invitation only: anyone could otherwise join an organization."""
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Sign-up is by invitation. Please ask your administrator to create your account.",
    )


@router.post("/users/create", response_model=schemas.UserCreated)
@limiter.limit(security_config.REGISTER_RATE_LIMIT)
async def create_user_for_tenant(
    request: Request,
    user: schemas.UserCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user),
):
    """Create a user inside the current tenant (admin / scrum master)."""
    if is_platform_super_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use Super Admin → Create Client to onboard a new organization.",
        )
    tid = getattr(current_user, "tenant_id", None)
    if tid is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not assigned to an organization.",
        )

    db_user = db.query(models.User).filter(models.User.email == user.email.lower()).first()
    if db_user:
        security_log.log_suspicious_activity(
            user.email,
            request.client.host,
            "Duplicate registration attempt (tenant admin)",
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    role = _check_can_assign_role(current_user, user.role)
    if role == models.UserRole.CLIENT:
        require_feature(db, tid, "clients")
    else:
        require_seat(db, tid)
    temporary_password = generate_temporary_password()
    hashed_password = get_password_hash(temporary_password)

    db_user = models.User(
        email=user.email.lower(),
        name=user.name,
        password=hashed_password,
        role=role,
        tenant_id=tid,
        is_super_admin=False,
        team_name=user.team_name,
        must_change_password=True,
    )

    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    from core.user_teams import sync_user_team_name_membership

    sync_user_team_name_membership(db, db_user, db_user.team_name)
    db.commit()
    db.refresh(db_user)

    email_sent = send_welcome_email(db_user, temporary_password)

    security_log.log_registration(user.email, request.client.host)
    created = schemas.UserCreated.model_validate(db_user)
    created.email_sent = email_sent
    # Shown once to the admin, so that the person can still sign in.
    created.temporary_password = None if email_sent else temporary_password
    return created


# @router.post("/register", response_model=schemas.UserResponse)
# @limiter.limit(security_config.REGISTER_RATE_LIMIT)
# async def register(request: Request, user: schemas.UserCreate, db: Session = Depends(get_db)):
#     try:
#         password_validator.validate(user.password)
#     except HTTPException as e:
#         raise HTTPException(
#             status_code=status.HTTP_400_BAD_REQUEST,
#             detail={
#                 "message": "Password validation failed",
#                 "errors": e.detail if isinstance(e.detail, list) else [e.detail]
#             }
#         )
    
#     db_user = db.query(models.User).filter(models.User.email == user.email).first()
#     if db_user:
#         security_log.log_suspicious_activity(
#             user.email, 
#             request.client.host, 
#             "Duplicate registration attempt"
#         )
#         raise HTTPException(
#             status_code=status.HTTP_400_BAD_REQUEST,
#             detail="Email already registered"
#         )
    
#     hashed_password = get_password_hash(user.password)
#     db_user = models.User(
#         email=user.email.lower(),
#         name=user.name,
#         password=hashed_password,
#         role=user.role
#     )
#     db.add(db_user)
#     db.commit()
#     db.refresh(db_user)
    
#     security_log.log_registration(user.email, request.client.host)
    
#     return db_user

@router.post("/login", response_model=schemas.UserWithToken)
@limiter.limit(os.getenv("LOGIN_RATE_LIMIT", "5/minute"))
async def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(), 
    db: Session = Depends(get_db)
):
    """Login endpoint with email blocking for non-existent accounts"""
    
    client_ip = request.client.host
    email_lower = form_data.username.lower()
    
    # Check if email is blocked
    if email_tracker.is_email_blocked(email_lower, db):
        remaining_time = email_tracker.get_block_remaining_time(email_lower, db)
        minutes = remaining_time // 60
        seconds = remaining_time % 60
        
        security_log.log_suspicious_activity(
            email_lower,
            client_ip,
            f"Login attempt on blocked email ({remaining_time}s remaining)"
        )
        
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "message": f"This email is temporarily blocked. Try again in {minutes}m {seconds}s",
                "blocked_until": (datetime.datetime.utcnow() + timedelta(seconds=remaining_time)).isoformat(),
                "remaining_seconds": remaining_time
            }
        )
    
    # Find user
    user = db.query(models.User).filter(
        models.User.email == email_lower
    ).first()
    
    if not user:
        block_result = email_tracker.record_failed_attempt(email_lower, client_ip, db)
        security_log.log_login_failure(email_lower, client_ip)
        
        if block_result["blocked"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "message": block_result["message"],
                    "blocked_until": block_result["blocked_until"].isoformat(),
                    "attempts": block_result["attempts"]
                }
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={
                    "message": block_result["message"],
                    "attempts": block_result["attempts"],
                    "remaining": block_result["remaining"]
                },
                headers={"WWW-Authenticate": "Bearer"},
            )
    
    # Check account lock
    if account_lock.is_account_locked(user):
        remaining_time = account_lock.get_lock_remaining_time(user)
        minutes = remaining_time // 60
        seconds = remaining_time % 60
        
        security_log.log_suspicious_activity(
            user.email,
            client_ip,
            f"Login attempt on locked account ({remaining_time}s remaining)"
        )
        
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "message": f"Account locked. Try again in {minutes}m {seconds}s",
                "locked_until": user.account_locked_until.isoformat(),
                "remaining_seconds": remaining_time
            }
        )
    
    # Verify password
    if not verify_password(form_data.password, user.password):
        lock_result = account_lock.record_failed_attempt(user, db)
        
        security_log.log_login_failure(
            user.email, 
            client_ip,
            f"Attempt {lock_result['attempts']}/{account_lock.MAX_ATTEMPTS}"
        )
        
        if lock_result["locked"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "message": lock_result["message"],
                    "locked_until": lock_result["unlock_time"].isoformat(),
                    "attempts": lock_result["attempts"]
                }
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={
                    "message": lock_result["message"],
                    "attempts": lock_result["attempts"],
                    "remaining": lock_result["remaining"]
                },
                headers={"WWW-Authenticate": "Bearer"},
            )
    
    # SUCCESS - Reset failed attempts
    account_lock.reset_failed_attempts(user, db)
    
    # Create access token
    access_token_expires = timedelta(minutes=security_config.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email}, 
        expires_delta=access_token_expires
    )
    
    # Decode to get JTI
    decoded = jwt.decode(
        access_token, 
        security_config.SECRET_KEY, 
        algorithms=[security_config.ALGORITHM]
    )
    new_jti = decoded.get("jti")
    
    # Enforce single session: remove previous active JTIs and set only the new one
    user.active_jtis = [new_jti]
    db.commit()
    
    # Log successful login
    security_log.log_login_success(user.email, client_ip)
    
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "role": user.role,
        "created_at": user.created_at,
        "team_name": user.team_name,
        "tenant_id": user.tenant_id,
        "tenant_name": _tenant_name_for_user(db, user),
        "is_super_admin": bool(
            getattr(user, "is_super_admin", False)
            or getattr(user, "role", None) == models.UserRole.SUPER_ADMIN
        ),
        "must_change_password": bool(getattr(user, "must_change_password", False)),
        "access_token": access_token,
        "token_type": "bearer"
    }

# @router.post("/login", response_model=schemas.UserWithToken)
# @limiter.limit("5/minute")  # Rate limiting (per IP)
# async def login(
#     request: Request,
#     form_data: OAuth2PasswordRequestForm = Depends(), 
#     db: Session = Depends(get_db)
# ):
#     """Login endpoint with email blocking for non-existent accounts"""
    
#     client_ip = request.client.host
#     email_lower = form_data.username.lower()
    
#     # ════════════════════════════════════════════════════════════════
#     # 💬 OPTIONAL: IP-based blocking (commented out for enterprise)
#     # ════════════════════════════════════════════════════════════════
#     # if ip_tracker.is_ip_banned(client_ip, db):
#     #     raise HTTPException(
#     #         status_code=status.HTTP_403_FORBIDDEN,
#     #         detail="Your IP has been temporarily banned due to suspicious activity."
#     #     )
    
#     # ✅ CHECK 1: Is this email temporarily blocked?
#     if email_tracker.is_email_blocked(email_lower, db):
#         remaining_time = email_tracker.get_block_remaining_time(email_lower, db)
#         minutes = remaining_time // 60
#         seconds = remaining_time % 60
        
#         security_log.log_suspicious_activity(
#             email_lower,
#             client_ip,
#             f"Login attempt on blocked email ({remaining_time}s remaining)"
#         )
        
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail={
#                 "message": f"This email is temporarily blocked. Try again in {minutes}m {seconds}s",
#                 "blocked_until": (datetime.utcnow() + timedelta(seconds=remaining_time)).isoformat(),
#                 "remaining_seconds": remaining_time
#             }
#         )
    
#     # Find user
#     user = db.query(models.User).filter(
#         models.User.email == email_lower
#     ).first()
    
#     if not user:
#         # ✅ TRACK FAILED ATTEMPT FOR NON-EXISTENT EMAIL
#         block_result = email_tracker.record_failed_attempt(email_lower, client_ip, db)
        
#         # Log the attempt
#         security_log.log_login_failure(email_lower, client_ip)
        
#         # ════════════════════════════════════════════════════════════════
#         # 💬 OPTIONAL: Also track by IP (commented out)
#         # ════════════════════════════════════════════════════════════════
#         # ip_tracker.record_failed_login(client_ip, email_lower, db)
        
#         # Return appropriate error
#         if block_result["blocked"]:
#             raise HTTPException(
#                 status_code=status.HTTP_403_FORBIDDEN,
#                 detail={
#                     "message": block_result["message"],
#                     "blocked_until": block_result["blocked_until"].isoformat(),
#                     "attempts": block_result["attempts"]
#                 }
#             )
#         else:
#             raise HTTPException(
#                 status_code=status.HTTP_401_UNAUTHORIZED,
#                 detail={
#                     "message": block_result["message"],
#                     "attempts": block_result["attempts"],
#                     "remaining": block_result["remaining"]
#                 },
#                 headers={"WWW-Authenticate": "Bearer"},
#             )
    
#     # User exists - Check account lock
#     if account_lock.is_account_locked(user):
#         remaining_time = account_lock.get_lock_remaining_time(user)
#         minutes = remaining_time // 60
#         seconds = remaining_time % 60
        
#         security_log.log_suspicious_activity(
#             user.email,
#             client_ip,
#             f"Login attempt on locked account ({remaining_time}s remaining)"
#         )
        
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail={
#                 "message": f"Account locked. Try again in {minutes}m {seconds}s",
#                 "locked_until": user.account_locked_until.isoformat(),
#                 "remaining_seconds": remaining_time
#             }
#         )
    
#     # Verify password
#     if not verify_password(form_data.password, user.password):
#         # Record failed attempt for EXISTING account
#         lock_result = account_lock.record_failed_attempt(user, db)
        
#         # ════════════════════════════════════════════════════════════════
#         # 💬 OPTIONAL: Also track by IP (commented out)
#         # ════════════════════════════════════════════════════════════════
#         # ip_tracker.record_failed_login(client_ip, user.email, db)
        
#         # Log the failure
#         security_log.log_login_failure(
#             user.email, 
#             client_ip,
#             f"Attempt {lock_result['attempts']}/{account_lock.MAX_ATTEMPTS}"
#         )
        
#         # Return appropriate error
#         if lock_result["locked"]:
#             raise HTTPException(
#                 status_code=status.HTTP_403_FORBIDDEN,
#                 detail={
#                     "message": lock_result["message"],
#                     "locked_until": lock_result["unlock_time"].isoformat(),
#                     "attempts": lock_result["attempts"]
#                 }
#             )
#         else:
#             raise HTTPException(
#                 status_code=status.HTTP_401_UNAUTHORIZED,
#                 detail={
#                     "message": lock_result["message"],
#                     "attempts": lock_result["attempts"],
#                     "remaining": lock_result["remaining"]
#                 },
#                 headers={"WWW-Authenticate": "Bearer"},
#             )
    
#     # SUCCESS - Reset failed attempts
#     account_lock.reset_failed_attempts(user, db)
    
#     # Create access token
#     access_token_expires = timedelta(minutes=security_config.ACCESS_TOKEN_EXPIRE_MINUTES)
#     access_token = create_access_token(
#         data={"sub": user.email}, 
#         expires_delta=access_token_expires
#     )
    
#     # Decode to get JTI
#     decoded = jwt.decode(
#         access_token, 
#         security_config.SECRET_KEY, 
#         algorithms=[security_config.ALGORITHM]
#     )
#     new_jti = decoded.get("jti")
    
#     # Update user's current JTI
#     user.current_jti = new_jti
#     db.commit()
    
#     # Log successful login
#     security_log.log_login_success(user.email, client_ip)
    
#     return {
#         "id": user.id,
#         "email": user.email,
#         "name": user.name,
#         "role": user.role,
#         "created_at": user.created_at,
#         "access_token": access_token,
#         "token_type": "bearer"
#     }

@router.post("/forgot-password")
@limiter.limit("3/minute")
async def forgot_password(
    request: Request,
    body: dict,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """
    Email a single-use reset link. The current password keeps working until the
    link is used, so nobody can lock a person out by typing their email here.
    Always returns the same answer, to avoid revealing whether an email exists.
    """
    email = str(body.get("email", "")).lower().strip()
    user = db.query(models.User).filter(models.User.email == email).first()

    if user:
        # After "#", so that the token is never sent to a web server or its logs.
        link = f"{APP_URL}/reset-password#token={create_reset_token(user)}"
        subject, plain_text, html_body = EmailTemplates.password_reset(
            {"user_name": user.name, "reset_link": link}
        )
        background_tasks.add_task(
            EmailService.send_email, subject, plain_text, user.email, html_body
        )

    return {"message": "If that email is registered, a password reset link has been sent."}


@router.post("/reset-password")
@limiter.limit("5/minute")
async def reset_password(
    request: Request,
    body: schemas.PasswordReset,
    db: Session = Depends(get_db),
):
    """Set a new password using the link from the reset email."""
    user = user_from_reset_token(db, body.token)
    if not user:
        raise HTTPException(
            status_code=400,
            detail="This reset link is invalid or has expired. Please request a new one.",
        )
    password_validator.validate(body.password)
    user.password = get_password_hash(body.password)
    user.must_change_password = False
    user.active_jtis = []  # sign out everywhere
    account_lock.reset_failed_attempts(user, db)
    db.commit()
    security_log.log_password_change(user.email, request.client.host)
    return {"message": "Your password has been changed. Please sign in."}


@router.post("/logout")
async def logout(
    request: Request,
    token: str = Depends(oauth2_scheme),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Logout current session only"""
    decoded = jwt.decode(token, security_config.SECRET_KEY, algorithms=[security_config.ALGORITHM])
    jti = decoded.get("jti")

    active = list(current_user.active_jtis or [])
    if jti in active:
        active.remove(jti)
    current_user.active_jtis = active
    db.commit()
    
    security_log.log_login_success(
        current_user.email, 
        request.client.host, 
        # "Logged out"
    )
    
    return {"message": "Successfully logged out"}

@router.get("/clients", response_model=List[schemas.UserResponse])
def get_all_clients(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user)  # or restrict to admin if needed
):
    """Return only users with the role 'client'."""
    
    query = db.query(models.User).filter(models.User.role == models.UserRole.CLIENT)
    clients = query.filter(models.User.tenant_id == current_user.tenant_id).all()
    
    if not clients:
        return []  # Return empty list (not an error)
    
    return clients

@router.get("/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    payload = schemas.UserResponse.model_validate(current_user)
    return payload.model_copy(update={"tenant_name": _tenant_name_for_user(db, current_user)})


@router.get("/users", response_model=List[schemas.UserResponse])
def get_all_users(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_all_user)
):
    query = db.query(models.User)
    if is_platform_super_admin(current_user):
        users = query.all()
    elif getattr(current_user, "tenant_id", None) is None:
        users = query.filter(models.User.tenant_id.is_(None)).all()
    else:
        users = query.filter(models.User.tenant_id == current_user.tenant_id).all()
    return users


@router.put("/profile", response_model=schemas.UserResponse)
@limiter.limit("10/minute")  # ✅ Add rate limiting
async def update_profile(
    request: Request,  # ✅ Add request parameter
    user_update: schemas.ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Update current user's profile"""
    if user_update.password:
        password_validator.validate(user_update.password)
        user_update.password = get_password_hash(user_update.password)
        current_user.must_change_password = False
        security_log.log_password_change(current_user.email, request.client.host)

    for key, value in user_update.dict(exclude_unset=True).items():
        if value is not None:
            setattr(current_user, key, value)

    db.commit()
    db.refresh(current_user)

    return current_user


@router.put("/users/{user_id}", response_model=schemas.UserResponse)
@limiter.limit("10/minute")
async def update_user(
    request: Request,
    user_id: int,
    user_update: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user)
):
    user = db.query(models.User).filter(models.User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    ensure_actor_can_manage_target_user(current_user, user)

    if (
        user.role == models.UserRole.COMPANY_ADMIN
        and current_user.role != models.UserRole.COMPANY_ADMIN
    ):
        raise HTTPException(status_code=403, detail="Only a Company Admin can change this account")

    if current_user.id == user.id and user_update.role and user_update.role != user.role:
        raise HTTPException(status_code=400, detail="You cannot change your own role")

    if user_update.name:
        user.name = user_update.name

    if user_update.email:
        user_update.email = user_update.email.lower().strip()
        exists = db.query(models.User).filter(
            models.User.email == user_update.email,
            models.User.id != user.id
        ).first()
        if exists:
            raise HTTPException(status_code=400, detail="Email already in use")
        user.email = user_update.email

    if user_update.password:
        password_validator.validate(user_update.password)
        user.password = get_password_hash(user_update.password)
        user.active_jtis = []

    if user_update.role and user_update.role != user.role:
        new_role = _check_can_assign_role(current_user, user_update.role)
        if user.role == models.UserRole.CLIENT and new_role != models.UserRole.CLIENT:
            require_seat(db, user.tenant_id)
        elif new_role == models.UserRole.CLIENT and user.role != new_role:
            require_feature(db, user.tenant_id, "clients")
        user.role = new_role
    
    # ✅ Handle team_name update
    if 'team_name' in user_update.model_fields_set:
        user.team_name = user_update.team_name

    from core.user_teams import sync_user_team_name_membership

    sync_user_team_name_membership(db, user, user.team_name)

    db.commit()
    db.refresh(user)

    return user


@router.delete("/users/{user_id}", response_model=schemas.UserDeleteResponse)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_user_delete_access),
):
    user = db.query(models.User).filter(models.User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if current_user.id == user.id:
        raise HTTPException(status_code=400, detail="You cannot delete yourself")

    if is_platform_super_admin(current_user):
        if getattr(user, "is_super_admin", False) or getattr(user, "role", None) == models.UserRole.SUPER_ADMIN:
            raise HTTPException(status_code=403, detail="Cannot delete a platform super administrator account")
    else:
        ensure_actor_can_manage_target_user(current_user, user)

    db.delete(user)
    db.commit()

    return {"detail": "User deleted successfully"}


@router.post("/unlock-account/{user_id}")
async def unlock_account(
    user_id: int,
    current_user: models.User = Depends(get_admin_or_platform_super),
    db: Session = Depends(get_db)
):
    """Admin endpoint to manually unlock a locked account"""
    
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if not is_platform_super_admin(current_user):
        ensure_actor_can_manage_target_user(current_user, user)
    
    if not account_lock.is_account_locked(user):
        return {"message": "Account is not locked"}
    
    account_lock.unlock_account(user, db)
    
    security_log.log_suspicious_activity(
        user.email,
        "admin",
        f"Account manually unlocked by {current_user.email}"
    )
    
    return {
        "message": f"Account {user.email} has been unlocked",
        "unlocked_by": current_user.email
    }