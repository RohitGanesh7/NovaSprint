"""
Sub-task create/update RBAC from the parent task's "lane":
reference user = assignee if set, else task creator.

Coordinators (Project Manager, Scrum Master, Company Admin) may always manage
subtasks. Additionally, the role of the reference user forms a lane — e.g. if the
parent is owned by a developer, developers may also manage subtasks; if by a
tester, testers may also manage; same pattern for product owner, etc.
"""

from typing import Optional, Set

from sqlalchemy.orm import Session

import models
from core.tenant_scope import is_platform_super_admin

_COORDINATORS: Set[models.UserRole] = {
    models.UserRole.PROJECT_MANAGER,
    models.UserRole.SCRUM_MASTER,
    models.UserRole.COMPANY_ADMIN,
}


def _lane_reference_user_id(parent: models.Task) -> Optional[int]:
    if getattr(parent, "assigned_to", None):
        return parent.assigned_to
    if getattr(parent, "created_by", None):
        return parent.created_by
    return None


def resolve_lane_role(db: Session, parent: models.Task) -> Optional[models.UserRole]:
    uid = _lane_reference_user_id(parent)
    if not uid:
        return None
    u = db.query(models.User).filter(models.User.id == uid).first()
    return u.role if u else None


def allowed_roles_for_parent_lane(lane_role: Optional[models.UserRole]) -> Set[models.UserRole]:
    allowed: Set[models.UserRole] = set(_COORDINATORS)
    if lane_role is None:
        return allowed
    if lane_role == models.UserRole.DEVELOPER:
        allowed.add(models.UserRole.DEVELOPER)
    elif lane_role == models.UserRole.TESTER:
        allowed.add(models.UserRole.TESTER)
    elif lane_role == models.UserRole.PRODUCT_OWNER:
        allowed.add(models.UserRole.PRODUCT_OWNER)
    elif lane_role == models.UserRole.SCRUM_MASTER:
        allowed.add(models.UserRole.SCRUM_MASTER)
    elif lane_role == models.UserRole.PROJECT_MANAGER:
        allowed.add(models.UserRole.PROJECT_MANAGER)
    elif lane_role == models.UserRole.COMPANY_ADMIN:
        pass
    elif lane_role == models.UserRole.CLIENT:
        pass
    elif lane_role == models.UserRole.SUPER_ADMIN:
        pass
    return allowed


def can_user_manage_subtasks_on_parent(
    db: Session,
    current_user: models.User,
    parent: models.Task,
) -> bool:
    if is_platform_super_admin(current_user):
        return True
    lane = resolve_lane_role(db, parent)
    allowed = allowed_roles_for_parent_lane(lane)
    return current_user.role in allowed
