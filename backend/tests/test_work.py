import models
import pytest


def test_comments(org):
    url = f"/tasks/{org.task}/comments"
    assert org.ok("get", url) == []
    first = org.ok("post", url, role="tester", json={"content": "  Looks good  "})
    org.ok("post", url, role="developer", json={"content": "Thanks"})
    assert [(c["content"], c["user"]["name"]) for c in org.ok("get", url)] == [
        ("Looks good", f"tester {org.n}"), ("Thanks", f"developer {org.n}")]
    assert org.call("post", url, json={"content": "   "}).status_code == 400
    assert org.ok("get", f"/tasks/{org.task}")["comments_count"] == 2
    titles = [n["title"] for n in org.ok("get", "/notifications/", role="developer")]
    assert "New Comment" in titles
    assert org.call("delete", f"{url}/{first['id']}", "developer").status_code == 403
    org.ok("delete", f"{url}/{first['id']}", role="tester")
    assert len(org.ok("get", url)) == 1


def test_task_with_comments_can_be_deleted(org):
    org.ok("post", f"/tasks/{org.task}/comments", json={"content": "x"})
    org.ok("delete", f"/tasks/{org.task}")


def test_subtasks(org):
    org.ok("post", "/subtasks/", json={
        "parent_task_id": org.task, "title": "Part 1", "assigned_to": org.users["developer"]})
    rows = org.ok("get", f"/subtasks/task/{org.task}")
    assert [(r["title"], r["assigned_to_name"]) for r in rows] == [("Part 1", f"developer {org.n}")]


def test_clear_all_notifications(org):
    org.ok("post", f"/tasks/{org.task}/comments", json={"content": "x"})
    assert org.ok("get", "/notifications/", role="developer")
    org.ok("delete", "/notifications/clear-all", role="developer")
    assert org.ok("get", "/notifications/", role="developer") == []


def test_production_counts_as_finished(org):
    org.ok("put", f"/tasks/{org.task}", json={"status": "production"})
    task = org.ok("get", f"/tasks/{org.task}")
    assert task["completed_at"]
    stats = org.ok("get", f"/sprints/{org.sprint}/stats")
    assert (stats["completed_tasks"], stats["completed_story_points"]) == (1, 3)
    result = org.ok("post", f"/sprints/{org.sprint}/complete")
    assert result["incomplete_tasks_count"] == 0
    assert org.ok("get", f"/tasks/{org.task}")["sprint_id"] == org.sprint


def test_reopened_work_is_not_finished(org):
    org.ok("put", f"/tasks/{org.task}", json={"status": "completed"})
    org.ok("put", f"/tasks/{org.task}", json={"status": "in_progress"})
    assert org.ok("get", f"/tasks/{org.task}")["completed_at"] is None
    history = [a["description"] for a in org.ok("get", f"/activity/task/{org.task}")]
    assert history[:2] == ["Moved from completed to in progress", "Moved from todo to completed"]


ALL = {"in_progress", "deployment", "ready_for_testing", "testing", "testing_failed", "completed", "production"}


@pytest.mark.parametrize("role,allowed", [
    ("developer", {"in_progress", "deployment", "ready_for_testing"}),
    ("tester", {"testing", "testing_failed", "completed", "production"}),
    ("scrum_master", ALL - {"testing_failed"}),
    ("project_manager", ALL - {"testing_failed"}),
    ("company_admin", ALL),
    ("client", set()),
])
def test_board_rules_are_enforced_by_the_server(org, role, allowed):
    for status in sorted(ALL):
        r = org.call("put", f"/tasks/{org.task}", role, json={"status": status})
        assert r.status_code == (200 if status in allowed else 403), (status, r.text)
        org.ok("put", f"/tasks/{org.task}", json={"status": "todo"})
        r = org.call("patch", f"/sprints/{org.sprint}/bugs/{org.bug}/board-status", role,
                     json={"status": status})
        assert r.status_code == (200 if status in allowed else 403), (status, r.text)
        org.ok("patch", f"/sprints/{org.sprint}/bugs/{org.bug}/board-status", json={"status": "todo"})


def test_a_task_cannot_be_created_already_finished(org):
    r = org.call("post", "/tasks/", "developer", json={
        "title": "T", "project_id": org.project, "type": "bug_fix", "status": "production"})
    assert r.status_code == 403


def test_editing_other_fields_keeps_working(org):
    org.ok("put", f"/tasks/{org.task}", role="tester", json={"title": "New", "status": "todo"})


def test_user_story_endpoints(org):
    story = org.ok("post", "/user-stories/", json={
        "title": "S", "project_id": org.project, "effort_points": 5})
    org.ok("post", f"/user-stories/{story['id']}/approve", role="product_owner")
    org.ok("post", f"/user-stories/{story['id']}/reject", role="product_owner", json={"reason": "no"})
    r = org.ok("put", f"/user-stories/{story['id']}", role="developer",
               json={"title": "S2", "approval_status": "approved"})
    assert (r["title"], r["approval_status"]) == ("S2", "rejected")


def test_epic_and_feature_stats(org):
    epic = org.ok("post", "/epics/", json={"name": "E", "project_id": org.project})["id"]
    feature = org.ok("post", "/features/", json={"title": "F", "project_id": org.project, "epic_id": epic})["id"]
    org.ok("get", f"/epics/{epic}/stats")
    org.ok("get", f"/features/{feature}/stats")


def test_bug_life_cycle(org):
    org.ok("post", f"/bugs/{org.bug}/start", role="developer")
    org.ok("put", f"/bugs/{org.bug}/status", role="developer", json={"status": "fixed"})
    org.ok("put", f"/bugs/{org.bug}/status", role="tester", json={"status": "verified"})
    assert org.ok("get", f"/bugs/{org.bug}/comments")["status"] == "verified"


def test_bug_sheet_import(org):
    sheet = "Bug Title,Steps to Reproduce,Expected Result,Actual Result,Severity,Dev Status\nB1,s,e,a,High,open\n"
    r = org.ok("post", "/bugs/upload-sheet", role="tester", data={"project_id": org.project},
               files={"file": ("bugs.csv", sheet, "text/csv")})
    assert r["count"] == 1


def test_reports(org):
    org.ok("get", f"/projects/{org.project}/report")
    assert org.call("get", f"/bugs/reports/download/{org.project}").status_code == 200
