import re

import models
import pytest
from conftest import PASSWORD


def sign_in(client, email, password):
    return client.post("/auth/login", data={"username": email, "password": password})


def test_nobody_can_sign_themselves_up(client, db):
    r = client.post("/auth/register", json={
        "email": "stranger@example.com", "name": "S", "role": "COMPANY_ADMIN"})
    assert r.status_code == 403
    assert not db.query(models.User).filter_by(email="stranger@example.com").first()


def test_people_cannot_change_their_own_role_or_email(org):
    org.ok("put", "/auth/profile", role="developer",
           json={"name": "New name", "role": "COMPANY_ADMIN", "email": "x@example.com"})
    me = org.ok("get", "/auth/me", role="developer")
    assert (me["name"], me["role"]) == ("New name", "developer")
    assert me["email"].startswith("developer")


@pytest.mark.parametrize("actor,role,expected", [
    ("company_admin", "SUPER_ADMIN", 403),
    ("scrum_master", "SUPER_ADMIN", 403),
    ("scrum_master", "COMPANY_ADMIN", 403),
    ("developer", "developer", 403),
    ("scrum_master", "developer", 200),
    ("company_admin", "COMPANY_ADMIN", 200),
])
def test_who_may_create_which_role(org, outbox, actor, role, expected):
    r = org.call("post", "/auth/users/create", role=actor, json={
        "email": f"new-{actor}-{role}-{org.n}@example.com".lower(), "name": "N", "role": role})
    assert r.status_code == expected, r.text


def test_roles_cannot_be_raised_by_editing(org):
    dev, admin = org.users["developer"], org.users["company_admin"]
    for role in ("COMPANY_ADMIN", "SUPER_ADMIN"):
        assert org.call("put", f"/auth/users/{dev}", "scrum_master", json={"role": role}).status_code == 403
    assert org.call("put", f"/auth/users/{dev}", json={"role": "SUPER_ADMIN"}).status_code == 403
    r = org.call("put", f"/auth/users/{admin}", "scrum_master", json={"password": "Taken@Over123"})
    assert r.status_code == 403
    org.ok("put", f"/auth/users/{dev}", json={"role": "tester", "team_name": "QA"})


def test_new_account_gets_a_random_password(client, org, outbox):
    email = f"jane.doe{org.n}@example.com"
    created = org.ok("post", "/auth/users/create", json={"email": email, "name": "Jane", "role": "developer"})
    assert created["email_sent"] and created["temporary_password"] is None
    password = re.search(r"Password: (\S+)", outbox[0]["body"]).group(1)
    assert "jane" not in password.lower()
    assert sign_in(client, email, "Jane@123").status_code == 401
    assert sign_in(client, email, password).json()["must_change_password"] is True


def test_admin_sees_the_password_only_if_email_fails(client, org):
    email = f"noemail{org.n}@example.com"
    created = org.ok("post", "/auth/users/create", json={"email": email, "name": "N", "role": "developer"})
    assert created["email_sent"] is False
    assert sign_in(client, email, created["temporary_password"]).status_code == 200


def test_password_reset_link(client, org, outbox):
    email = f"developer{org.n}@example.com"
    known = client.post("/auth/forgot-password", json={"email": email})
    unknown = client.post("/auth/forgot-password", json={"email": "nobody@example.com"})
    assert known.json() == unknown.json()
    assert len(outbox) == 1
    # Asking for a link must not change the password or sign anyone out.
    org.ok("get", "/auth/me", role="developer")
    assert sign_in(client, email, PASSWORD).status_code == 200

    token = re.search(r"http://app\.test/reset-password#token=(\S+)", outbox[0]["body"]).group(1)
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401
    weak = client.post("/auth/reset-password", json={"token": token, "password": "weak"})
    assert weak.status_code == 400
    body = {"token": token, "password": "Brand@New456"}
    assert client.post("/auth/reset-password", json=body).status_code == 200
    assert client.post("/auth/reset-password", json=body).status_code == 400  # single use
    assert org.call("get", "/auth/me", "developer").status_code == 401  # signed out everywhere
    assert sign_in(client, email, "Brand@New456").status_code == 200


def test_session_token_is_not_a_reset_token(client, org):
    token = org.headers["developer"]["Authorization"].split()[1]
    r = client.post("/auth/reset-password", json={"token": token, "password": "Brand@New456"})
    assert r.status_code == 400


def test_new_company(client, outbox):
    token = sign_in(client, "root@example.com", "Root@Test123").json()["access_token"]
    r = client.post("/super-admin/clients", headers={"Authorization": f"Bearer {token}"}, json={
        "organization_name": "Acme", "admin_name": "Boss", "admin_email": "boss@acme.example.com"})
    assert r.status_code == 200, r.text
    assert r.json()["admin"]["must_change_password"] is True
    assert outbox[0]["to"] == "boss@acme.example.com"
