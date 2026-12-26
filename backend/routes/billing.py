"""Self sign-up, the company's Billing page, the owner's price settings and Razorpay notifications."""
import hashlib
import json
import os
import secrets
from datetime import datetime, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
from app.database import get_db
from core.auth import get_current_user, get_password_hash, get_super_admin_user
from core.tenant_scope import is_platform_super_admin
from security.password_validator import password_validator
from security.rate_limiter import limiter
from services import billing
from services.email_service import EmailService
from core.brand import BRAND

router = APIRouter(tags=["Billing"])
SIGNUP_LIMIT = os.getenv("SIGNUP_RATE_LIMIT", "5/hour")
CHECK_EMAIL = {"message": "Check your email for a link to finish creating your account. It works for 24 hours."}


class Signup(BaseModel):
    company: str = Field(min_length=2, max_length=200)
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr


class Confirm(BaseModel):
    token: str = Field(min_length=20, max_length=100)
    password: str = Field(max_length=100)


class Seats(BaseModel):
    seats: int = Field(ge=1, le=1000)
    plan: Literal["basic", "premium"] = "basic"


class Settings(BaseModel):
    price_inr: Optional[int] = Field(default=None, ge=1, le=100000)
    premium_price_inr: Optional[int] = Field(default=None, ge=1, le=100000)
    trial_days: int = Field(ge=0, le=90)
    signups_open: bool


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _app_url() -> str:
    return (os.getenv("APP_URL") or "http://localhost:3000").rstrip("/")


@router.get("/signup/info")
def signup_info(db: Session = Depends(get_db)):
    settings = billing.load_settings(db)
    info = {key: settings[key] for key in ("signups_open", "price_inr", "premium_price_inr", "trial_days")}
    return {**info, "free_users": billing.FREE_USERS, "free_projects": billing.FREE_PROJECTS}


@router.post("/signup")
@limiter.limit(SIGNUP_LIMIT)
def signup(request: Request, body: Signup, db: Session = Depends(get_db)):
    """Send a confirmation link. The answer is the same whether or not the address has an account."""
    if not billing.load_settings(db)["signups_open"]:
        raise HTTPException(status_code=403, detail="Sign-up is closed. Please contact us.")
    email = body.email.lower()
    db.query(models.PendingSignup).filter(models.PendingSignup.expires_at < datetime.utcnow()).delete()
    if db.query(models.User.id).filter(models.User.email == email).first():
        subject = f"You already have an {BRAND} account"
        text = (f"Someone tried to create an account with this address. You already have one.\n\n"
                f"Sign in or reset your password: {_app_url()}/login\n")
    else:
        token = secrets.token_urlsafe(32)
        pending = db.get(models.PendingSignup, email) or models.PendingSignup(email=email)
        pending.company, pending.name = body.company.strip(), body.name.strip()
        pending.token_hash = _hash(token)
        pending.expires_at = datetime.utcnow() + timedelta(hours=24)
        db.add(pending)
        subject = f"Confirm your email for {BRAND}"
        # Nothing typed into the form is quoted here, so it cannot be used to send messages to strangers.
        text = (f"Open this link to choose your password and finish creating your account:\n\n"
                f"{_app_url()}/confirm-signup#{token}\n\n"
                "The link works for 24 hours. If you did not ask for it, ignore this email.\n")
    db.commit()
    if not EmailService.send_email(subject=subject, body=text, to_email=email):
        raise HTTPException(status_code=503, detail="We could not send the email. Please try again later.")
    return CHECK_EMAIL


@router.post("/signup/confirm")
@limiter.limit("10/minute")
def confirm_signup(request: Request, body: Confirm, db: Session = Depends(get_db)):
    pending = db.query(models.PendingSignup).filter_by(token_hash=_hash(body.token)).with_for_update().first()
    if not pending or pending.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="This link has expired or was already used. Sign up again.")
    password_validator.validate(body.password)
    settings = billing.load_settings(db)
    try:
        tenant = models.Tenant(name=pending.company)
        db.add(tenant)
        db.flush()
        db.add(models.User(email=pending.email, name=pending.name, password=get_password_hash(body.password),
                           role=models.UserRole.COMPANY_ADMIN, tenant_id=tenant.id, is_super_admin=False))
        db.add(models.BillingAccount(tenant_id=tenant.id,
                                     trial_ends_at=datetime.utcnow() + timedelta(days=settings["trial_days"])))
        email = pending.email
        db.delete(pending)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="This address already has an account. Please sign in.")
    return {"email": email}


def _company_user(user: models.User = Depends(get_current_user)) -> models.User:
    if is_platform_super_admin(user) or not user.tenant_id:
        raise HTTPException(status_code=403, detail="Billing belongs to a company")
    return user


def _company_admin(user: models.User = Depends(_company_user)) -> models.User:
    if user.role != models.UserRole.COMPANY_ADMIN:
        raise HTTPException(status_code=403, detail="Only a Company Admin can manage billing")
    return user


def _iso(value):
    return value.isoformat() + "Z" if value else None


def _summary(db: Session, user: models.User) -> dict:
    account = billing.account_of(db, user.tenant_id)
    admin = user.role == models.UserRole.COMPANY_ADMIN
    plan = billing.plan_of(account)
    info = {"state": billing.state(db, account), "plan": plan, "can_manage": admin,
            "features": [name for name in billing.NEEDS if billing.allows(plan, name)],
            "free_users": billing.FREE_USERS, "free_projects": billing.FREE_PROJECTS}
    if account is None:
        return info
    info.update(trial_ends_at=_iso(account.trial_ends_at), paid_until=_iso(account.paid_until))
    if admin:
        settings = billing.load_settings(db)
        info.update(
            seats=billing.seat_limit(account), seats_used=billing.seats_used(db, user.tenant_id),
            status=account.status, cancel_requested=account.cancel_requested,
            subscribed_plan=account.plan, checkout_url=account.checkout_url,
            price_inr=settings["price_inr"], premium_price_inr=settings["premium_price_inr"],
            can_pay=billing.configured() and bool(settings["price_inr"] or settings["premium_price_inr"]),
        )
    return info


def _account_for(db: Session, user: models.User) -> models.BillingAccount:
    account = billing.account_of(db, user.tenant_id, lock=True)
    if account is None:
        raise HTTPException(status_code=400, detail="Your company is not billed through the app")
    return account


@router.get("/billing/status")
@limiter.exempt
def billing_status(db: Session = Depends(get_db), user: models.User = Depends(_company_user)):
    return _summary(db, user)


@router.post("/billing/subscribe")
def subscribe(body: Seats, db: Session = Depends(get_db), user: models.User = Depends(_company_admin)):
    account = _account_for(db, user)
    used = billing.seats_used(db, user.tenant_id)
    if body.seats < used:
        raise HTTPException(status_code=400, detail=f"You have {used} users. Buy at least {used} seats.")
    try:
        result = billing.subscribe(db, account, body.seats, body.plan)
    except billing.RazorpayError as error:
        raise HTTPException(status_code=502, detail=str(error))
    return {**result, **_summary(db, user)}


@router.post("/billing/cancel")
def cancel(db: Session = Depends(get_db), user: models.User = Depends(_company_admin)):
    try:
        billing.cancel(db, _account_for(db, user))
    except billing.RazorpayError as error:
        raise HTTPException(status_code=502, detail=str(error))
    return _summary(db, user)


@router.post("/billing/refresh")
def refresh(db: Session = Depends(get_db), user: models.User = Depends(_company_admin)):
    """Ask Razorpay now, for when its notification has not arrived."""
    try:
        billing.refresh(db, _account_for(db, user))
    except billing.RazorpayError as error:
        raise HTTPException(status_code=502, detail=str(error))
    return _summary(db, user)


@router.post("/billing/webhook")
@limiter.exempt
async def webhook(request: Request, db: Session = Depends(get_db)):
    body = await request.body()
    if not billing.valid_signature(body, request.headers.get("x-razorpay-signature", "")):
        raise HTTPException(status_code=400, detail="Bad signature")
    event_id = request.headers.get("x-razorpay-event-id") or hashlib.sha256(body).hexdigest()
    event_id = event_id[:100]
    if db.get(models.BillingEvent, event_id):
        return {"ok": True}
    try:
        subscription_id = json.loads(body)["payload"]["subscription"]["entity"]["id"]
    except (ValueError, KeyError, TypeError):
        return {"ok": True}  # not about a subscription
    account = billing.find_account(db, subscription_id)
    if account:
        try:  # notifications can arrive late or out of order, so read the current state
            billing.apply(db, account, billing.razorpay("GET", f"/subscriptions/{subscription_id}"))
        except billing.RazorpayError as error:
            raise HTTPException(status_code=502, detail=str(error))  # Razorpay will send it again
    db.add(models.BillingEvent(id=event_id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return {"ok": True}


def _owner_view(db: Session) -> dict:
    settings = billing.load_settings(db)
    rows = db.query(models.BillingAccount, models.Tenant.name).join(
        models.Tenant, models.Tenant.id == models.BillingAccount.tenant_id).order_by(models.Tenant.name)
    return {
        "price_inr": settings["price_inr"], "premium_price_inr": settings["premium_price_inr"],
        "trial_days": settings["trial_days"],
        "signups_open": settings["signups_open"], "payments_configured": billing.configured(),
        "webhook_configured": bool(os.getenv("RAZORPAY_WEBHOOK_SECRET")),
        "webhook_url": f"{_app_url()}/api/billing/webhook",
        "companies": [{
            "tenant_id": account.tenant_id, "name": name, "state": billing.state(db, account),
            "plan": billing.plan_of(account),
            "seats": billing.seat_limit(account), "seats_used": billing.seats_used(db, account.tenant_id),
            "trial_ends_at": _iso(account.trial_ends_at), "paid_until": _iso(account.paid_until),
        } for account, name in rows],
    }


@router.get("/super-admin/billing")
def owner_billing(db: Session = Depends(get_db), _: models.User = Depends(get_super_admin_user)):
    return _owner_view(db)


@router.put("/super-admin/billing")
def save_owner_billing(body: Settings, db: Session = Depends(get_db), _: models.User = Depends(get_super_admin_user)):
    billing.save_settings(db, body.model_dump())
    return _owner_view(db)


@router.post("/super-admin/billing/{tenant_id}/extend-trial")
def extend_trial(tenant_id: int, db: Session = Depends(get_db), _: models.User = Depends(get_super_admin_user)):
    account = billing.account_of(db, tenant_id, lock=True)
    if not account:
        raise HTTPException(status_code=404, detail="This company is not billed")
    account.trial_ends_at = max(account.trial_ends_at, datetime.utcnow()) + timedelta(days=14)
    db.commit()
    return _owner_view(db)


@router.post("/super-admin/billing/{tenant_id}/make-free")
def make_free(tenant_id: int, db: Session = Depends(get_db), _: models.User = Depends(get_super_admin_user)):
    billing.close_account(db, tenant_id)
    return _owner_view(db)
