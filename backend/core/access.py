"""Load a record by id only if the current user may see the project it belongs to.

Every route that takes a record id should load it through these helpers, so that a
user of one organization can never read or change another organization's data.
A record the user may not see is reported as "not found".
"""
from fastapi import HTTPException
from sqlalchemy.orm import Session

import models
from core.tenant_scope import get_project_for_user, is_platform_super_admin


def _load(db: Session, user: models.User, model, record_id: int, label: str):
    record = db.query(model).filter(model.id == record_id).first()
    if not record or not get_project_for_user(db, user, record.project_id):
        raise HTTPException(status_code=404, detail=f"{label} not found")
    return record


def get_sprint_or_404(db: Session, user: models.User, sprint_id: int) -> models.Sprint:
    return _load(db, user, models.Sprint, sprint_id, "Sprint")


def get_story_or_404(db: Session, user: models.User, story_id: int) -> models.UserStory:
    return _load(db, user, models.UserStory, story_id, "User story")


def get_task_or_404(db: Session, user: models.User, task_id: int) -> models.Task:
    return _load(db, user, models.Task, task_id, "Task")


def get_bug_or_404(db: Session, user: models.User, bug_id: int) -> models.Comment:
    return _load(db, user, models.Comment, bug_id, "Bug")


def scope_projects_to_user(query, user: models.User):
    """Limit a query that already includes Project to the user's organization.

    Clients are outsiders to the organization, so they only see their own projects.
    """
    if is_platform_super_admin(user):
        return query
    if user.role == models.UserRole.CLIENT:
        return query.filter(models.Project.client_id == user.id)
    return query.filter(models.Project.tenant_id == user.tenant_id)


def check_same_project(db: Session, model, record_id, project_id: int, label: str) -> None:
    """Reject a link (epic, feature, sprint, story) to a record in another project."""
    if not record_id:
        return
    record = db.query(model).filter(model.id == record_id).first()
    if not record or record.project_id != project_id:
        raise HTTPException(status_code=400, detail=f"{label} must belong to the same project")


def check_assignee(db: Session, user_id, project: models.Project) -> None:
    """An assignee must be an account in the project's organization."""
    if not user_id:
        return
    assignee = db.query(models.User).filter(models.User.id == user_id).first()
    if not assignee or assignee.tenant_id != project.tenant_id:
        raise HTTPException(status_code=400, detail="Assignee must belong to your organization")
