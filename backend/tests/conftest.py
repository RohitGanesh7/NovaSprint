"""Tests run against a real, empty PostgreSQL database named in TEST_DATABASE_URL.

The database's tables are dropped at the start of each run, so its name must
contain "test".
"""
import os
import sys
from pathlib import Path

import pytest

URL = os.environ.get("TEST_DATABASE_URL", "")
if "test" not in URL.rsplit("/", 1)[-1]:
    pytest.exit("Set TEST_DATABASE_URL to an empty database whose name contains 'test'", 2)

os.environ["DATABASE_URL"] = URL
os.environ["SECRET_KEY"] = "only-for-tests-only-for-tests-only"
os.environ["SMTP_HOST"] = "127.0.0.1"
os.environ["SMTP_PORT"] = "1"
os.environ["SEED_DEMO_USERS"] = "false"
for name in ("AI_PROVIDER", "OLLAMA_BASE_URL", "OLLAMA_MODEL"):
    os.environ[name] = ""
os.environ["APP_URL"] = "http://app.test"
os.environ["SUPER_ADMIN_EMAIL"] = "root@example.com"
os.environ["SUPER_ADMIN_PASSWORD"] = "Root@Test123"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.database import SessionLocal, engine  # noqa: E402

with engine.begin() as connection:
    connection.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))

import main  # noqa: E402
import models  # noqa: E402
from core.auth import create_access_token, get_password_hash  # noqa: E402
from security.rate_limiter import limiter  # noqa: E402
from services.email_service import EmailService  # noqa: E402

limiter.enabled = False
PASSWORD = "Start@Test123"
PASSWORD_HASH = get_password_hash(PASSWORD)


@pytest.fixture(scope="session")
def client():
    with TestClient(main.app, base_url="http://localhost") as test_client:
        yield test_client


@pytest.fixture
def db():
    session = SessionLocal()
    yield session
    session.close()


@pytest.fixture
def outbox(monkeypatch):
    """Emails the app tried to send, instead of sending them."""
    sent = []

    def fake_send(subject, body, to_email, html_body=None):
        sent.append({"to": to_email, "subject": subject, "body": body, "html": html_body})
        return True

    monkeypatch.setattr(EmailService, "send_email", staticmethod(fake_send))
    return sent


class Org:
    """An organization with one person per role, a project, a story, a task and a sprint."""

    counter = 0

    def __init__(self, client, db):
        Org.counter += 1
        self.client, self.db, self.n = client, db, Org.counter
        tenant = models.Tenant(name=f"Org {self.n}")
        db.add(tenant)
        db.commit()
        self.tenant_id = tenant.id
        self.users, self.headers = {}, {}
        for role in models.UserRole:
            if role != models.UserRole.SUPER_ADMIN:
                self.add_user(role)
        dates = {"start_date": "2030-01-01T00:00:00", "end_date": "2030-01-14T00:00:00"}
        self.project = self.ok("post", "/projects/", json={
            "title": "Project", "client_id": self.users["client"],
            "member_user_ids": [v for k, v in self.users.items()], **dates})["id"]
        self.story = self.ok("post", "/product-backlog/", json={
            "title": "Story", "project_id": self.project})["backlog"]["id"]
        self.ok("post", f"/product-backlog/{self.story}/approve")
        self.sprint = self.ok("post", "/sprints/", json={
            "name": "Sprint", "project_id": self.project, **dates})["id"]
        self.task = self.ok("post", "/tasks/", json={
            "title": "Task", "project_id": self.project, "type": "development",
            "user_story_id": self.story, "assigned_to": self.users["developer"],
            "story_points": 3})["id"]
        self.ok("post", f"/sprint-backlog/sprint/{self.sprint}/add-task/{self.task}")
        self.ok("post", f"/sprints/{self.sprint}/start")
        self.bug = self.ok("post", "/bugs/", role="tester", data={
            "project_id": self.project, "module_name": "Login", "bug_title": "Bug",
            "steps_to_reproduce": "a", "actual_result": "b", "expected_result": "c"},
            files={"attachment": ("shot.png", PNG, "image/png")})["id"]
        self.ok("post", f"/sprint-backlog/sprint/{self.sprint}/add-bug/{self.bug}",
                json={"assigned_to": self.users["developer"]})

    def add_user(self, role):
        key = role.name.lower()
        user = models.User(
            name=f"{key} {self.n}", email=f"{key}{self.n}@example.com",
            password=PASSWORD_HASH, role=role, tenant_id=self.tenant_id)
        token = create_access_token({"sub": user.email})
        from jose import jwt
        user.active_jtis = [jwt.get_unverified_claims(token)["jti"]]
        self.db.add(user)
        self.db.commit()
        self.users[key] = user.id
        self.headers[key] = {"Authorization": f"Bearer {token}"}

    def call(self, method, url, role="company_admin", **kwargs):
        return self.client.request(method.upper(), url, headers=self.headers[role], **kwargs)

    def ok(self, method, url, role="company_admin", **kwargs):
        response = self.call(method, url, role, **kwargs)
        assert response.status_code < 300, f"{method} {url}: {response.status_code} {response.text}"
        return response.json()


PNG = (b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00"
       b"\x1f\x15\xc4\x89\x00\x00\x00\rIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfe\xa75\x81\x84"
       b"\x00\x00\x00\x00IEND\xaeB`\x82")


@pytest.fixture
def org(client, db):
    return Org(client, db)


@pytest.fixture
def other(client, db):
    return Org(client, db)


@pytest.fixture(scope="session", autouse=True)
def remove_test_uploads():
    folder = Path(__file__).resolve().parent.parent / "uploads" / "bugs"
    before = set(folder.iterdir())
    yield
    for path in set(folder.iterdir()) - before:
        path.unlink()
