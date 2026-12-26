"""Company B calls every endpoint with company A's ids: it must learn and change nothing."""
import json

from sqlalchemy import select

import main
import models
from app.database import engine

MARK = "ZZSECRET"


def seed(org, db):
    """Give company A one of everything, with a marker in each piece of text."""
    ids = {"project_id": org.project, "story_id": org.story, "backlog_id": org.story,
           "sprint_id": org.sprint, "task_id": org.task, "bug_id": org.bug,
           "user_story_id": org.story, "user_id": org.users["developer"], "tenant_id": org.tenant_id}
    org.ok("put", f"/projects/{org.project}", json={"title": f"{MARK} project"})
    org.ok("put", f"/tasks/{org.task}", json={"title": f"{MARK} task"})
    org.ok("put", f"/sprints/{org.sprint}", json={"name": f"{MARK} sprint"})
    db.query(models.Comment).filter_by(id=org.bug).update({"bug_title": f"{MARK} bug"})
    db.query(models.UserStory).filter_by(id=org.story).update({"title": f"{MARK} story"})
    db.query(models.Tenant).filter_by(id=org.tenant_id).update({"name": f"{MARK} company"})
    for user in db.query(models.User).filter_by(tenant_id=org.tenant_id):
        user.name = f"{MARK} {user.name}"
    db.commit()
    ids["epic_id"] = org.ok("post", "/epics/", json={"name": f"{MARK} epic", "project_id": org.project})["id"]
    ids["feature_id"] = org.ok("post", "/features/", json={
        "title": f"{MARK} feature", "project_id": org.project, "epic_id": ids["epic_id"]})["id"]
    ids["team_id"] = org.ok("post", "/teams/", json={
        "name": f"{MARK} team", "member_user_ids": [org.users["developer"]]})["id"]
    ids["subtask_id"] = org.ok("post", "/subtasks/", json={
        "title": f"{MARK} subtask", "parent_task_id": org.task})["id"]
    ids["comment_id"] = org.ok("post", f"/tasks/{org.task}/comments", json={"content": f"{MARK} comment"})["id"]
    ids["key"] = db.get(models.Task, org.task).key
    ids["channel_id"] = org.ok("post", "/chat/channels", json={"name": f"{MARK}-room"})["id"]
    ids["message_id"] = org.ok("post", f"/chat/channels/{ids['channel_id']}/messages",
                               json={"content": f"{MARK} chat {ids['key']}"})["id"]
    bug_key = db.get(models.Comment, org.bug).key
    ids["link_id"] = org.ok("post", f"/tickets/{ids['key']}/links",
                            json={"link_type": "blocks", "target_key": bug_key})["links"][0]["link_id"]
    org.ok("post", f"/sprint-backlog/sprint/{org.sprint}/add-story/{org.story}")
    ids["sprint_backlog_id"] = db.query(models.SprintBacklog.id).filter_by(sprint_id=org.sprint).first()[0]
    note = db.query(models.Notification).join(models.User).filter(models.User.tenant_id == org.tenant_id).first()
    ids["notification_id"] = note.id if note else 999999
    return ids


def snapshot():
    with engine.connect() as connection:
        return {table.name: {json.dumps([str(v) for v in row]) for row in connection.execute(select(table))}
                for table in models.Base.metadata.sorted_tables}


def bodies(ids):
    """Request bodies that point at company A's records."""
    project, person = ids["project_id"], ids["user_id"]
    named = {"title": "x", "name": "x", "project_id": project, "epic_id": ids["epic_id"],
             "feature_id": ids["feature_id"], "description": "x", "content": "x"}
    dates = {"start_date": "2030-01-01T00:00:00", "end_date": "2030-01-14T00:00:00"}
    return {
        "/projects/": [{**named, **dates, "client_id": person, "member_user_ids": [person],
                        "team_ids": [ids["team_id"]]}],
        "/teams/": [{"name": "stolen", "member_user_ids": [person]}],
        "/sprints/": [{**named, **dates}],
        "/tasks/": [{**named, "type": "bug_fix"}, {**named, "type": "development", "user_story_id": ids["story_id"]}],
        "/subtasks/": [{"title": "x", "parent_task_id": ids["task_id"], "assigned_to": person}],
        "/epics/": [named], "/features/": [named], "/user-stories/": [named], "/product-backlog/": [named],
        "/chat/channels": [{"name": "spy", "private": True, "member_ids": [person]},
                           {"name": "spy2", "project_id": project}],
        "/chat/direct": [{"user_id": person}],
        "/chat/channels/{channel_id}/messages": [{"content": "x"}],
        "/client/feedback": [{"project_id": project, "sprint_id": ids["sprint_id"], "rating": 5,
                              "comment": "x", "feedback": "x", "title": "x"}],
        "/auth/users/create": [{"email": "spy@example.com", "name": "spy", "role": "developer",
                                "tenant_id": ids["tenant_id"]}],
    }


def test_every_endpoint_keeps_companies_apart(org, other, db, outbox):
    ids = seed(org, db)
    before = snapshot()
    markers = [MARK] + [f"{role}{org.n}@example.com" for role in org.users]
    special = bodies(ids)
    generic = {"title": "Hacked", "name": "Hacked", "content": "x", "status": "completed", "reason": "x",
               "labels": ["x"], "user_id": ids["user_id"], "emoji": "👍", "link_type": "relates to",
               "target_key": ids["key"], "repository": "a/b", "assigned_to": ids["user_id"],
               "role": "developer", "priority": "high"}
    form = {k: "x" for k in ("bug_title", "module_name", "steps_to_reproduce", "actual_result", "expected_result")}
    leaks, errors = [], []

    for path, operations in main.app.openapi()["paths"].items():
        if path.startswith(("/auth/login", "/auth/logout", "/auth/reset", "/auth/forgot", "/auth/register")):
            continue
        for method, operation in operations.items():
            values = {**ids}
            if path.startswith("/super-admin"):
                pass
            try:
                url = path.format(**values, folder="bugs", filename="x.png")
            except KeyError as missing:
                errors.append(f"no id for {missing} in {path}")
                continue
            query = {p["name"]: ids[p["name"]] for p in operation.get("parameters", [])
                     if p["in"] == "query" and p["name"] in ids}
            content = operation.get("requestBody", {}).get("content", {})
            for role in ("company_admin", "developer", "tester", "client"):
                for body in special.get(path, [generic]) if method != "get" else [None]:
                    kwargs = {"params": query}
                    if "multipart/form-data" in content:
                        kwargs["data"] = {**form, "project_id": ids["project_id"]}
                    elif body is not None:
                        kwargs["json"] = body
                    try:
                        response = other.call(method, url, role, **kwargs)
                    except Exception as crash:  # the test client passes server crashes on
                        errors.append(f"CRASH {method} {path}: {type(crash).__name__}: {str(crash)[:120]}")
                        db.rollback()
                        continue
                    text = response.text
                    if response.status_code >= 500:
                        errors.append(f"{response.status_code} {method} {path} as {role}")
                    elif response.status_code < 300 and any(m in text for m in markers):
                        leaks.append(f"READ {method} {path} as {role}")
    after = snapshot()

    # Nothing that existed before may be edited or removed if it belongs to company A.
    owned = [MARK] + [f"{role}{org.n}@example.com" for role in org.users]
    for table, rows in before.items():
        for row in rows - after[table]:
            if any(m in row for m in owned):
                leaks.append(f"CHANGED {table}: {row[:200]}")
    # Nothing new may point at company A's people or records.
    a_people = {str(v) for v in org.users.values()}
    columns = {t.name: [c.name for c in t.columns] for t in models.Base.metadata.sorted_tables}
    refs = {"project_id": ids["project_id"], "sprint_id": ids["sprint_id"], "task_id": ids["task_id"],
            "channel_id": ids["channel_id"], "tenant_id": ids["tenant_id"], "team_id": ids["team_id"],
            "epic_id": ids["epic_id"], "feature_id": ids["feature_id"], "parent_task_id": ids["task_id"],
            "user_story_id": ids["story_id"], "bug_id": ids["bug_id"]}
    for table, rows in after.items():
        for row in rows - before[table]:
            record = dict(zip(columns[table], json.loads(row)))
            hit = [k for k, v in refs.items() if record.get(k) == str(v)]
            hit += [k for k in ("user_id", "assigned_to", "client_id") if record.get(k) in a_people]
            if hit:
                leaks.append(f"ADDED {table} {hit}: {row[:160]}")
    print("\n".join(sorted(set(leaks))))
    print("\n".join(sorted(set(errors))))
    assert leaks == [], sorted(set(leaks))
    assert errors == [], "\n" + "\n".join(sorted(set(e[:110] for e in errors)))
