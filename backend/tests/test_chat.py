"""Team chat: who can read what, threads, reactions, unread counts and alerts."""
import models


def general(org, role="developer"):
    return org.ok("get", "/chat/overview", role)["channels"][0]["id"]


def say(org, channel, content, role="developer", **extra):
    return org.ok("post", f"/chat/channels/{channel}/messages", role, json={"content": content, **extra})


def messages(org, channel, role="developer"):
    return org.ok("get", f"/chat/channels/{channel}/messages", role)["messages"]


def test_clients_and_other_companies_are_kept_out(org, other):
    channel = general(org)
    message = say(org, channel, "Internal only")
    assert org.call("get", "/chat/overview", "client").status_code == 403
    assert org.call("get", f"/chat/channels/{channel}/messages", "client").status_code == 403
    assert other.call("get", f"/chat/channels/{channel}/messages", "company_admin").status_code == 404
    assert other.call("get", f"/chat/messages/{message['id']}/thread").status_code == 404
    assert other.call("delete", f"/chat/messages/{message['id']}").status_code == 404
    assert other.call("post", "/chat/direct", json={"user_id": org.users["developer"]}).status_code == 404
    people = org.ok("get", "/chat/overview", "developer")["people"]
    assert org.users["client"] not in [p["id"] for p in people]


def test_direct_and_private_chats_are_for_members_only(org):
    dm = org.ok("post", "/chat/direct", "developer", json={"user_id": org.users["tester"]})["id"]
    assert org.ok("post", "/chat/direct", "tester", json={"user_id": org.users["developer"]})["id"] == dm
    say(org, dm, "between us")
    assert org.call("get", f"/chat/channels/{dm}/messages", "company_admin").status_code == 404
    assert [m["content"] for m in messages(org, dm, "tester")] == ["between us"]

    secret = org.ok("post", "/chat/channels", "developer", json={"name": "Leads Only", "private": True})["id"]
    assert org.call("get", f"/chat/channels/{secret}/messages", "company_admin").status_code == 404
    assert "leads-only" not in [c["name"] for c in org.ok("get", "/chat/overview", "tester")["channels"]]


def test_project_channel_follows_project_access(org, db):
    channel = org.ok("post", "/chat/channels", json={"name": "proj", "project_id": org.project})["id"]
    say(org, channel, "hello")
    db.query(models.ProjectMember).filter_by(project_id=org.project, user_id=org.users["tester"]).delete()
    db.commit()
    assert org.call("get", f"/chat/channels/{channel}/messages", "tester").status_code == 404


def test_threads_reactions_unread_and_delete(org):
    channel = general(org)
    root = say(org, channel, "Can someone check this?", "tester")

    def unread():
        return [c for c in org.ok("get", "/chat/overview", "developer")["channels"] if c["id"] == channel][0]["unread"]

    assert unread() == 1
    assert len(messages(org, channel)) == 1
    assert unread() == 0

    say(org, channel, "On it", parent_id=root["id"])
    listed = messages(org, channel)
    assert [m["content"] for m in listed] == ["Can someone check this?"]
    assert listed[0]["reply_count"] == 1
    assert [r["content"] for r in org.ok("get", f"/chat/messages/{root['id']}/thread", "tester")["replies"]] == ["On it"]

    url = f"/chat/messages/{root['id']}/reactions"
    assert org.ok("post", url, "developer", json={"emoji": "👍"})["reactions"] == [{"emoji": "👍", "count": 1, "mine": True}]
    assert org.ok("post", url, "developer", json={"emoji": "👍"})["reactions"] == []

    assert org.call("delete", f"/chat/messages/{root['id']}", "developer").status_code == 403
    org.ok("delete", f"/chat/messages/{root['id']}", "tester")
    assert messages(org, channel) == []


def test_ticket_keys_become_cards_and_mentions_ring_the_bell(org, db):
    channel = general(org)
    key = db.get(models.Task, org.task).key
    tester = db.get(models.User, org.users["tester"])
    message = say(org, channel, f"@{tester.name} please look at {key} and NOPE-1")
    assert [(t["key"], t["title"]) for t in message["tickets"]] == [(key, "Task")]
    alerts = db.query(models.Notification).filter_by(user_id=tester.id, type=models.NotificationType.MENTION).all()
    assert len(alerts) == 1 and "#general" in alerts[0].title
