"""Messages from visitors are emailed to the people who run the platform."""


def test_enquiry_goes_only_to_support(client, outbox, monkeypatch):
    monkeypatch.setenv("SUPPORT_EMAIL", "help@platform.test")
    body = {"topic": "basic", "name": "Asha\nBcc: x@evil.test", "email": "asha@example.com",
            "company": "Acme", "message": "Call me", "to": "someone@else.test"}
    assert client.post("/enquiry", json=body).status_code == 200
    assert outbox[-1]["to"] == "help@platform.test" and "\n" not in outbox[-1]["subject"]
    assert "asha@example.com" in outbox[-1]["body"] and "Basic plan" in outbox[-1]["body"]
    sent = len(outbox)
    # A program that fills the hidden box is thanked and ignored.
    assert client.post("/enquiry", json={**body, "website": "spam"}).status_code == 200
    assert len(outbox) == sent
    assert client.post("/enquiry", json={**body, "email": "nope"}).status_code == 422
