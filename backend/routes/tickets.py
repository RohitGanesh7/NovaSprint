"""Look up any task or bug by its key, and manage its labels and links."""
import re
from datetime import date, datetime
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session

import models
from services import billing
from app.database import get_db
from core.auth import effective_user_role, get_current_user
from core.tenant_scope import filter_projects_query, get_project_for_user
from security.rate_limiter import limiter
from services import ai_settings, assignment, coding_agent, triage

router = APIRouter(prefix="/tickets", tags=["Tickets"])

MODELS = {"task": models.Task, "bug": models.Comment}
INVERSE = {"blocks": "is blocked by", "duplicates": "is duplicated by", "relates to": "relates to"}


class LabelsUpdate(BaseModel):
    labels: List[str] = Field(..., max_length=20)


class AssigneeUpdate(BaseModel):
    user_id: Optional[int]  # null takes the ticket off everyone


class DueUpdate(BaseModel):
    due_date: Optional[date]  # null removes the date


class AgentStart(BaseModel):
    feedback: str = Field("", max_length=2000)  # what is still wrong with the last attempt


class LinkCreate(BaseModel):
    link_type: Literal["blocks", "is blocked by", "relates to", "duplicates", "is duplicated by"]
    target_key: str = Field(..., min_length=3, max_length=30)


def _title(kind, ticket):
    return ticket.title if kind == "task" else (ticket.bug_title or "Bug")


def _status(kind, ticket):
    status = ticket.status if kind == "task" else (ticket.board_status if ticket.sprint_id else ticket.status)
    return getattr(status, "value", status)


def _summary(kind, ticket):
    return {"key": ticket.key, "type": kind, "id": ticket.id,
            "title": _title(kind, ticket), "status": _status(kind, ticket)}


def _visible_projects(db, user):
    return filter_projects_query(db, db.query(models.Project.id), user)


def _find(db: Session, user: models.User, key: str):
    for kind, model in MODELS.items():
        ticket = db.query(model).filter(
            model.key == key.strip().upper(),
            model.project_id.in_(_visible_projects(db, user).scalar_subquery()),
        ).first()
        if ticket:
            return kind, ticket
    raise HTTPException(status_code=404, detail="Ticket not found")


def _editable(db, user, key):
    if effective_user_role(user) == models.UserRole.CLIENT:
        raise HTTPException(status_code=403, detail="Your role cannot edit tickets")
    return _find(db, user, key)


def _links(db, user, kind, ticket):
    Link = models.TicketLink
    rows = db.query(Link).filter(or_(
        and_(Link.source_type == kind, Link.source_id == ticket.id),
        and_(Link.target_type == kind, Link.target_id == ticket.id),
    )).order_by(Link.id).all()
    result = []
    for row in rows:
        outward = (row.source_type, row.source_id) == (kind, ticket.id)
        other_kind, other_id = (row.target_type, row.target_id) if outward else (row.source_type, row.source_id)
        other = db.get(MODELS[other_kind], other_id)
        if other and get_project_for_user(db, user, other.project_id):
            result.append({"link_id": row.id,
                           "link_type": row.link_type if outward else INVERSE[row.link_type],
                           **_summary(other_kind, other)})
    return result


def _detail(db, user, kind, ticket):
    description = ticket.description if kind == "task" else ticket.steps_to_reproduce
    return {**_summary(kind, ticket), "description": description, "priority": ticket.priority,
            "project_id": ticket.project_id, "labels": ticket.labels or [],
            "links": _links(db, user, kind, ticket),
            "due_date": ticket.due_date.isoformat() if ticket.due_date else None,
            "can_edit": effective_user_role(user) != models.UserRole.CLIENT,
            "ai_enabled": ai_settings.is_enabled(ai_settings.load_for_project(db, ticket.project_id)) and billing.project_has_ai(db, ticket.project_id),
            "triage": _triage(db, user, kind, ticket),
            **_assignment(db, user, kind, ticket),
            **_agent(db, user, kind, ticket)}


def _assignment(db, user, kind, ticket):
    def name(user_id):
        person = db.get(models.User, user_id) if user_id else None
        return person.name if person else None

    role = effective_user_role(user)
    current = assignment.assignee_id(kind, ticket)
    rows = db.query(models.TicketAssignment).filter_by(ticket_type=kind, ticket_id=ticket.id) \
        .order_by(models.TicketAssignment.id.desc()).limit(10).all()
    history = [] if role == models.UserRole.CLIENT else [
        {"from": name(r.from_user_id), "to": name(r.to_user_id), "by": name(r.changed_by),
         "at": r.created_at.isoformat() + "Z"} for r in rows]
    return {"assignee": {"id": current, "name": name(current)} if current else None,
            "can_assign": role != models.UserRole.CLIENT, "assignment_history": history}


@router.get("/{key}/assignees")
def assignee_options(key: str, db: Session = Depends(get_db),
                     current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    return assignment.options(db, db.get(models.Project, ticket.project_id), kind, ticket)


@router.put("/{key}/assignee")
async def set_assignee(key: str, body: AssigneeUpdate, db: Session = Depends(get_db),
                       current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    project = db.get(models.Project, ticket.project_id)
    if ticket.sprint_id and effective_user_role(current_user) != models.UserRole.COMPANY_ADMIN:
        sprint = db.get(models.Sprint, ticket.sprint_id)
        if sprint and sprint.status == "completed":
            raise HTTPException(status_code=400, detail="This sprint is completed, so its tickets are locked")
    previous = assignment.assignee_id(kind, ticket)
    if body.user_id is not None and body.user_id != previous:
        if body.user_id not in {p.id for p in assignment.candidates(db, project)}:
            raise HTTPException(status_code=400, detail="That person is not on this project")
    assignment.set_assignee(kind, ticket, body.user_id)
    db.commit()
    await assignment.notify(db, kind, ticket, current_user, previous)
    return _detail(db, current_user, kind, ticket)


@router.put("/{key}/due")
def set_due_date(key: str, body: DueUpdate, db: Session = Depends(get_db),
                 current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    if ticket.sprint_id and effective_user_role(current_user) != models.UserRole.COMPANY_ADMIN:
        sprint = db.get(models.Sprint, ticket.sprint_id)
        if sprint and sprint.status == "completed":
            raise HTTPException(status_code=400, detail="This sprint is completed, so its tickets are locked")
    if body.due_date and not 2000 <= body.due_date.year <= 2100:
        raise HTTPException(status_code=400, detail="Pick a year between 2000 and 2100")
    ticket.due_date = body.due_date
    ticket.updated_at = datetime.utcnow()
    db.commit()
    return _detail(db, current_user, kind, ticket)


AGENT_ROLES = coding_agent.AGENT_ROLES


def _agent(db, user, kind, ticket):
    role = effective_user_role(user)
    if role == models.UserRole.CLIENT:
        return {"agent": None, "agent_ready": False, "can_run_agent": False, "can_connect_repo": False}
    has_ai = billing.project_has_ai(db, ticket.project_id)
    ready = coding_agent.ready(db, ticket.project_id)
    return {"agent": coding_agent.state(coding_agent.latest(db, kind, ticket.id)), "agent_ready": ready,
            "can_run_agent": role in AGENT_ROLES, "can_connect_repo": has_ai and role == models.UserRole.COMPANY_ADMIN}


def _triage(db, user, kind, ticket):
    record = triage.get_record(db, kind, ticket.id)
    if not record or effective_user_role(user) == models.UserRole.CLIENT:
        return None
    status, error = record.status, record.error
    if status == "running" and not triage.is_running(record):
        status, error = "failed", "Triage did not finish. Try again."
    links = []
    for item in record.links if status == "ready" else []:
        other = db.get(MODELS[item["target_type"]], item["target_id"])
        if other and get_project_for_user(db, user, other.project_id):
            links.append({"link_type": item["link_type"], "reason": item["reason"],
                          **_summary(item["target_type"], other)})
    return {"status": status, "error": error,
            "labels": record.labels if status == "ready" else [], "links": links}


@router.get("/search")
def search_tickets(q: str = "", db: Session = Depends(get_db),
                   current_user: models.User = Depends(get_current_user)):
    """Find tickets by key or title, newest first."""
    q = q.strip()
    if len(q) < 2:
        return []
    pattern = "%" + re.sub(r"([\\%_])", r"\\\1", q) + "%"
    found = []
    for kind, model in MODELS.items():
        title = model.title if kind == "task" else model.bug_title
        rows = db.query(model).filter(
            model.project_id.in_(_visible_projects(db, current_user).scalar_subquery()),
            or_(model.key.ilike(pattern), func.coalesce(title, "").ilike(pattern)),
        ).order_by(model.id.desc()).limit(10).all()
        found += [_summary(kind, row) for row in rows]
    found.sort(key=lambda t: t["key"] != q.upper())
    return found[:10]


@router.get("/{key}")
def get_ticket(key: str, db: Session = Depends(get_db),
               current_user: models.User = Depends(get_current_user)):
    return _detail(db, current_user, *_find(db, current_user, key))


@router.put("/{key}/labels")
def set_labels(key: str, body: LabelsUpdate, db: Session = Depends(get_db),
               current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    labels = []
    for raw in body.labels:
        label = "-".join(raw.strip().lower().split())
        if len(label) > 30:
            raise HTTPException(status_code=400, detail="A label can be at most 30 characters")
        if label and label not in labels:
            labels.append(label)
    ticket.labels = labels
    db.commit()
    return _detail(db, current_user, kind, ticket)


@router.post("/{key}/links")
def add_link(key: str, body: LinkCreate, db: Session = Depends(get_db),
             current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    other_kind, other = _find(db, current_user, body.target_key)
    if (kind, ticket.id) == (other_kind, other.id):
        raise HTTPException(status_code=400, detail="A ticket cannot be linked to itself")
    if not _link(db, current_user, (kind, ticket.id), (other_kind, other.id), body.link_type):
        raise HTTPException(status_code=400, detail="These tickets are already linked")
    db.commit()
    return _detail(db, current_user, kind, ticket)


def _link(db, user, mine, theirs, link_type):
    """Add one link unless it is already there."""
    source, target = mine, theirs
    for forward, backward in INVERSE.items():
        if link_type == backward and forward != backward:
            source, target, link_type = target, source, forward
    Link = models.TicketLink
    pairs = [(source, target)] + ([(target, source)] if link_type == "relates to" else [])
    for a, b in pairs:
        if db.query(Link).filter_by(source_type=a[0], source_id=a[1], target_type=b[0],
                                    target_id=b[1], link_type=link_type).first():
            return False
    db.add(Link(source_type=source[0], source_id=source[1], target_type=target[0],
                target_id=target[1], link_type=link_type, created_by=user.id))
    db.flush()
    return True


@router.post("/{key}/triage")
@limiter.limit("10/minute")
def run_triage(request: Request, key: str, db: Session = Depends(get_db),
               current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    if not ai_settings.is_enabled(ai_settings.load_for_project(db, ticket.project_id)):
        raise HTTPException(status_code=400, detail="AI is not set up yet")
    billing.require_feature(db, current_user.tenant_id, "ai")
    if not triage.is_running(triage.get_record(db, kind, ticket.id)):
        triage.run(db, kind, ticket.id)
    return _detail(db, current_user, kind, ticket)


@router.post("/{key}/agent")
@limiter.limit("5/minute")
def start_agent(request: Request, key: str, body: Optional[AgentStart] = None, db: Session = Depends(get_db),
                current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    if effective_user_role(current_user) not in AGENT_ROLES:
        raise HTTPException(status_code=403, detail="Your role cannot start the coding agent")
    billing.require_feature(db, current_user.tenant_id, "ai")
    if not _agent(db, current_user, kind, ticket)["agent_ready"]:
        raise HTTPException(status_code=400, detail="Connect a repository and set up AI first")
    # Lock the ticket so two clicks cannot start two runs.
    db.query(MODELS[kind]).filter_by(id=ticket.id).with_for_update().one()
    state = coding_agent.state(coding_agent.latest(db, kind, ticket.id))
    if state and state["status"] in coding_agent.ACTIVE:
        raise HTTPException(status_code=409, detail="The agent is already working on this ticket")
    record = models.AgentRun(ticket_type=kind, ticket_id=ticket.id, status="queued",
                             started_by=current_user.id, feedback=(body.feedback.strip() or None) if body else None)
    db.add(record)
    ticket.updated_at = datetime.utcnow()
    db.commit()
    coding_agent.submit(record.id)
    return _detail(db, current_user, kind, ticket)


@router.post("/{key}/agent/stop")
def stop_agent(key: str, db: Session = Depends(get_db),
               current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    if effective_user_role(current_user) not in AGENT_ROLES:
        raise HTTPException(status_code=403, detail="Your role cannot stop the coding agent")
    record = coding_agent.latest(db, kind, ticket.id)
    if record and record.status in coding_agent.ACTIVE:
        record.status, record.step, record.updated_at = "stopped", None, datetime.utcnow()
        ticket.updated_at = datetime.utcnow()
        db.commit()
    return _detail(db, current_user, kind, ticket)


def _pending(db, kind, ticket):
    record = triage.get_record(db, kind, ticket.id)
    if not record or record.status != "ready":
        raise HTTPException(status_code=409, detail="There are no suggestions waiting")
    return record


@router.post("/{key}/triage/accept")
def accept_triage(key: str, db: Session = Depends(get_db),
                  current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    record = _pending(db, kind, ticket)
    ticket.labels = list(dict.fromkeys([*(ticket.labels or []), *record.labels]))[:20]
    for item in record.links:
        other = db.get(MODELS[item["target_type"]], item["target_id"])
        if other and get_project_for_user(db, current_user, other.project_id):
            _link(db, current_user, (kind, ticket.id), (item["target_type"], other.id), item["link_type"])
    record.status = "accepted"
    db.commit()
    return _detail(db, current_user, kind, ticket)


@router.post("/{key}/triage/dismiss")
def dismiss_triage(key: str, db: Session = Depends(get_db),
                   current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    _pending(db, kind, ticket).status = "dismissed"
    db.commit()
    return _detail(db, current_user, kind, ticket)


@router.delete("/{key}/links/{link_id}")
def remove_link(key: str, link_id: int, db: Session = Depends(get_db),
                current_user: models.User = Depends(get_current_user)):
    kind, ticket = _editable(db, current_user, key)
    if not any(link["link_id"] == link_id for link in _links(db, current_user, kind, ticket)):
        raise HTTPException(status_code=404, detail="Link not found")
    db.query(models.TicketLink).filter_by(id=link_id).delete()
    db.commit()
    return _detail(db, current_user, kind, ticket)
