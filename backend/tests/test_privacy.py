"""One organization must never read or change another's data."""
import pytest
import models

NEW_STORY = {"title": "Hacked"}

# method, url (ids belong to the other organization), body
CROSS_ORG = [
    ("get", "/projects/{project}", None),
    ("put", "/projects/{project}", {"title": "Hacked"}),
    ("delete", "/projects/{project}", None),
    ("put", "/product-backlog/{story}", NEW_STORY),
    ("post", "/product-backlog/{story}/approve", None),
    ("post", "/product-backlog/{story}/reject", {"reason": "x"}),
    ("delete", "/product-backlog/{story}", None),
    ("get", "/product-backlog/by-sprint/{sprint}", None),
    ("get", "/product-backlog/stats/{project}", None),
    ("put", "/user-stories/{story}", NEW_STORY),
    ("post", "/user-stories/{story}/approve", None),
    ("get", "/sprints/{sprint}", None),
    ("put", "/sprints/{sprint}", {"name": "Hacked"}),
    ("delete", "/sprints/{sprint}", None),
    ("get", "/sprints/{sprint}/tasks", None),
    ("get", "/sprints/{sprint}/bugs", None),
    ("get", "/sprints/{sprint}/stats", None),
    ("post", "/sprints/{sprint}/start", None),
    ("post", "/sprints/{sprint}/complete", None),
    ("delete", "/sprints/{sprint}/tasks/{task}", None),
    ("delete", "/sprints/{sprint}/bugs/{bug}", None),
    ("patch", "/sprints/{sprint}/bugs/{bug}/board-status", {"status": "completed"}),
    ("get", "/sprint-backlog/sprint/{sprint}", None),
    ("get", "/sprint-backlog/sprint/{sprint}/tasks", None),
    ("get", "/sprint-backlog/sprint/{sprint}/bugs", None),
    ("delete", "/sprint-backlog/sprint/{sprint}/remove-task/{task}", None),
    ("delete", "/sprint-backlog/sprint/{sprint}/remove-bug/{bug}", None),
    ("get", "/tasks/{task}", None),
    ("put", "/tasks/{task}", {"title": "Hacked"}),
    ("delete", "/tasks/{task}", None),
    ("get", "/tasks/{task}/comments", None),
    ("post", "/tasks/{task}/comments", {"content": "hi"}),
    ("get", "/subtasks/task/{task}", None),
    ("get", "/activity/task/{task}", None),
    ("get", "/bugs/{bug}/comments", None),
    ("get", "/bugs/{bug}/attachment", None),
    ("patch", "/bugs/{bug}/dev-comment", {"dev_comments": "x"}),
]


def test_other_organizations_are_off_limits(org, other):
    ids = {k: getattr(org, k) for k in ("project", "story", "sprint", "task", "bug")}
    leaks = []
    for method, url, body in CROSS_ORG:
        r = other.call(method, url.format(**ids), json=body)
        if r.status_code != 404:
            leaks.append((method, url, r.status_code))
    form = {k: "x" for k in ("bug_title", "module_name", "steps_to_reproduce", "actual_result", "expected_result")}
    for method, url, extra in [
        ("put", f"/bugs/{org.bug}", {"data": form}),
        ("delete", f"/bugs/{org.bug}", {}),
        ("put", f"/bugs/{org.bug}/status", {"json": {"status": "verified"}}),
    ]:
        r = other.call(method, url, role="tester", **extra)
        if r.status_code != 404:
            leaks.append((method, url, r.status_code))
    assert leaks == []


def test_lists_show_only_your_organization(org, other):
    emails = {u["email"] for u in other.ok("get", "/auth/clients")}
    assert emails == {f"client{other.n}@example.com"}
    assert {b["id"] for b in other.ok("get", "/bugs/")["data"]} == {other.bug}


def test_records_cannot_be_linked_across_organizations(org, other):
    r = other.call("put", f"/tasks/{other.task}", json={"assigned_to": org.users["developer"]})
    assert r.status_code == 400
    r = other.call("put", f"/tasks/{other.task}", json={"sprint_id": org.sprint})
    assert r.status_code == 400


def test_notifications_stay_inside_the_organization(org, other, db):
    org.ok("put", f"/tasks/{org.task}", role="developer", json={"status": "ready_for_testing"})
    org.ok("put", f"/tasks/{org.task}", role="tester", json={"status": "testing_failed"})
    org.ok("put", f"/tasks/{org.task}", role="tester", json={"status": "completed"})
    org.ok("patch", f"/sprints/{org.sprint}/bugs/{org.bug}/board-status", "developer",
           json={"status": "ready_for_testing"})
    org.ok("patch", f"/sprints/{org.sprint}/bugs/{org.bug}/board-status", "tester",
           json={"status": "testing_failed"})
    recipients = {
        row[0] for row in db.query(models.User.tenant_id)
        .join(models.Notification, models.Notification.user_id == models.User.id)
        .filter(models.Notification.project_id == org.project)
    }
    assert recipients == {org.tenant_id}


def test_a_client_sees_only_their_own_projects(org, db):
    outsider = models.User(name="o", email=f"outsider{org.n}@example.com", password="x",
                           role=models.UserRole.CLIENT, tenant_id=org.tenant_id)
    db.add(outsider)
    db.commit()
    db.query(models.Project).filter_by(id=org.project).update({"client_id": outsider.id})
    db.commit()
    assert org.ok("get", "/bugs/", role="client")["data"] == []
    assert org.call("get", f"/bugs/{org.bug}/comments", "client").status_code == 404


def test_uploads_need_a_signed_link(client, org):
    signed = org.ok("get", f"/bugs/{org.bug}/comments")["attachment_url"]
    path = signed.split("?")[0]
    good = client.get(signed)
    assert good.status_code == 200 and good.content.startswith(b"\x89PNG")
    assert client.get(path).status_code == 403
    assert client.get(signed[:-1] + ("0" if signed[-1] != "0" else "1")).status_code == 403
    expired = path + "?expires=1&signature=" + signed.split("signature=")[1]
    assert client.get(expired).status_code == 403
    assert client.get("/uploads/bugs/..%2F..%2Fmain.py").status_code in (403, 404)


def test_project_documents(client, org, other):
    stolen = org.ok("get", f"/bugs/{org.bug}/comments")["attachment_url"].split("?")[0]
    # Naming someone else's file must not produce a link to it.
    project = other.ok("put", f"/projects/{other.project}", json={"requirements_file": stolen})
    assert project["requirements_file"] is None
    made = other.ok("post", "/projects/", json={
        "title": "P", "start_date": "2030-01-01T00:00:00", "requirements_file": stolen})
    assert made["requirements_file"] is None


def test_signed_out_people_get_nothing(client, org):
    ids = {k: getattr(org, k) for k in ("project", "story", "sprint", "task", "bug")}
    for method, url, body in CROSS_ORG:
        assert client.request(method.upper(), url.format(**ids), json=body).status_code == 401, url
