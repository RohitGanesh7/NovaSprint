"""A company's own AI key."""
import models
from conftest import Org
from services import ai_settings, llm

KEY = {"provider": "anthropic", "model": "claude-opus-5-6", "api_key": "sk-company-one"}


def test_key_is_private_encrypted_and_used_only_for_that_company(client, db, org):
    one, two = org, Org(client, db)
    admin = one.headers["company_admin"]
    saved = client.put("/ai-settings/company", json=KEY, headers=admin)
    assert saved.status_code == 200 and saved.json()["has_api_key"]
    assert "sk-company-one" not in saved.text
    assert "sk-company-one" not in str(ai_settings.stored_company(db, one.tenant_id))
    assert ai_settings.load(db, one.tenant_id)["api_key"] == "sk-company-one"
    assert ai_settings.load_for_project(db, one.project)["api_key"] == "sk-company-one"
    assert not ai_settings.load(db, two.tenant_id).get("own")
    other = client.get("/ai-settings/company", headers=two.headers["company_admin"]).json()
    assert other["own"] is False and other["has_api_key"] is False

    removed = client.delete("/ai-settings/company", headers=admin)
    assert removed.json()["own"] is False
    db.expire_all()
    assert not ai_settings.load(db, one.tenant_id).get("own")


def test_only_the_company_admin_and_only_known_services(client, db, org):
    developer = org.headers["developer"]
    assert client.put("/ai-settings/company", json=KEY, headers=developer).status_code == 403
    assert client.get("/ai-settings/company", headers=developer).status_code == 403
    admin = org.headers["company_admin"]
    assert client.put("/ai-settings/company", json={**KEY, "provider": "ollama"}, headers=admin).status_code == 422
    # An address sent by a company is ignored.
    client.put("/ai-settings/company", json={**KEY, "provider": "openai", "base_url": "http://127.0.0.1:9"},
               headers=admin)
    assert ai_settings.load(org.db, org.tenant_id)["base_url"] == "https://api.openai.com/v1"
    # A saved key is not sent to a different service.
    moved = client.put("/ai-settings/company", json={"provider": "anthropic", "model": "claude-opus-5-6"},
                       headers=admin)
    assert moved.status_code == 400
    client.delete("/ai-settings/company", headers=admin)


def test_requirement_reading_uses_the_chosen_model(monkeypatch):
    import routes.ai  # noqa: F401  (puts ai_agent on the path)
    from llm_client import chosen_model, query_llm

    asked = []
    monkeypatch.setattr(llm, "complete_text", lambda config, prompt, limit: asked.append(prompt) or "answer")
    token = chosen_model.set(lambda prompt, limit: llm.complete_text({}, prompt, limit))
    try:
        assert query_llm("read this") == "answer" and asked == ["read this"]
    finally:
        chosen_model.reset(token)
