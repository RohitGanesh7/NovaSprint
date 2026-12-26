"""Due dates, and what the timeline and calendar are given."""
from conftest import Org


def test_due_date_and_planning_are_private(client, db, org):
    other = Org(client, db)
    key = org.ok("get", "/planning")["tickets"][0]["key"]
    saved = org.ok("put", f"/tickets/{key}/due", json={"due_date": "2030-01-10"})
    assert saved["due_date"] == "2030-01-10"

    data = org.ok("get", "/planning")
    assert [t["due_date"] for t in data["tickets"] if t["key"] == key] == ["2030-01-10"]
    assert data["sprints"][0]["start"] == "2030-01-01" and [p["id"] for p in data["projects"]] == [org.project]

    # Another company sees none of it, even by asking for the project, and cannot change the date.
    theirs = other.ok("get", "/planning")
    assert [p["id"] for p in theirs["projects"]] == [other.project]
    asked = other.ok("get", f"/planning?project_id={org.project}")
    assert asked["tickets"] == [] and asked["sprints"] == []
    # Keys repeat between companies, so their request can only ever touch their own ticket.
    other.call("put", f"/tickets/{key}/due", json={"due_date": "2031-01-01"})
    assert org.ok("get", f"/tickets/{key}")["due_date"] == "2030-01-10"

    assert org.call("put", f"/tickets/{key}/due", role="client", json={"due_date": None}).status_code == 403
    assert org.call("put", f"/tickets/{key}/due", json={"due_date": "1900-01-01"}).status_code == 400
    assert org.ok("put", f"/tickets/{key}/due", json={"due_date": None})["due_date"] is None
