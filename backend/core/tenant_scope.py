"""
Tenant isolation helpers: platform super admins see all rows; everyone else is scoped by tenant_id.
Non-admin tenant users are further scoped by project_members (except CLIENT, who uses Project.client_id).
"""
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

import models


def is_platform_super_admin(user: models.User) -> bool:
    if getattr(user, "is_super_admin", False):
        return True
    return getattr(user, "role", None) == models.UserRole.SUPER_ADMIN


def reject_platform_super_admin(current_user: models.User):
    """Block platform admins from tenant-scoped mutation endpoints."""
    if is_platform_super_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This action is only available inside a tenant workspace.",
        )


def _apply_membership_filter(db: Session, query, current_user: models.User):
    """Restrict to projects where the user is in project_members (caller scoped tenant already)."""
    subq = db.query(models.ProjectMember.project_id).filter(
        models.ProjectMember.user_id == current_user.id
    )
    return query.filter(models.Project.id.in_(subq))


def filter_projects_query(db: Session, query, current_user: models.User):
    if is_platform_super_admin(current_user):
        return query
    if current_user.role == models.UserRole.CLIENT:
        return query.filter(models.Project.client_id == current_user.id)
    tid = getattr(current_user, "tenant_id", None)
    if tid is None:
        query = query.filter(models.Project.tenant_id.is_(None))
    else:
        query = query.filter(models.Project.tenant_id == tid)
    if current_user.role == models.UserRole.COMPANY_ADMIN:
        return query
    return _apply_membership_filter(db, query, current_user)


def get_project_for_user(
    db: Session,
    current_user: models.User,
    project_id: int,
) -> Optional[models.Project]:
    q = db.query(models.Project).filter(models.Project.id == project_id)
    q = filter_projects_query(db, q, current_user)
    return q.first()


def filter_epics_query(db: Session, query, current_user: models.User):
    q = query.join(models.Project, models.Epic.project_id == models.Project.id)
    if is_platform_super_admin(current_user):
        return q
    if current_user.role == models.UserRole.CLIENT:
        return q.filter(models.Project.client_id == current_user.id)
    tid = getattr(current_user, "tenant_id", None)
    if tid is None:
        q = q.filter(models.Project.tenant_id.is_(None))
    else:
        q = q.filter(models.Project.tenant_id == tid)
    if current_user.role == models.UserRole.COMPANY_ADMIN:
        return q
    return _apply_membership_filter(db, q, current_user)


def filter_features_query(db: Session, query, current_user: models.User):
    q = query.join(models.Project, models.Feature.project_id == models.Project.id)
    if is_platform_super_admin(current_user):
        return q
    if current_user.role == models.UserRole.CLIENT:
        return q.filter(models.Project.client_id == current_user.id)
    tid = getattr(current_user, "tenant_id", None)
    if tid is None:
        q = q.filter(models.Project.tenant_id.is_(None))
    else:
        q = q.filter(models.Project.tenant_id == tid)
    if current_user.role == models.UserRole.COMPANY_ADMIN:
        return q
    return _apply_membership_filter(db, q, current_user)


def filter_user_stories_query(db: Session, query, current_user: models.User):
    q = query.join(models.Project, models.UserStory.project_id == models.Project.id)
    if is_platform_super_admin(current_user):
        return q
    if current_user.role == models.UserRole.CLIENT:
        return q.filter(models.Project.client_id == current_user.id)
    tid = getattr(current_user, "tenant_id", None)
    if tid is None:
        q = q.filter(models.Project.tenant_id.is_(None))
    else:
        q = q.filter(models.Project.tenant_id == tid)
    if current_user.role == models.UserRole.COMPANY_ADMIN:
        return q
    return _apply_membership_filter(db, q, current_user)


def ensure_actor_can_manage_target_user(current_actor: models.User, target: models.User):
    """Tenant roles must only manage users in the same tenant."""
    if is_platform_super_admin(current_actor):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Manage tenant users from each organization's workspace.",
        )
    tid = getattr(current_actor, "tenant_id", None)
    if tid is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not assigned to an organization.",
        )
    if getattr(target, "is_super_admin", False) or getattr(target, "role", None) == models.UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
    if getattr(target, "tenant_id", None) != tid:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
