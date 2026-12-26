"""Sync user.team_name with teams / team_members tables."""

from typing import Optional

from sqlalchemy.orm import Session

import models


def sync_user_team_name_membership(
    db: Session, user: models.User, team_name: Optional[str]
) -> None:
    """Align team_members with the user's team_name string."""
    db.query(models.TeamMember).filter(models.TeamMember.user_id == user.id).delete(
        synchronize_session=False
    )

    if not team_name or not str(team_name).strip():
        db.flush()
        return

    name = str(team_name).strip()
    tenant_id = getattr(user, "tenant_id", None)
    if tenant_id is None:
        db.flush()
        return

    team = (
        db.query(models.Team)
        .filter(models.Team.tenant_id == tenant_id, models.Team.name == name)
        .first()
    )
    if not team:
        team = models.Team(name=name, tenant_id=tenant_id)
        db.add(team)
        db.flush()

    existing = (
        db.query(models.TeamMember)
        .filter(models.TeamMember.team_id == team.id, models.TeamMember.user_id == user.id)
        .first()
    )
    if not existing:
        db.add(models.TeamMember(team_id=team.id, user_id=user.id))
    db.flush()
