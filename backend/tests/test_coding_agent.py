import base64
import json

import httpx
import models
import pytest

from services import coding_agent, github, llm


class FakeGitHub:
    """Enough of GitHub's REST API for one pull request."""

    def __init__(self):
        self.files = {"app/pay.py": "def pay():\r\n    return None\r\n", ".github/workflows/ci.yml": "on: push\n"}
        self.posts = []
        self.results = []  # the conclusion of the test run for each commit, in order; empty means no tests
        self.open, self.commits = True, 0

    def request(self, method, url, json=None, **kwargs):
        path = url.replace(github.API, "")
        if method == "PATCH":
            self.posts.append((path, json))
            body = {}
        elif method == "POST":
            self.posts.append((path, json))
            if path.endswith("/git/commits"):
                self.commits += 1
            body = {"sha": f"new{self.commits}", "html_url": "https://github.com/acme/shop/pull/1"}
        elif path.endswith("/actions/runs"):
            conclusion = self.results[min(self.commits, len(self.results)) - 1] if self.results else None
            body = {"workflow_runs": [{"id": 7, "name": "CI", "status": "completed", "conclusion": conclusion}]
                    if conclusion else []}
        elif path.endswith("/actions/runs/7/jobs"):
            body = {"jobs": [{"id": 9, "name": "test", "conclusion": "failure",
                              "steps": [{"name": "pytest", "conclusion": "failure"}]}]}
        elif path.endswith("/actions/jobs/9/logs"):
            return httpx.Response(200, text="assert pay() is True", request=httpx.Request(method, url))
        elif path == "/repos/acme/shop/pulls/1":
            body = {"state": "open" if self.open else "closed"}
        elif path == "/repos/acme/shop":
            body = {"default_branch": "main", "permissions": {"push": True}}
        elif "/git/ref/heads/" in path:
            body = {"object": {"sha": "c1"}}
        elif "/git/commits/" in path:
            body = {"tree": {"sha": "t1"}}
        elif "/git/trees/" in path:
            body = {"tree": [{"type": "blob", "path": p, "sha": p, "mode": "100644", "size": len(c)}
                             for p, c in self.files.items()]}
        elif "/git/blobs/" in path:
            content = self.files[path.split("/git/blobs/")[1]]
            body = {"content": base64.b64encode(content.encode()).decode()}
        else:
            return httpx.Response(404, json={}, request=httpx.Request(method, url))
        return httpx.Response(200, json=body, request=httpx.Request(method, url))


@pytest.fixture
def world(client, org, db, monkeypatch):
    fake, moves = FakeGitHub(), []
    monkeypatch.setattr(github.httpx, "request", fake.request)
    monkeypatch.setattr(coding_agent, "POLL", 0)
    monkeypatch.setattr(coding_agent, "START_WAIT", 1)
    monkeypatch.setattr(coding_agent.time, "sleep", lambda s: None)
    monkeypatch.setattr(llm, "complete_json", lambda *a: moves.pop(0) if moves else {"action": "give_up"})
    monkeypatch.setattr(coding_agent, "submit", coding_agent.run_in_background)
    from services import triage
    monkeypatch.setattr(triage, "submit", lambda *a: None)
    db.add(models.AppSetting(key="ai", value={"provider": "ollama", "base_url": "http://x", "model": "m"}))
    db.commit()
    key = org.ok("get", f"/tasks/{org.task}")["key"]
    yield type("W", (), {"github": fake, "moves": moves, "key": key})
    db.query(models.AppSetting).delete()
    db.commit()


REPO = {"repo": "https://github.com/acme/shop.git", "token": "ghp_secret"}


def test_only_the_company_admin_connects_a_repository(org, other, world, db):
    url = f"/repositories/{org.project}"
    assert org.call("put", url, "scrum_master", json=REPO).status_code == 403
    assert other.call("put", url, json=REPO).status_code == 404
    saved = org.call("put", url, json=REPO)
    assert saved.json()["repo"] == "acme/shop" and "ghp_secret" not in saved.text
    assert "ghp_secret" not in db.get(models.ProjectRepository, org.project).token
    moved = org.call("put", url, json={"repo": "acme/another"})
    assert moved.status_code == 400  # a saved token is not reused for a different repository


def test_agent_opens_a_pull_request(org, world):
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    world.moves += [
        {"action": "write", "path": "app/pay.py", "content": "unread"},        # must read first
        {"action": "read", "path": "app/pay.py"},
        {"action": "edit", "path": "app/pay.py", "old": "return None", "new": "return True"},
        {"action": "write", "path": ".github/workflows/ci.yml", "content": "steal"},
        {"action": "write", "path": ".env", "content": "x"},
        {"action": "finish", "summary": "pay() now succeeds"},
    ]
    org.ok("post", f"/tickets/{world.key}/agent", role="developer")
    started = org.ok("get", f"/tickets/{world.key}")
    assert started["agent"]["status"] == "finished", started["agent"]
    assert started["agent"]["pr_url"].endswith("/pull/1")
    posts = dict(world.github.posts)
    tree = posts["/repos/acme/shop/git/trees"]["tree"]
    assert [(t["path"], t["content"]) for t in tree] == [("app/pay.py", "def pay():\r\n    return True\r\n")]
    assert posts["/repos/acme/shop/git/refs"]["ref"].startswith(f"refs/heads/avarta/{world.key.lower()}-")
    pull = posts["/repos/acme/shop/pulls"]
    assert pull["base"] == "main" and pull["draft"] is True
    assert not any("merge" in path for path, _ in world.github.posts)
    assert org.ok("get", f"/sprints/{org.sprint}/agents")[world.key]["status"] == "finished"
    assert org.ok("get", f"/sprints/{org.sprint}/agents", role="client") == {}


def test_failures_are_shown_and_open_nothing(org, world):
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    world.moves += [{"action": "give_up", "summary": "too vague"}]
    org.ok("post", f"/tickets/{world.key}/agent")
    state = org.ok("get", f"/tickets/{world.key}")["agent"]
    assert state["status"] == "failed" and "too vague" in state["error"]
    assert world.github.posts == []


def test_who_may_start_it(org, other, world):
    assert org.call("post", f"/tickets/{world.key}/agent").status_code == 400  # no repository yet
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    assert org.call("post", f"/tickets/{world.key}/agent", "tester").status_code == 403
    assert org.call("post", f"/tickets/{world.key}/agent", "client").status_code == 403


def test_moving_a_card_starts_it_only_when_asked_to(org, world, db):
    move = lambda status: org.ok("put", f"/tasks/{org.task}", json={"status": status})
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    move("in_progress")
    assert db.query(models.AgentRun).filter_by(ticket_id=org.task).count() == 0
    org.ok("put", f"/repositories/{org.project}", json={"repo": "acme/shop", "auto_start": True})
    world.moves += [{"action": "read", "path": "app/pay.py"},
                    {"action": "write", "path": "app/pay.py", "content": "x = 1\n"},
                    {"action": "finish", "summary": "done"}]
    move("todo")
    move("in_progress")
    move("todo")
    move("in_progress")  # a second move must not open a second pull request
    db.expire_all()
    runs = db.query(models.AgentRun).filter_by(ticket_type="task", ticket_id=org.task).all()
    assert [r.status for r in runs] == ["finished"]


def fix(value, finish="done"):
    return [{"action": "read", "path": "app/pay.py"},
            {"action": "write", "path": "app/pay.py", "content": value},
            {"action": "finish", "problem": "pay fails", "cause": "app/pay.py returns None", "summary": finish}]


def pulls(world):
    return [path for path, _ in world.github.posts if path.endswith("/pulls")]


def test_failing_tests_are_fixed_on_the_same_pull_request(org, world):
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    world.github.results = ["failure", "success"]
    world.moves += fix("x = 1\n") + fix("x = 2\n")
    org.ok("post", f"/tickets/{world.key}/agent")
    state = org.ok("get", f"/tickets/{world.key}")["agent"]
    assert state["status"] == "finished" and state["tests"] == "passed", state
    assert [t["result"] for t in state["report"]["tries"]] == ["failed", "passed"]
    assert state["report"]["cause"] == "app/pay.py returns None"
    assert len(pulls(world)) == 1
    assert [body["force"] for path, body in world.github.posts if "/git/refs/heads/" in path] == [False]


def test_it_stops_after_three_tries(org, world):
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    world.github.results = ["failure"]
    world.moves += fix("x = 1\n") + fix("x = 2\n") + fix("x = 3\n") + fix("x = 4\n")
    org.ok("post", f"/tickets/{world.key}/agent")
    state = org.ok("get", f"/tickets/{world.key}")["agent"]
    assert state["status"] == "finished" and state["tests"] == "failed" and state["pr_url"]
    assert len(state["report"]["tries"]) == 3 and len(world.moves) == 3


def test_a_failed_correction_keeps_the_pull_request(org, world):
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    world.github.results = ["failure"]
    world.moves += fix("x = 1\n") + [{"action": "give_up", "summary": "stuck"}]
    org.ok("post", f"/tickets/{world.key}/agent")
    state = org.ok("get", f"/tickets/{world.key}")["agent"]
    assert state["status"] == "finished" and state["tests"] == "failed" and "stuck" in state["report"]["note"]


def test_feedback_adds_to_the_open_pull_request(org, world, monkeypatch):
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    world.moves += fix("x = 1\n")
    org.ok("post", f"/tickets/{world.key}/agent")
    assert org.ok("get", f"/tickets/{world.key}")["agent"]["tests"] == "none"
    prompts, scripted = [], llm.complete_json
    monkeypatch.setattr(llm, "complete_json", lambda c, s, prompt, schema: prompts.append(prompt) or scripted())
    world.moves += fix("x = 2\n")
    org.ok("post", f"/tickets/{world.key}/agent", json={"feedback": "gift cards are still taxed"})
    assert "gift cards are still taxed" in prompts[0]
    assert len(pulls(world)) == 1
    world.github.open = False  # merged or closed: the next run starts fresh
    world.moves += fix("x = 3\n")
    org.ok("post", f"/tickets/{world.key}/agent")
    assert len(pulls(world)) == 2


def test_stop(org, other, world, db, monkeypatch):
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    world.github.results = ["success"]

    def press_stop(*a):
        org.ok("post", f"/tickets/{world.key}/agent/stop")
        return {"action": "read", "path": "app/pay.py"}

    monkeypatch.setattr(llm, "complete_json", press_stop)
    assert org.call("post", f"/tickets/{world.key}/agent/stop", "tester").status_code == 403
    org.ok("post", f"/tickets/{world.key}/agent")
    assert org.ok("get", f"/tickets/{world.key}")["agent"]["status"] == "stopped"
    assert world.github.posts == []


def test_board_says_who_can_start_it(org, other, world):
    url = f"/sprints/{org.sprint}/agent-ready"
    assert org.ok("get", url) == {"can_run": False}
    org.ok("put", f"/repositories/{org.project}", json=REPO)
    assert org.ok("get", url) == {"can_run": True}
    assert org.ok("get", url, role="tester") == {"can_run": False}
    assert other.call("get", url).status_code in (403, 404)


@pytest.mark.parametrize("path", ["../x", "/etc/passwd", ".github/x.yml", ".git/config", "a/../.env",
                                  "backend/.env", "key.pem", "a\\b"])
def test_paths_the_agent_may_not_touch(path):
    assert not coding_agent.allowed_path(path)


def test_ordinary_paths_are_allowed():
    assert coding_agent.allowed_path("backend/.env.example") and coding_agent.allowed_path("src/a.js")
