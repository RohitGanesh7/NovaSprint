"""Plans for companies that sign up themselves: Free, or Basic and Premium paid monthly per user through Razorpay.

A new company gets a trial of Premium, then stays on Free until it subscribes.

A company without a BillingAccount (created by the platform owner) is never limited.
Razorpay's answers are the truth: a notification only tells us which subscription to ask about.
"""
import hashlib
import hmac
import os
from datetime import datetime, timedelta

import httpx
from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

import models
from core.brand import BRAND

SETTINGS_KEY = "billing"
DEFAULTS = {"price_inr": None, "premium_price_inr": None, "trial_days": 14, "signups_open": True,
            "plan_id": None, "plan_price": None, "premium_plan_id": None, "premium_plan_price": None,
            "plan_ids": {}}  # plan_ids: which plan each Razorpay plan stands for
FREE_USERS = int(os.getenv("FREE_USERS", "10"))
FREE_PROJECTS = int(os.getenv("FREE_PROJECTS", "2"))
RANK = {"free": 0, "basic": 1, "premium": 2}
# The lowest plan each extra needs. Boards, sprints, tickets and bugs are on every plan.
NEEDS = {"projects": "basic", "chat": "basic", "clients": "basic", "reports": "basic", "ai": "premium"}
NAMES = {"projects": f"More than {FREE_PROJECTS} projects", "chat": "Team chat", "clients": "Client access",
         "reports": "Report downloads", "ai": "AI"}
TRIAL_SEATS = int(os.getenv("TRIAL_SEATS", "10"))
GRACE = timedelta(days=3)  # time for a renewal charge to arrive or be retried
MONTHS = 60  # Razorpay needs an end: five years of monthly charges
LIVE = ("authenticated", "active", "pending")
# What an expired company may still change: paying, signing out, and removing people.
ALWAYS_ALLOWED = ("/billing/", "/auth/logout", "/auth/profile")


class RazorpayError(Exception):
    pass


def configured() -> bool:
    return bool(os.getenv("RAZORPAY_KEY_ID") and os.getenv("RAZORPAY_KEY_SECRET"))


def razorpay(method: str, path: str, body: dict = None) -> dict:
    base = os.getenv("RAZORPAY_API") or "https://api.razorpay.com/v1"
    try:
        response = httpx.request(method, base + path, json=body, timeout=20,
                                 auth=(os.getenv("RAZORPAY_KEY_ID", ""), os.getenv("RAZORPAY_KEY_SECRET", "")))
        data = response.json()
    except (httpx.HTTPError, ValueError):
        raise RazorpayError("Could not reach Razorpay. Please try again.")
    if response.status_code >= 400:
        raise RazorpayError((data.get("error") or {}).get("description") or "Razorpay refused the request.")
    return data


def valid_signature(body: bytes, signature: str) -> bool:
    secret = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), signature.encode())


def load_settings(db: Session) -> dict:
    row = db.get(models.AppSetting, SETTINGS_KEY)
    return {**DEFAULTS, **(row.value if row else {})}


def save_settings(db: Session, changes: dict) -> dict:
    value = {**load_settings(db), **changes}
    row = db.get(models.AppSetting, SETTINGS_KEY)
    if row:
        row.value = value
    else:
        db.add(models.AppSetting(key=SETTINGS_KEY, value=value))
    db.commit()
    return value


def plan_for_current_price(db: Session, plan: str) -> str:
    """Razorpay plans cannot change, so a new price gets a new one. Old subscribers keep theirs."""
    settings = load_settings(db)
    price_key, id_key, saved_key = (("price_inr", "plan_id", "plan_price") if plan == "basic"
                                    else ("premium_price_inr", "premium_plan_id", "premium_plan_price"))
    price = settings[price_key]
    if not price or not configured():
        raise HTTPException(status_code=503, detail="Online payment is not set up yet. Please contact us.")
    if settings[id_key] and settings[saved_key] == price:
        return settings[id_key]
    created = razorpay("POST", "/plans", {
        "period": "monthly", "interval": 1,
        "item": {"name": f"{BRAND} {plan.title()}, per user per month", "amount": price * 100, "currency": "INR"},
    })
    save_settings(db, {id_key: created["id"], saved_key: price,
                       "plan_ids": {**settings["plan_ids"], created["id"]: plan}})
    return created["id"]


def account_of(db: Session, tenant_id, lock: bool = False):
    if tenant_id is None:
        return None
    query = db.query(models.BillingAccount).filter_by(tenant_id=tenant_id)
    return (query.with_for_update() if lock else query).first()


def is_paid(account) -> bool:
    now = datetime.utcnow()
    grace = timedelta() if account.cancel_requested or account.status == "cancelled" else GRACE
    if account.paid_until and account.paid_until + grace > now:
        return True
    # Authorised, and the first charge after the trial has not been reported yet.
    return bool(account.status in ("authenticated", "active") and not account.paid_until
                and account.trial_ends_at <= now < account.trial_ends_at + GRACE)


def in_trial(account) -> bool:
    return account.trial_ends_at > datetime.utcnow()


def plan_of(account) -> str:
    """What the company can use now. Companies the owner created (no account) have everything."""
    if account is None:
        return "premium"
    if is_paid(account):
        return account.plan or "premium"
    return "premium" if in_trial(account) else "free"


def state(db: Session, account) -> str:
    """included (not billed), active, trial, free, or expired (too many users for Free)."""
    if account is None:
        return "included"
    if is_paid(account):
        return "active"
    if in_trial(account):
        return "trial"
    return "free" if seats_used(db, account.tenant_id) <= FREE_USERS else "expired"


def allows(plan: str, feature: str) -> bool:
    return RANK[plan] >= RANK[NEEDS[feature]]


def require_feature(db: Session, tenant_id, feature: str) -> None:
    if not allows(plan_of(account_of(db, tenant_id)), feature):
        raise HTTPException(status_code=402, detail=f"{NAMES[feature]}: this needs the {NEEDS[feature].title()} "
                            "plan. A company admin can upgrade on the Billing page.")


def require_project_room(db: Session, tenant_id) -> None:
    account = account_of(db, tenant_id, lock=True)
    if allows(plan_of(account), "projects"):
        return
    if db.query(models.Project).filter_by(tenant_id=tenant_id).count() >= FREE_PROJECTS:
        require_feature(db, tenant_id, "projects")


def project_has_ai(executor, project_id: int) -> bool:
    """For code that runs inside a save, where only a database connection is at hand."""
    accounts, projects = models.BillingAccount.__table__, models.Project.__table__
    row = executor.execute(select(accounts).join(projects, projects.c.tenant_id == accounts.c.tenant_id)
                           .where(projects.c.id == project_id)).first()
    return allows(plan_of(row), "ai")


def seat_limit(account):
    if account is None:
        return None
    if not is_paid(account) and not in_trial(account):
        return FREE_USERS
    if account.seats and (account.status in LIVE or is_paid(account)):
        return account.seats
    return TRIAL_SEATS


def seats_used(db: Session, tenant_id: int) -> int:
    """Everyone on the company's staff. Clients are free."""
    return db.query(models.User).filter(models.User.tenant_id == tenant_id,
                                        models.User.role != models.UserRole.CLIENT).count()


def require_seat(db: Session, tenant_id) -> None:
    account = account_of(db, tenant_id, lock=True)  # two invitations at once cannot share a seat
    limit = seat_limit(account)
    if limit is not None and seats_used(db, tenant_id) >= limit:
        raise HTTPException(status_code=402, detail=f"Your plan has {limit} users and all are in use. "
                            "Upgrade or add seats on the Billing page, or remove a user.")


def require_paid_up(db: Session, user, method: str, path: str) -> None:
    """A company too big for the Free plan that is not paying can read everything but not change it."""
    if method in ("GET", "HEAD", "OPTIONS") or path.startswith(ALWAYS_ALLOWED):
        return
    if method == "DELETE" and path.startswith("/auth/users/"):
        return
    if user.tenant_id and state(db, account_of(db, user.tenant_id)) == "expired":
        raise HTTPException(status_code=402, detail=f"The Free plan is for up to {FREE_USERS} users. Your data "
                            "is safe; a company admin can subscribe on the Billing page or remove users.")


def _future(account):
    """When a new subscription should start charging, so that paid or trial days are not lost."""
    start = max(filter(None, (account.trial_ends_at, account.paid_until)))
    if start > datetime.utcnow() + timedelta(hours=1):
        return int((start - datetime(1970, 1, 1)).total_seconds())
    return None


def _cancel(subscription_id: str, at_cycle_end: bool) -> None:
    razorpay("POST", f"/subscriptions/{subscription_id}/cancel", {"cancel_at_cycle_end": int(at_cycle_end)})


def _cancel_quietly(subscription_id: str, at_cycle_end: bool = False) -> None:
    try:
        _cancel(subscription_id, at_cycle_end)
    except RazorpayError as error:
        print(f"BILLING: could not cancel {subscription_id}, check it in Razorpay: {error}")


def subscribe(db: Session, account, seats: int, plan: str) -> dict:
    """Start a subscription, or change the plan or number of seats on the one there is."""
    live = account.subscription_id and account.status in LIVE and not account.cancel_requested
    if live:
        if account.status == "pending":
            raise HTTPException(status_code=409, detail="The last payment failed. Check your payment "
                                "method with your bank, then try again in a day.")
        current = account.plan or "premium"
        if seats == account.seats and plan == current:
            raise HTTPException(status_code=400, detail=f"You already have {plan.title()} with {seats} seats")
        upgrade = RANK[plan] > RANK[current] or (plan == current and seats > account.seats)
        change = {"quantity": seats, "schedule_change_at": "now" if upgrade else "cycle_end"}
        if plan != current:
            change["plan_id"] = plan_for_current_price(db, plan)
        try:
            razorpay("PATCH", f"/subscriptions/{account.subscription_id}", change)
            account.seats = seats
            if upgrade:
                account.plan = plan
            db.commit()
            return {"updated": True, "checkout_url": None}
        except RazorpayError:
            pass  # UPI subscriptions cannot be changed: authorise a replacement instead
    body = {"plan_id": plan_for_current_price(db, plan), "total_count": MONTHS, "quantity": seats,
            "notes": {"tenant_id": str(account.tenant_id)}}
    start = _future(account)
    if start:
        body["start_at"] = start
    created = razorpay("POST", "/subscriptions", body)
    if account.checkout_id:
        _cancel_quietly(account.checkout_id)
    account.checkout_id, account.checkout_seats, account.checkout_plan = created["id"], seats, plan
    account.checkout_url = created.get("short_url")
    db.commit()
    return {"updated": False, "checkout_url": account.checkout_url}


def cancel(db: Session, account) -> None:
    """Stop future charges. Time already paid for stays usable."""
    if not account.subscription_id or account.status not in LIVE:
        raise HTTPException(status_code=400, detail="There is no subscription to cancel")
    _cancel(account.subscription_id, account.status == "active")
    account.cancel_requested = True
    db.commit()


def apply(db: Session, account, subscription: dict) -> None:
    """Copy what Razorpay says about one of the company's subscriptions."""
    status = subscription.get("status")
    if subscription.get("id") == account.checkout_id:
        if status in ("cancelled", "expired", "completed"):
            account.checkout_id = account.checkout_seats = account.checkout_url = account.checkout_plan = None
            return
        if status not in ("authenticated", "active"):
            return
        old, old_status = account.subscription_id, account.status
        if old and old_status in LIVE and not account.cancel_requested:
            _cancel_quietly(old, old_status == "active")
        # A lower plan waits until it is charged, so that time already paid for keeps the higher one.
        if not is_paid(account) or RANK[account.checkout_plan] >= RANK[account.plan or "premium"]:
            account.plan = account.checkout_plan
        account.subscription_id, account.seats = account.checkout_id, account.checkout_seats
        account.checkout_id = account.checkout_seats = account.checkout_url = account.checkout_plan = None
        account.cancel_requested = False
    if subscription.get("id") != account.subscription_id:
        return
    account.status = status
    if subscription.get("quantity") and not subscription.get("has_scheduled_changes"):
        account.seats = subscription["quantity"]
    name = load_settings(db)["plan_ids"].get(subscription.get("plan_id"))
    if name and status == "active" and not subscription.get("has_scheduled_changes"):
        account.plan = name
    # current_end only counts as paid while the subscription is active (not while a charge is failing).
    if status == "active" and subscription.get("current_end"):
        end = datetime.utcfromtimestamp(subscription["current_end"])
        account.paid_until = max(filter(None, (account.paid_until, end)))


def refresh(db: Session, account) -> None:
    for subscription_id in (account.subscription_id, account.checkout_id):
        if subscription_id:
            apply(db, account, razorpay("GET", f"/subscriptions/{subscription_id}"))
    db.commit()


def find_account(db: Session, subscription_id: str):
    return db.query(models.BillingAccount).filter(or_(
        models.BillingAccount.subscription_id == subscription_id,
        models.BillingAccount.checkout_id == subscription_id)).with_for_update().first()


def close_account(db: Session, tenant_id: int) -> None:
    """Stop charging a company and stop billing it (used when it is deleted or made free)."""
    account = account_of(db, tenant_id)
    if not account:
        return
    for subscription_id, status in ((account.subscription_id, account.status), (account.checkout_id, "created")):
        if subscription_id and status in LIVE + ("created", "halted"):
            try:
                _cancel(subscription_id, False)
            except RazorpayError as error:
                if status != "created":
                    raise HTTPException(status_code=502, detail=f"Could not cancel the subscription: {error}")
    db.delete(account)
    db.commit()
