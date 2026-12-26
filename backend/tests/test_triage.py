import json

import httpx
import models
import pytest

from services import ai_settings, llm, triage


def sign_in(client):
    r = client.post("/auth/login", data={"username": "root@example.com", "password": "Root@Test123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def root(client, db):
    headers = sign_in(client)
    yield headers
    db.query(models.AppSetting).delete()
    db.commit()


@pytest.fixture
def model(monkeypatch):
    """A fake Ollama server. Set `model['answer']`; requests are recorded."""
    fake = {"answer": {"labels": [], "links": []}, "requests": []}

    def post(url, json=None, **kwargs):
        fake["requests"].append({"url": url, "body": json, **kwargs})
        content = fake["answer"] if isinstance(fake["answer"], str) else __import__("json").dumps(fake["answer"])
        return httpx.Response(200, json={"message": {"content": content}}, request=httpx.Request("POST", url))

    monkeypatch.setattr(llm.httpx, "post", post)
    monkeypatch.setattr(triage, "submit", triage.run_in_background)  # run at once, not in a thread
    return fake


OLLAMA = {"provider": "ollama", "base_url": "http://ollama.test:11434", "model": "qwen3:8b"}


def test_only_the_super_admin_manages_ai(client, org, root):
    assert org.call("get", "/ai-settings").status_code == 403
    assert org.call("put", "/ai-settings", json=OLLAMA).status_code == 403
    assert org.call("post", "/ai-settings/test", json=OLLAMA).status_code == 403
    assert client.get("/ai-settings", headers=root).json()["provider"] == "off"
    bad = {**OLLAMA, "base_url": "file:///etc/passwd"}
    assert client.put("/ai-settings", headers=root, json=bad).status_code == 400


def test_api_key_is_encrypted_hidden_and_not_sent_elsewhere(client, db, root):
    body = {"provider": "openai", "base_url": "https://one.test/v1", "model": "m", "api_key": "sk-secret"}
    saved = client.put("/ai-settings", headers=root, json=body)
    assert saved.json()["has_api_key"] and "sk-secret" not in saved.text
    assert "sk-secret" not in json.dumps(db.get(models.AppSetting, "ai").value)
    del body["api_key"]
    assert client.put("/ai-settings", headers=root, json=body).json()["has_api_key"]
    body["base_url"] = "https://two.test/v1"
    assert not client.put("/ai-settings", headers=root, json=body).json()["has_api_key"]


def test_connection_test(client, root, model):
    model["answer"] = {"ok": True}
    assert client.post("/ai-settings/test", headers=root, json=OLLAMA).json()["ok"]
    assert model["requests"][0]["url"] == "http://ollama.test:11434/api/chat"
    model["answer"] = "not json"
    assert not client.post("/ai-settings/test", headers=root, json=OLLAMA).json()["ok"]


def test_new_tickets_are_triaged_and_suggestions_accepted(client, org, root, model):
    key = org.ok("get", f"/tasks/{org.task}")["key"]
    client.put("/ai-settings", headers=root, json=OLLAMA)
    model["answer"] = {
        "labels": ["Check Out", "ui"],
        "links": [{"key": key, "type": "relates to", "reason": "Same page"},
                  {"key": "NOPE-1", "type": "blocks", "reason": "invented"}],
    }
    new = org.ok("post", "/tasks/", json={"title": "Pay button", "project_id": org.project, "type": "bug_fix"})
    ticket = org.ok("get", f"/tickets/{new['key']}")
    assert ticket["labels"] == [] and ticket["links"] == []  # nothing changes until someone accepts
    assert ticket["triage"]["status"] == "ready"
    assert ticket["triage"]["labels"] == ["check-out", "ui"]
    assert [x["key"] for x in ticket["triage"]["links"]] == [key]

    assert org.call("post", f"/tickets/{new['key']}/triage/accept", "client").status_code == 403
    done = org.ok("post", f"/tickets/{new['key']}/triage/accept")
    assert done["labels"] == ["check-out", "ui"]
    assert [(x["link_type"], x["key"]) for x in done["links"]] == [("relates to", key)]
    assert done["triage"]["status"] == "accepted"
    assert org.call("post", f"/tickets/{new['key']}/triage/accept").status_code == 409


def test_dismiss_changes_nothing(client, org, root, model):
    client.put("/ai-settings", headers=root, json=OLLAMA)
    key = org.ok("get", f"/tasks/{org.task}")["key"]
    model["answer"] = {"labels": ["ui"], "links": []}
    assert org.ok("post", f"/tickets/{key}/triage")["triage"]["status"] == "ready"
    after = org.ok("post", f"/tickets/{key}/triage/dismiss")
    assert after["labels"] == [] and after["triage"]["status"] == "dismissed"


def test_the_model_never_sees_another_organization(client, org, other, root, model):
    client.put("/ai-settings", headers=root, json=OLLAMA)
    org.ok("put", f"/tasks/{org.task}", json={"title": "Confidential merger screen"})
    other.ok("post", "/tasks/", json={"title": "Merger screen", "project_id": other.project, "type": "bug_fix"})
    assert "Confidential" not in json.dumps(model["requests"][-1]["body"])


def test_a_broken_model_does_not_block_ticket_creation(client, org, root, model):
    client.put("/ai-settings", headers=root, json=OLLAMA)
    model["answer"] = "I cannot do that"
    new = org.ok("post", "/tasks/", json={"title": "T", "project_id": org.project, "type": "bug_fix"})
    assert org.ok("get", f"/tickets/{new['key']}")["triage"]["status"] == "failed"


def test_claude_request(monkeypatch):
    sent = {}

    class Fake:
        def __init__(self, **kwargs):
            self.beta = self
            self.messages = self

        def create(self, **request):
            sent.update(request)
            block = type("B", (), {"type": "text", "text": '{"ok": true}'})()
            return type("R", (), {"stop_reason": "end_turn", "content": [block]})()

    monkeypatch.setattr(llm.anthropic, "Anthropic", Fake)
    config = {"provider": "anthropic", "model": ai_settings.DEFAULT_ANTHROPIC_MODEL, "api_key": "k", "base_url": ""}
    assert llm.complete_json(config, "s", "u", {"type": "object"}) == {"ok": True}
    assert sent["output_config"]["effort"] == "low" and sent["fallbacks"] == "default"
