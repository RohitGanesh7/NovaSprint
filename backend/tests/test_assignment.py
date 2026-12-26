import models


def key_of(org, kind="task"):
    url = f"/tasks/{org.task}" if kind == "task" else f"/bugs/{org.bug}/comments"
    return org.ok("get", url)["key"]


def notices(org, role):
    return [n["title"] for n in org.ok("get", "/notifications/", role=role)]


def test_assign_reassign_unassign_with_history_and_notices(org):
    key = key_of(org)
    tester = org.users["tester"]
    got = org.ok("put", f"/tickets/{key}/assignee", role="scrum_master", json={"user_id": tester})
    assert got["assignee"]["id"] == tester
    assert "Ticket assigned to you" in notices(org, "tester")
    assert "Ticket reassigned" in notices(org, "developer")
    assert org.ok("put", f"/tickets/{key}/assignee", json={"user_id": None})["assignee"] is None
    history = org.ok("get", f"/tickets/{key}")["assignment_history"]
    assert [(h["from"], h["to"], h["by"]) for h in history] == [
        (f"tester {org.n}", None, f"company_admin {org.n}"),
        (f"developer {org.n}", f"tester {org.n}", f"scrum_master {org.n}"),
        (None, f"developer {org.n}", f"company_admin {org.n}"),
    ]


def test_bugs_are_assigned_the_same_way(org):
    key = key_of(org, "bug")
    me = org.users["tester"]
    assert org.ok("put", f"/tickets/{key}/assignee", role="tester", json={"user_id": me})["assignee"]["id"] == me
    assert "Ticket assigned to you" not in notices(org, "tester")  # no notice for your own action
    assert org.ok("get", f"/tickets/{key}")["assignment_history"][0]["from"] == f"developer {org.n}"


def test_older_edit_form_also_records_and_notifies(org):
    org.ok("put", f"/tasks/{org.task}", json={"assigned_to": org.users["tester"]})
    assert "Ticket assigned to you" in notices(org, "tester")
    assert org.ok("get", f"/tickets/{key_of(org)}")["assignment_history"][0]["to"] == f"tester {org.n}"


def test_clients_and_outsiders_cannot_assign_or_be_assigned(org, other):
    key = key_of(org)
    for user_id in (org.users["client"], other.users["developer"], 999999):
        assert org.call("put", f"/tickets/{key}/assignee", json={"user_id": user_id}).status_code == 400
    assert org.call("put", f"/tickets/{key}/assignee", "client", json={"user_id": None}).status_code == 403
    assert org.call("get", f"/tickets/{key}/assignees", "client").status_code == 403
    # Another organization may use the same key, but it only ever reaches its own ticket.
    other.call("put", f"/tickets/{key}/assignee", json={"user_id": None})
    assert org.ok("get", f"/tickets/{key}")["assignee"]["id"] == org.users["developer"]
    assert org.ok("get", f"/tickets/{key}", role="client")["assignment_history"] == []


def test_suggests_the_developer_with_experience_then_least_load(org, db):
    spare = models.User(name="Zed", email=f"zed{org.n}@example.com", password="x",
                        role=models.UserRole.DEVELOPER, tenant_id=org.tenant_id)
    db.add(spare)
    db.commit()
    db.add(models.ProjectMember(project_id=org.project, user_id=spare.id))
    db.commit()
    new = org.ok("post", "/tasks/", json={"title": "New", "project_id": org.project, "type": "bug_fix"})
    url = f"/tickets/{new['key']}/assignees"
    best = lambda: next(p for p in org.ok("get", url) if p["suggested"])
    assert best()["name"] == "Zed"  # nothing on their plate
    assert org.users["client"] not in [p["id"] for p in org.ok("get", url)]
    org.ok("put", f"/tickets/{key_of(org)}/labels", json={"labels": ["pay"]})
    org.ok("put", f"/tickets/{new['key']}/labels", json={"labels": ["pay"]})
    org.ok("put", f"/tasks/{org.task}", json={"status": "completed"})
    assert best()["id"] == org.users["developer"] and "same labels" in best()["reason"]
