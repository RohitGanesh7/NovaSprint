"""Give every new task and bug a key such as SHOP-27, whichever route creates it.

Tasks and bugs share one number sequence per project, so a key is never ambiguous.
"""
import re

from sqlalchemy import and_, delete, event, func, insert, inspect, or_, select, update
from sqlalchemy.orm import Session, object_session

from .models import (AgentRun, Comment, Project, ProjectRepository, Task, TicketAssignment,
                     TicketLink, TicketTriage)


def project_key_base(title: str) -> str:
    words = re.findall(r"[A-Za-z0-9]+", title or "")
    if len(words) > 1:
        key = "".join(word[0] for word in words[:4])
    else:
        key = words[0][:4] if words else ""
    key = key.upper().lstrip("0123456789")
    return key if len(key) > 1 else "PRJ"


def unused_project_key(connection, tenant_id, title: str) -> str:
    base = project_key_base(title)
    projects = Project.__table__
    taken = {
        row[0] for row in connection.execute(
            select(projects.c.key).where(projects.c.tenant_id.is_not_distinct_from(tenant_id))
        )
    }
    key, n = base, 2
    while key in taken:
        key, n = f"{base}{n}", n + 1
    return key


def next_ticket_key(connection, project_id: int) -> str:
    projects = Project.__table__
    # The UPDATE locks the project row, so two tickets can't get the same number.
    number, key = connection.execute(
        update(projects)
        .where(projects.c.id == project_id)
        .values(ticket_counter=func.coalesce(projects.c.ticket_counter, 0) + 1)
        .returning(projects.c.ticket_counter, projects.c.key)
    ).one()
    return f"{key}-{number}"


@event.listens_for(Project, "before_insert")
def _set_project_key(mapper, connection, project):
    if not project.key:
        project.key = unused_project_key(connection, project.tenant_id, project.title)


def _set_ticket_key(mapper, connection, ticket):
    ticket.key = next_ticket_key(connection, ticket.project_id)


def _delete_links(mapper, connection, ticket):
    kind = "task" if isinstance(ticket, Task) else "bug"
    links = TicketLink.__table__
    connection.execute(delete(links).where(or_(
        and_(links.c.source_type == kind, links.c.source_id == ticket.id),
        and_(links.c.target_type == kind, links.c.target_id == ticket.id),
    )))
    triage = TicketTriage.__table__
    connection.execute(delete(triage).where(triage.c.ticket_type == kind, triage.c.ticket_id == ticket.id))
    runs = AgentRun.__table__
    connection.execute(delete(runs).where(runs.c.ticket_type == kind, runs.c.ticket_id == ticket.id))
    log = TicketAssignment.__table__
    connection.execute(delete(log).where(log.c.ticket_type == kind, log.c.ticket_id == ticket.id))


def _record_assignee(mapper, connection, ticket):
    """Every change of assignee goes into the history, whichever route made it."""
    kind = "task" if isinstance(ticket, Task) else "bug"
    history = inspect(ticket).attrs["assigned_to" if kind == "task" else "in_progress_by"].history
    if not history.added:
        return
    before = history.deleted[0] if history.deleted else None
    after = history.added[0]
    if before == after:
        return
    connection.execute(insert(TicketAssignment.__table__).values(
        ticket_type=kind, ticket_id=ticket.id, from_user_id=before, to_user_id=after,
        changed_by=object_session(ticket).info.get("actor_id")))


def _auto_start_agent(mapper, connection, ticket):
    """If the project asks for it, a card moved to In progress is handed to the coding agent."""
    kind = "task" if isinstance(ticket, Task) else "bug"
    history = inspect(ticket).attrs["status" if kind == "task" else "board_status"].history
    if not history.added or getattr(history.added[0], "value", history.added[0]) != "in_progress":
        return
    repos, runs = ProjectRepository.__table__, AgentRun.__table__
    if not connection.execute(select(repos.c.auto_start).where(repos.c.project_id == ticket.project_id)).scalar():
        return
    from services import billing  # imported late: it needs the models

    if not billing.project_has_ai(connection, ticket.project_id):
        return
    # Only the first time: moving a card back and forth must not open more pull requests.
    if connection.execute(select(runs.c.id).where(
            runs.c.ticket_type == kind, runs.c.ticket_id == ticket.id, runs.c.status != "failed")).first():
        return
    run_id = connection.execute(insert(runs).values(ticket_type=kind, ticket_id=ticket.id, status="queued")
                                .returning(runs.c.id)).scalar()
    object_session(ticket).info.setdefault("agent_runs", []).append(run_id)


def _queue_triage(mapper, connection, ticket):
    """With AI turned on, every new ticket is triaged once it has been saved."""
    from services import ai_settings, billing  # imported late: they need the models

    if object_session(ticket).info.get("importing"):
        return
    if not ai_settings.is_enabled(ai_settings.load_for_project(connection, ticket.project_id)) \
            or not billing.project_has_ai(connection, ticket.project_id):
        return
    kind = "task" if isinstance(ticket, Task) else "bug"
    connection.execute(insert(TicketTriage.__table__).values(
        ticket_type=kind, ticket_id=ticket.id, status="running"))
    object_session(ticket).info.setdefault("triage", []).append((kind, ticket.id))


@event.listens_for(Session, "after_commit")
def _start_triage(session):
    queued = session.info.pop("triage", None)
    if queued:
        from services import triage

        for kind, ticket_id in queued:
            triage.submit(kind, ticket_id)
    runs = session.info.pop("agent_runs", None)
    if runs:
        from services import coding_agent

        for run_id in runs:
            coding_agent.submit(run_id)


@event.listens_for(Session, "after_rollback")
def _drop_triage(session):
    session.info.pop("triage", None)
    session.info.pop("agent_runs", None)


for _model in (Task, Comment):
    event.listen(_model, "before_insert", _set_ticket_key)
    event.listen(_model, "after_insert", _queue_triage)
    event.listen(_model, "after_delete", _delete_links)
    event.listen(_model, "after_update", _auto_start_agent)
    event.listen(_model, "after_insert", _record_assignee)
    event.listen(_model, "after_update", _record_assignee)

# Load the old value before it is overwritten, so the history knows who had the ticket.
for _column in (Task.assigned_to, Comment.in_progress_by):
    event.listen(_column, "set", lambda *args: None, active_history=True)
