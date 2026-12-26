"""
Auto-update project lifecycle status from dates (UTC calendar day).
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Iterable, Optional

from sqlalchemy.orm import Session

import models

_STATUSES_EXPIRE_TO_COMPLETED = frozenset({"active", "in_progress"})
_PRESERVED = frozenset({"on_hold", "cancelled", "completed"})


def apply_auto_project_status(project: models.Project) -> bool:
    """
    If today (UTC) is after the project's end_date and status is still active-like,
    set status to 'completed'. Does not override on_hold, cancelled, or completed.

    Returns True if `project.status` was modified (session dirty; caller may commit).
    """
    if not project or not project.end_date:
        return False

    raw = (project.status or "active").strip().lower()
    if raw in _PRESERVED:
        return False
    if raw not in _STATUSES_EXPIRE_TO_COMPLETED:
        return False

    end_val = project.end_date
    if isinstance(end_val, datetime):
        end_d = end_val.date()
    elif isinstance(end_val, date):
        end_d = end_val
    else:
        return False

    today = datetime.utcnow().date()
    if today > end_d:
        project.status = "completed"
        return True
    return False


def refresh_projects_auto_status(
    db: Session, projects: Optional[Iterable[models.Project]]
) -> None:
    """Apply end-date rules and commit once if any project changed."""
    if not projects:
        return
    rows = list(projects)
    changed = False
    for p in rows:
        if apply_auto_project_status(p):
            changed = True
    if changed:
        db.commit()
        for p in rows:
            db.refresh(p)
