"""What the timeline and the calendar draw: projects, sprints and tickets with their dates."""
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import models
from app.database import get_db
from core.auth import get_current_user
from core.tenant_scope import filter_projects_query

router = APIRouter(prefix="/planning", tags=["Planning"])


def _day(value):
    return value.strftime("%Y-%m-%d") if value else None


def _word(value):
    return str(getattr(value, "value", value) or "").lower()


@router.get("")
def planning(project_id: Optional[int] = None, db: Session = Depends(get_db),
             current_user: models.User = Depends(get_current_user)):
    query = filter_projects_query(db, db.query(models.Project), current_user)
    projects = query.order_by(models.Project.title).all()
    # Asking for a project the person cannot see gives nothing.
    ids = [p.id for p in projects if project_id is None or p.id == project_id]
    sprints = db.query(models.Sprint).filter(models.Sprint.project_id.in_(ids)) \
        .order_by(models.Sprint.start_date).all()
    tickets = []
    for model in (models.Task, models.Comment):
        for t in db.query(model).filter(model.project_id.in_(ids)).order_by(model.id).all():
            bug = model is models.Comment
            tickets.append({"key": t.key, "title": (t.bug_title if bug else t.title) or "Untitled",
                            "type": "bug" if bug else "task", "project_id": t.project_id,
                            "sprint_id": t.sprint_id, "due_date": _day(t.due_date),
                            "status": _word(t.board_status if bug else t.status)})
    return {"projects": [{"id": p.id, "title": p.title} for p in projects],
            "sprints": [{"id": s.id, "name": s.name, "project_id": s.project_id, "status": _word(s.status),
                         "start": _day(s.start_date), "end": _day(s.end_date)} for s in sprints],
            "tickets": tickets}
