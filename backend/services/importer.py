"""Bring tickets in from a Jira CSV export or an Excel sheet."""
import csv
import io
import re
from datetime import date, datetime

import openpyxl

import models
from services import assignment
from services.triage import normalize_label

MAX_BYTES = 5 * 1024 * 1024
MAX_ROWS = 2000
MAX_COLUMNS = 300

# Our name for a column, and the headings Jira or a hand-made sheet may use for it.
COLUMNS = {
    "title": ("summary", "title", "task", "task name", "bug title", "name", "issue"),
    "description": ("description", "details", "steps to reproduce"),
    "type": ("issue type", "type"),
    "status": ("status",),
    "priority": ("priority",),
    "assignee": ("assignee", "assigned to", "owner"),
    "due": ("due date", "duedate", "due"),
    "points": ("story points", "custom field (story points)", "custom field (story point estimate)", "points"),
    "labels": ("labels", "label", "tags"),
    "sprint": ("sprint",),
    "comments": ("comment", "comments"),
    "module": ("component", "components", "component/s", "module", "module name"),
    "key": ("issue key", "key"),
}

STATUSES = {
    "todo": ("to do", "todo", "open", "backlog", "selected for development", "new", "reopened", "reopen", "blocked"),
    "in_progress": ("in progress", "in-progress", "doing", "in review", "code review", "in development"),
    "ready_for_testing": ("ready for testing", "ready for test", "ready for qa", "fixed"),
    "testing": ("testing", "in testing", "in qa", "qa"),
    "completed": ("done", "closed", "resolved", "complete", "completed", "verified", "released"),
}
PRIORITIES = {"highest": "critical", "critical": "critical", "blocker": "critical", "high": "high", "major": "high",
              "medium": "medium", "normal": "medium", "low": "low", "lowest": "low", "minor": "low",
              "trivial": "low"}
# For bugs, our task status becomes (bug status, board column).
BUG_STATUS = {"todo": ("open", "todo"), "in_progress": ("in_progress", "in_progress"),
              "ready_for_testing": ("fixed", "todo"), "testing": ("fixed", "todo"),
              "completed": ("verified", "completed")}
# Day before month, as written in India.
DATE_FORMATS = ("%Y-%m-%d", "%d/%b/%y", "%d/%b/%Y", "%d-%b-%y", "%d-%b-%Y", "%d/%m/%Y", "%d-%m-%Y",
                "%d/%m/%y", "%d %b %Y", "%m/%d/%Y")


class ImportProblem(Exception):
    """A message for the person who uploaded the file."""


def _clean(value) -> str:
    if value is None:
        return ""
    if isinstance(value, (datetime, date)):
        return value.strftime("%Y-%m-%d")
    return str(value).replace("\x00", "").strip()


def read_table(name: str, data: bytes):
    """The heading row and the other rows, as text."""
    if len(data) > MAX_BYTES:
        raise ImportProblem("The file is bigger than 5 MB. Export fewer tickets at a time.")
    rows = []
    if name.lower().endswith(".xlsx"):
        try:
            book = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
            for row in book.worksheets[0].iter_rows(max_col=MAX_COLUMNS, values_only=True):
                rows.append([_clean(cell) for cell in row])
                if len(rows) > MAX_ROWS + 50:
                    break
        except Exception:
            raise ImportProblem("That Excel file could not be read. Save it again as .xlsx.")
    elif name.lower().endswith(".csv"):
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = data.decode("cp1252", errors="replace")
        first = text.split("\n", 1)[0]
        delimiter = max(",;\t", key=first.count)
        try:
            for row in csv.reader(io.StringIO(text, newline=""), delimiter=delimiter):
                rows.append([_clean(cell) for cell in row[:MAX_COLUMNS]])
                if len(rows) > MAX_ROWS + 50:
                    break
        except csv.Error:
            raise ImportProblem("That CSV file could not be read. One cell may be far too long.")
    else:
        raise ImportProblem("Upload a .csv or .xlsx file.")
    rows = [row for row in rows if any(row)]
    if len(rows) < 2:
        raise ImportProblem("The file needs a heading row and at least one ticket.")
    if len(rows) - 1 > MAX_ROWS:
        raise ImportProblem(f"The file has more than {MAX_ROWS} tickets. Split it and import each part.")
    return rows[0], rows[1:]


def _find_columns(headings):
    lowered = [heading.lower().strip() for heading in headings]
    found = {}
    for field, names in COLUMNS.items():
        for name in names:
            places = [i for i, heading in enumerate(lowered) if heading == name]
            if places:
                found[field] = places  # Jira repeats Labels, Sprint and Comment
                break
    if "title" not in found:
        raise ImportProblem("No title column found. Name it Summary or Title.")
    return found


def _date(text: str):
    if not text:
        return None
    first = re.split(r"[ T](?=\d{1,2}:)", text)[0].strip()  # drop a time of day
    for pattern in DATE_FORMATS:
        try:
            found = datetime.strptime(first, pattern).date()
        except ValueError:
            continue
        return found if 2000 <= found.year <= 2100 else None
    return None


def _status(text: str):
    word = " ".join(text.lower().split())
    for ours, theirs in STATUSES.items():
        if word in theirs:
            return ours, True
    return "todo", not word


def _comment(text: str) -> str:
    """Jira writes a comment as date;author;text."""
    parts = text.split(";", 2)
    return parts[2].strip() if len(parts) == 3 and re.search(r"\d", parts[0]) else text


def parse(headings, rows):
    """Turn rows into tickets, noting whatever could not be understood."""
    columns = _find_columns(headings)
    tickets, statuses, warnings, bad_dates, untitled = [], {}, [], 0, 0

    for row in rows:
        def values(field):
            return [row[i] for i in columns.get(field, []) if i < len(row) and row[i]]

        def value(field):
            return next(iter(values(field)), "")

        title = value("title")
        if not title:
            untitled += 1
            continue
        status, understood = _status(value("status"))
        if value("status"):
            statuses[value("status")] = status if understood else f"{status} (not recognised)"
        due = _date(value("due"))
        if value("due") and not due:
            bad_dates += 1
        labels = []
        for cell in values("labels"):
            labels += re.split(r"[,;]", cell)
        labels += values("sprint")[-1:]  # the sprint it was last in
        source = normalize_label(value("key"))
        if source:
            labels.insert(0, f"from-{source}"[:30])
        kind = value("type").lower()
        if kind == "epic":
            labels.append("epic")
        try:
            points = max(0, min(1000, round(float(value("points")))))
        except (ValueError, OverflowError):
            points = None
        tickets.append({
            "bug": kind in ("bug", "defect"),
            "title": title, "description": "\n\n".join(values("description")),
            "status": status, "priority": PRIORITIES.get(value("priority").lower(), "medium"),
            "assignee": value("assignee"), "due": due, "points": points,
            "labels": list(dict.fromkeys(filter(None, (normalize_label(label) for label in labels))))[:20],
            "comments": [_comment(c) for c in values("comments")][:50],
            "module": value("module") or "Imported",
            "source": f"from-{source}"[:30] if source else "",
        })
    if untitled:
        warnings.append(f"{untitled} row(s) have no title and will be left out.")
    if bad_dates:
        warnings.append(f"{bad_dates} due date(s) could not be read and will be left empty.")
    used = {i for places in columns.values() for i in places}
    return tickets, {
        "columns": {field: headings[places[0]] for field, places in columns.items()},
        "ignored_columns": sorted({h for i, h in enumerate(headings) if h and i not in used})[:40],
        "statuses": statuses,
        "warnings": warnings,
    }


def run(db, user, project, tickets, save: bool):
    """Count what would be imported, and add it when `save` is true."""
    people = {}
    for person in assignment.candidates(db, project):
        people.setdefault(person.name.strip().lower(), person.id)
        people[person.email.lower()] = person.id

    # A second import of the same file must not add everything twice.
    old_labels, old_titles = set(), set()
    for model, title in ((models.Task, models.Task.title), (models.Comment, models.Comment.bug_title)):
        for labels, name in db.query(model.labels, title).filter(model.project_id == project.id):
            old_labels.update(labels or [])
            old_titles.add((name or "").strip().lower())

    unknown, fresh, skipped = set(), [], 0
    for ticket in tickets:
        seen = (ticket["source"] in old_labels if ticket["source"]
                else ticket["title"][:200].strip().lower() in old_titles)
        if seen:
            skipped += 1
            continue
        ticket["user_id"] = people.get(ticket["assignee"].strip().lower())
        if ticket["assignee"] and not ticket["user_id"]:
            unknown.add(ticket["assignee"])
        fresh.append(ticket)

    if save:
        db.info["importing"] = True  # no AI run for every old ticket
        db.info["actor_id"] = user.id
        try:
            for ticket in fresh:
                _add(db, user, project, ticket)
            db.commit()
        finally:
            db.info.pop("importing", None)

    return {
        "tasks": sum(not t["bug"] for t in fresh), "bugs": sum(t["bug"] for t in fresh),
        "skipped": skipped, "unknown_people": sorted(unknown)[:30],
        "sample": [{"title": t["title"][:200], "type": "bug" if t["bug"] else "task", "status": t["status"],
                    "priority": t["priority"], "assignee": t["assignee"] if t["user_id"] else ""}
                   for t in fresh[:8]],
    }


def _add(db, user, project, ticket):
    done = ticket["status"] == "completed"
    if ticket["bug"]:
        status, column = BUG_STATUS[ticket["status"]]
        db.add(models.Comment(
            project_id=project.id, user_id=user.id, reported_by=user.id, bug_title=ticket["title"][:255],
            steps_to_reproduce=ticket["description"], module_name=ticket["module"][:255],
            status=status, board_status=column, priority=ticket["priority"], severity=ticket["priority"],
            in_progress_by=ticket["user_id"], due_date=ticket["due"], labels=ticket["labels"],
            dev_comments="\n\n".join(ticket["comments"]) or None))
        return
    task = models.Task(
        project_id=project.id, created_by=user.id, title=ticket["title"][:200],
        description=ticket["description"], assigned_to=ticket["user_id"],
        status=models.TaskStatus(ticket["status"]), priority=ticket["priority"],
        story_points=ticket["points"], due_date=ticket["due"], labels=ticket["labels"],
        completed_at=datetime.utcnow() if done else None)
    task.comments = [models.TaskComment(user_id=user.id, content=text) for text in ticket["comments"] if text]
    db.add(task)
