"""Sync project_members rows and validate tenant alignment."""

from sqlalchemy.orm import Session
from fastapi import HTTPException, status

import models
from core.tenant_scope import is_platform_super_admin


def validate_and_sync_project_members(
    db: Session,
    project: models.Project,
    member_user_ids: list,
) -> None:
    """Replace membership with owner + optional client + provided ids (deduped)."""
    owner_id = project.owner_id
    client_id = project.client_id
    ids: set[int] = set()
    if owner_id:
        ids.add(int(owner_id))
    if client_id:
        ids.add(int(client_id))
    for uid in member_user_ids or []:
        if uid is not None:
            ids.add(int(uid))
    if not ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project must have at least an owner.",
        )

    tenant_id = project.tenant_id
    users = db.query(models.User).filter(models.User.id.in_(ids)).all()
    if len(users) != len(ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more selected users were not found.",
        )

    for u in users:
        if getattr(u, "is_super_admin", False) or is_platform_super_admin(u):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Platform accounts cannot be added as project members.",
            )
        if tenant_id is not None and getattr(u, "tenant_id", None) != tenant_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="All project members must belong to the same organization as the project.",
            )

    db.query(models.ProjectMember).filter(
        models.ProjectMember.project_id == project.id
    ).delete(synchronize_session=False)
    for uid in ids:
        db.add(models.ProjectMember(project_id=project.id, user_id=uid))
    db.flush()
