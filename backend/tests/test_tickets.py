import io

import models
from sqlalchemy import text

from app.database import engine
from services.ticket_schema import ensure_ticket_schema


def keys(org):
    return (org.ok("get", f"/tasks/{org.task}")["key"],
            org.ok("get", f"/bugs/{org.bug}/comments")["key"])


def test_tasks_and_bugs_share_one_number_sequence(org):
    task_key, bug_key = keys(org)
    prefix = org.ok("get", f"/projects/{org.project}")["key"]
    assert (task_key, bug_key) == (f"{prefix}-1", f"{prefix}-2")


def test_each_project_gets_its_own_prefix(org):
    made = [org.ok("post", "/projects/", json={"title": "Web Shop", "start_date": "2030-01-01T00:00:00"})["key"]
            for _ in range(2)]
    assert made == ["WS", "WS2"]


def test_existing_tickets_are_numbered_on_upgrade(org):
    before = keys(org)
    with engine.begin() as connection:
        for table in ("tasks", "comments"):
            connection.execute(text(f"UPDATE {table} SET key = NULL WHERE project_id = :p"), {"p": org.project})
        connection.execute(text("UPDATE projects SET ticket_counter = 0 WHERE id = :p"), {"p": org.project})
    ensure_ticket_schema()
    ensure_ticket_schema()  # a second start changes nothing
    assert keys(org) == before


def test_labels(org):
    task_key, bug_key = keys(org)
    for key in (task_key, bug_key):
        saved = org.ok("put", f"/tickets/{key}/labels", role="developer",
                       json={"labels": ["Check Out", "check-out", " UI "]})
        assert saved["labels"] == ["check-out", "ui"]
    assert org.ok("get", f"/tasks/{org.task}")["labels"] == ["check-out", "ui"]
    assert org.call("put", f"/tickets/{task_key}/labels", "client", json={"labels": []}).status_code == 403


def test_links_read_correctly_from_both_ends(org):
    task_key, bug_key = keys(org)
    mine = org.ok("post", f"/tickets/{bug_key}/links", json={"link_type": "is blocked by", "target_key": task_key})
    assert [(x["link_type"], x["key"]) for x in mine["links"]] == [("is blocked by", task_key)]
    theirs = org.ok("get", f"/tickets/{task_key}")
    assert [(x["link_type"], x["key"]) for x in theirs["links"]] == [("blocks", bug_key)]
    again = org.call("post", f"/tickets/{task_key}/links", json={"link_type": "blocks", "target_key": bug_key})
    assert again.status_code == 400
    own = org.call("post", f"/tickets/{task_key}/links", json={"link_type": "blocks", "target_key": task_key})
    assert own.status_code == 400
    after = org.ok("delete", f"/tickets/{task_key}/links/{theirs['links'][0]['link_id']}")
    assert after["links"] == []


def test_deleting_a_ticket_removes_its_links(org, db):
    task_key, bug_key = keys(org)
    org.ok("post", f"/tickets/{task_key}/links", json={"link_type": "relates to", "target_key": bug_key})
    org.ok("delete", f"/tasks/{org.task}")
    assert org.ok("get", f"/tickets/{bug_key}")["links"] == []


def test_another_organization_cannot_see_or_link_tickets(org, other, client):
    task_key, _ = keys(org)
    # Both organizations may use the same prefix, so compare what comes back.
    other_task, _ = keys(other)
    mine = f"{org.ok('get', f'/projects/{org.project}')['key']}"
    found = other.ok("get", "/tickets/search?q=Task")
    assert {t["id"] for t in found} == {other.task}
    org.ok("put", f"/projects/{org.project}", json={"title": "x"})
    only_mine = org.ok("post", "/tasks/", json={"title": "Secret", "project_id": org.project, "type": "bug_fix"})
    assert only_mine["key"].startswith(mine)
    assert other.call("get", f"/tickets/{only_mine['key']}").status_code == 404
    r = other.call("post", f"/tickets/{other_task}/links",
                   json={"link_type": "blocks", "target_key": only_mine["key"]})
    assert r.status_code == 404
    assert client.get(f"/tickets/{task_key}").status_code == 401


def test_board_version_changes_when_the_board_does(org, other):
    url = f"/sprints/{org.sprint}/version"
    first = org.ok("get", url)["version"]
    assert org.ok("get", url)["version"] == first
    org.ok("put", f"/tasks/{org.task}", json={"status": "in_progress"})
    second = org.ok("get", url)["version"]
    assert second != first
    org.ok("patch", f"/sprints/{org.sprint}/bugs/{org.bug}/board-status", json={"status": "in_progress"})
    assert org.ok("get", url)["version"] != second
    assert other.call("get", url).status_code == 404
