"""Self sign-up and paying per user, against a stand-in for Razorpay."""
import hashlib
import hmac
import json
import re
from datetime import datetime, timedelta

import pytest

import models
from conftest import PASSWORD
from services import billing

WEBHOOK_SECRET = "hook-secret"


class Fake:
    def __init__(self):
        self.subs, self.calls, self.refuse_updates = {}, [], False

    def __call__(self, method, path, body=None):
        self.calls.append((method, path, body))
        if path == "/plans":
            return {"id": f"plan_{body['item']['amount']}"}
        if method == "POST" and path == "/subscriptions":
            sid = f"sub_{len(self.subs) + 1}_{id(self)}"
            self.subs[sid] = {"id": sid, "status": "created", "quantity": body["quantity"],
                              "short_url": "https://rzp.io/i/" + sid, "start_at": body.get("start_at")}
            return dict(self.subs[sid])
        sid = path.split("/")[2]
        if method == "PATCH":
            if self.refuse_updates:
                raise billing.RazorpayError("UPI subscriptions cannot be updated")
            self.subs[sid]["quantity"] = body["quantity"]
        if path.endswith("/cancel") and not body["cancel_at_cycle_end"]:
            self.subs[sid]["status"] = "cancelled"
        return dict(self.subs[sid])


@pytest.fixture
def razorpay(monkeypatch):
    fake = Fake()
    monkeypatch.setattr(billing, "razorpay", fake)
    monkeypatch.setenv("RAZORPAY_KEY_ID", "key")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "secret")
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", WEBHOOK_SECRET)
    return fake


@pytest.fixture
def opened(db):
    billing.save_settings(db, {"price_inr": 199, "premium_price_inr": 399, "trial_days": 14, "signups_open": True})
    yield
    billing.save_settings(db, {"signups_open": False, "plan_id": None, "plan_price": None, "premium_plan_id": None,
                                "premium_plan_price": None, "plan_ids": {}})


def login(client, email, password=PASSWORD):
    response = client.post("/auth/login", data={"username": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def sign_up(client, outbox, email):
    assert client.post("/signup", json={"company": "Acme", "name": "Asha", "email": email}).status_code == 200
    token = re.search(r"confirm-signup#(\S+)", outbox[-1]["body"]).group(1)
    response = client.post("/signup/confirm", json={"token": token, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return token, login(client, email)


def notify(client, sid, event_id, secret=WEBHOOK_SECRET):
    body = json.dumps({"event": "subscription.charged", "payload": {"subscription": {"entity": {"id": sid}}}}).encode()
    return client.post("/billing/webhook", content=body, headers={
        "x-razorpay-signature": hmac.new(secret.encode(), body, hashlib.sha256).hexdigest(),
        "x-razorpay-event-id": event_id})


def account(db, client, headers):
    db.expire_all()
    tenant = client.get("/auth/me", headers=headers).json()["tenant_id"]
    return db.get(models.BillingAccount, tenant)


def expire(db, acc):
    acc.trial_ends_at = datetime.utcnow() - timedelta(days=30)
    acc.paid_until = None
    db.commit()


def add_user(client, headers, email, role="developer"):
    return client.post("/auth/users/create", headers=headers,
                       json={"name": "New Person", "email": email, "role": role, "password": PASSWORD})


def test_the_owner_can_close_signup(client, db):
    assert client.get("/signup/info").json()["signups_open"] is True
    billing.save_settings(db, {"signups_open": False})
    response = client.post("/signup", json={"company": "Acme", "name": "Asha", "email": "no@example.com"})
    assert response.status_code == 403


def test_signup_link_works_once_and_gives_a_trial(client, db, outbox, opened):
    token, headers = sign_up(client, outbox, "asha@example.com")
    assert "Acme" not in outbox[-1]["body"]
    status = client.get("/billing/status", headers=headers).json()
    assert status["state"] == "trial" and status["seats"] == billing.TRIAL_SEATS and status["seats_used"] == 1
    again = client.post("/signup/confirm", json={"token": token, "password": PASSWORD})
    assert again.status_code == 400
    before = db.query(models.PendingSignup).count()
    answer = client.post("/signup", json={"company": "Other", "name": "Eve", "email": "asha@example.com"})
    assert answer.status_code == 200 and "already have" in outbox[-1]["body"]
    assert db.query(models.PendingSignup).count() == before


def test_seats_expiry_and_payment(client, db, outbox, opened, razorpay, monkeypatch):
    monkeypatch.setattr(billing, "TRIAL_SEATS", 2)
    monkeypatch.setattr(billing, "FREE_USERS", 2)
    _, headers = sign_up(client, outbox, "ravi@example.com")
    assert add_user(client, headers, "one@ravi.example.com").status_code == 200
    assert add_user(client, headers, "two@ravi.example.com").status_code == 402
    assert add_user(client, headers, "buyer@ravi.example.com", "client").status_code == 200  # clients are free

    bought = client.post("/billing/subscribe", headers=headers, json={"seats": 3}).json()
    assert bought["checkout_url"].startswith("https://rzp.io/") and bought["seats"] == 2  # not paid yet
    acc = account(db, client, headers)
    sid = acc.checkout_id
    assert razorpay.subs[sid]["start_at"]  # the rest of the trial is kept

    razorpay.subs[sid]["status"] = "authenticated"
    assert notify(client, sid, "evt-x", secret="wrong").status_code == 400
    assert notify(client, sid, "evt-1").status_code == 200
    acc = account(db, client, headers)
    assert acc.subscription_id == sid and acc.seats == 3 and acc.checkout_id is None
    assert add_user(client, headers, "two@ravi.example.com").status_code == 200

    expire(db, acc)
    acc.status = "halted"
    db.commit()
    assert client.get("/projects/", headers=headers).status_code == 200  # still readable
    blocked = client.post("/projects/", headers=headers, json={"title": "P"})
    assert blocked.status_code == 402, blocked.text

    end = int((datetime.utcnow() + timedelta(days=30) - datetime(1970, 1, 1)).total_seconds())
    razorpay.subs[sid].update(status="active", current_end=end)
    notify(client, sid, "evt-2")
    assert client.get("/billing/status", headers=headers).json()["state"] == "active"
    calls = len(razorpay.calls)
    notify(client, sid, "evt-2")
    assert len(razorpay.calls) == calls  # a repeat does nothing


def test_changing_seats_when_the_payment_method_cannot_be_updated(client, db, outbox, opened, razorpay):
    _, headers = sign_up(client, outbox, "meena@example.com")
    client.post("/billing/subscribe", headers=headers, json={"seats": 2})
    first = account(db, client, headers).checkout_id
    razorpay.subs[first].update(status="active", current_end=int(
        (datetime.utcnow() + timedelta(days=30) - datetime(1970, 1, 1)).total_seconds()))
    client.post("/billing/refresh", headers=headers)

    assert client.post("/billing/subscribe", headers=headers, json={"seats": 4}).json()["updated"]
    assert razorpay.subs[first]["quantity"] == 4

    razorpay.refuse_updates = True
    answer = client.post("/billing/subscribe", headers=headers, json={"seats": 6}).json()
    second = account(db, client, headers).checkout_id
    assert answer["checkout_url"] and razorpay.subs[second]["start_at"] and account(db, client, headers).seats == 4
    razorpay.subs[second]["status"] = "authenticated"
    notify(client, second, "evt-swap")
    acc = account(db, client, headers)
    assert acc.subscription_id == second and acc.seats == 6 and billing.state(db, acc) == "active"
    assert ("POST", f"/subscriptions/{first}/cancel", {"cancel_at_cycle_end": 1}) in razorpay.calls

    cancelled = client.post("/billing/cancel", headers=headers).json()
    assert cancelled["cancel_requested"] and cancelled["state"] == "active"


def test_only_the_company_admin_pays_and_others_are_not_billed(client, org, razorpay):
    status = org.call("get", "/billing/status").json()
    assert status["state"] == "included" and status["plan"] == "premium"
    assert org.call("post", "/billing/subscribe", role="developer", json={"seats": 9}).status_code == 403
    assert org.call("post", "/billing/subscribe", json={"seats": 9}).status_code == 400
    assert org.call("get", "/super-admin/billing").status_code == 403


def test_owner_settings_and_deleting_a_company(client, db, outbox, opened, razorpay):
    _, headers = sign_up(client, outbox, "noor@example.com")
    client.post("/billing/subscribe", headers=headers, json={"seats": 2})
    acc = account(db, client, headers)
    tenant_id, sid = acc.tenant_id, acc.checkout_id
    razorpay.subs[sid]["status"] = "authenticated"
    notify(client, sid, "evt-del")
    owner = login(client, "root@example.com", "Root@Test123")
    saved = client.put("/super-admin/billing", headers=owner,
                       json={"price_inr": 249, "trial_days": 7, "signups_open": True}).json()
    assert saved["price_inr"] == 249 and any(c["tenant_id"] == tenant_id for c in saved["companies"])
    assert client.delete(f"/super-admin/clients/{tenant_id}", headers=owner).status_code == 204
    assert razorpay.subs[sid]["status"] == "cancelled"
    db.expire_all()
    assert db.get(models.BillingAccount, tenant_id) is None


def _paid_until(days=30):
    return int((datetime.utcnow() + timedelta(days=days) - datetime(1970, 1, 1)).total_seconds())


def test_free_plan_after_the_trial(client, db, outbox, opened):
    _, headers = sign_up(client, outbox, "free@example.com")
    expire(db, account(db, client, headers))
    status = client.get("/billing/status", headers=headers).json()
    assert status["state"] == "free" and status["plan"] == "free" and status["features"] == []
    dates = {"start_date": "2030-01-01T00:00:00", "end_date": "2030-01-14T00:00:00"}
    for title in ("One", "Two"):
        made = client.post("/projects/", headers=headers, json={"title": title, **dates})
        assert made.status_code == 200, made.text
    third = client.post("/projects/", headers=headers, json={"title": "Three", **dates})
    assert third.status_code == 402 and "Basic" in third.text
    assert client.get("/chat/overview", headers=headers).status_code == 402
    assert add_user(client, headers, "c@free.example.com", "client").status_code == 402
    assert add_user(client, headers, "d@free.example.com").status_code == 200


def test_basic_has_chat_but_no_ai_and_can_upgrade(client, db, outbox, opened, razorpay):
    _, headers = sign_up(client, outbox, "basic@example.com")
    client.post("/billing/subscribe", headers=headers, json={"seats": 3, "plan": "basic"})
    acc = account(db, client, headers)
    sid = acc.checkout_id
    assert client.get("/billing/status", headers=headers).json()["plan"] == "premium"  # the trial has everything
    razorpay.subs[sid].update(status="active", current_end=_paid_until(), plan_id="plan_19900")
    notify(client, sid, "evt-basic")
    status = client.get("/billing/status", headers=headers).json()
    assert status["plan"] == "basic" and "chat" in status["features"] and "ai" not in status["features"]
    assert client.get("/chat/overview", headers=headers).status_code == 200
    assert client.put("/repositories/1", headers=headers, json={"repo": "a/b", "token": "t"}).status_code == 402

    answer = client.post("/billing/subscribe", headers=headers, json={"seats": 3, "plan": "premium"}).json()
    assert answer["updated"] and answer["plan"] == "premium"
    assert razorpay.calls[-1][2] == {"quantity": 3, "schedule_change_at": "now", "plan_id": "plan_39900"}
