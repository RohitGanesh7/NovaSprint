"""Importing from Jira and Excel."""
import io

import openpyxl

import models
from conftest import Org

HEAD = "Summary,Issue key,Issue Type,Status,Priority,Assignee,Due Date,Labels,Labels,Sprint,Comment\n"


def jira(org):
    developer = f"developer {org.n}"
    return (HEAD + f"Pay by UPI,ABC-1,Story,In Progress,Highest,{developer},15/Jan/30 12:00 AM,pay,web,Sprint 4,"
            "\"01/Jan/30 9:00 AM;abc123;Looks good; ship it\"\n"
            "Login fails,ABC-2,Bug,Done,Low,Nobody Here,not a date,,,,\n"
            ",ABC-3,Task,To Do,,,,,,,\n").encode()


def send(org, data, name="jira.csv", save=False, role="company_admin", project=None):
    return org.call("post", "/import/tickets", role=role, files={"file": (name, data)},
                    data={"project_id": project or org.project, "save": str(save).lower()})


def count(db, org):
    db.expire_all()
    return (db.query(models.Task).filter_by(project_id=org.project).count(),
            db.query(models.Comment).filter_by(project_id=org.project).count())


def test_preview_changes_nothing_then_import_once(db, org):
    before = count(db, org)
    preview = send(org, jira(org)).json()
    assert (preview["tasks"], preview["bugs"]) == (1, 1) and preview["unknown_people"] == ["Nobody Here"]
    assert count(db, org) == before

    saved = send(org, jira(org), save=True)
    assert saved.status_code == 200, saved.text
    assert count(db, org) == (before[0] + 1, before[1] + 1)
    task = db.query(models.Task).filter_by(project_id=org.project, title="Pay by UPI").one()
    assert task.status.value == "in_progress" and task.priority == "critical" and task.key
    assert task.assigned_to == org.users["developer"] and str(task.due_date) == "2030-01-15"
    assert task.labels == ["from-abc-1", "pay", "web", "sprint-4"]
    assert [c.content for c in task.comments] == ["Looks good; ship it"]
    bug = db.query(models.Comment).filter_by(project_id=org.project, bug_title="Login fails").one()
    assert (bug.status, bug.board_status, bug.due_date) == ("verified", "completed", None)

    again = send(org, jira(org), save=True).json()
    assert (again["tasks"], again["bugs"], again["skipped"]) == (0, 0, 2)
    assert count(db, org) == (before[0] + 1, before[1] + 1)


def test_excel(db, org):
    book = openpyxl.Workbook()
    book.active.append(["Title", "Status", "Story Points"])
    book.active.append(["From a sheet", "Done", 3])
    data = io.BytesIO()
    book.save(data)
    assert send(org, data.getvalue(), "work.xlsx", save=True).json()["tasks"] == 1
    assert db.query(models.Task).filter_by(project_id=org.project, title="From a sheet").one().story_points == 3


def test_who_and_what_is_refused(client, db, org):
    other = Org(client, db)
    assert send(org, jira(org), role="developer").status_code == 403
    assert send(org, jira(org), project=other.project, save=True).status_code == 404
    assert send(org, b"Name of thing\nx\n").status_code == 400
    assert send(org, b"not a sheet", "work.xlsx").status_code == 400
    assert send(org, b"Summary\nx\n", "work.txt").status_code == 400
    assert send(org, b"Summary\n" + b"x\n" * 2001).status_code == 400
