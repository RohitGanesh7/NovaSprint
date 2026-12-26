"""Project ↔ team assignment and sync into project_members."""

from typing import Iterable, List, Optional, Set

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

import models
from core.auth import is_platform_super_admin
from core.project_members import validate_and_sync_project_members


def _validate_teams_for_project(
    db: Session, project: models.Project, team_ids: Iterable[int]
) -> List[models.Team]:
    ids = list(dict.fromkeys(int(t) for t in team_ids if t is not None))
    if not ids:
        return []
    q = db.query(models.Team).filter(models.Team.id.in_(ids))
    if project.tenant_id is not None:
        q = q.filter(models.Team.tenant_id == project.tenant_id)
    teams = q.all()
    if len(teams) != len(ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more selected teams were not found in this organization.",
        )
    return teams


def user_ids_from_team_ids(db: Session, team_ids: Iterable[int]) -> Set[int]:
    ids = list(dict.fromkeys(int(t) for t in team_ids if t is not None))
    if not ids:
        return set()
    rows = (
        db.query(models.TeamMember.user_id)
        .filter(models.TeamMember.team_id.in_(ids))
        .all()
    )
    return {int(r[0]) for r in rows}


def sync_project_team_links(db: Session, project: models.Project, team_ids: List[int]) -> None:
    """Replace project_teams rows for this project."""
    db.query(models.ProjectTeam).filter(
        models.ProjectTeam.project_id == project.id
    ).delete(synchronize_session=False)
    for tid in dict.fromkeys(int(t) for t in team_ids if t is not None):
        db.add(models.ProjectTeam(project_id=project.id, team_id=tid))
    db.flush()


def sync_project_teams_and_members(
    db: Session,
    project: models.Project,
    team_ids: Optional[List[int]] = None,
    member_user_ids: Optional[List[int]] = None,
) -> None:
    """
    Assign teams to a project and expand membership into project_members.

    - team_ids not None: rewrite project_teams, merge expanded users with member_user_ids
    - team_ids None and member_user_ids not None: legacy user-only sync
    """
    if team_ids is not None:
        _validate_teams_for_project(db, project, team_ids)
        sync_project_team_links(db, project, team_ids)
        expanded = user_ids_from_team_ids(db, team_ids)
        extra = set(int(u) for u in (member_user_ids or []) if u is not None)
        validate_and_sync_project_members(db, project, list(expanded | extra))
    elif member_user_ids is not None:
        validate_and_sync_project_members(db, project, member_user_ids)


def get_project_team_ids(db: Session, project_id: int) -> List[int]:
    return [
        int(r[0])
        for r in db.query(models.ProjectTeam.team_id)
        .filter(models.ProjectTeam.project_id == project_id)
        .order_by(models.ProjectTeam.team_id)
        .all()
    ]


def validate_team_members(
    db: Session, team: models.Team, member_user_ids: List[int]
) -> None:
    ids = list(dict.fromkeys(int(u) for u in member_user_ids if u is not None))
    if not ids:
        return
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
                detail="Platform accounts cannot be added to teams.",
            )
        if team.tenant_id is not None and getattr(u, "tenant_id", None) != team.tenant_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="All team members must belong to the same organization as the team.",
            )


def sync_team_members(db: Session, team: models.Team, member_user_ids: List[int]) -> None:
    validate_team_members(db, team, member_user_ids)
    ids = list(dict.fromkeys(int(u) for u in member_user_ids if u is not None))
    old_ids = [
        int(r[0])
        for r in db.query(models.TeamMember.user_id)
        .filter(models.TeamMember.team_id == team.id)
        .all()
    ]

    team_name = team.name

    # One team per user: drop other memberships before assigning here.
    for uid in ids:
        db.query(models.TeamMember).filter(models.TeamMember.user_id == uid).delete(
            synchronize_session=False
        )

    db.query(models.TeamMember).filter(models.TeamMember.team_id == team.id).delete(
        synchronize_session=False
    )
    for uid in ids:
        db.add(models.TeamMember(team_id=team.id, user_id=uid))
        user = db.query(models.User).filter(models.User.id == uid).first()
        if user:
            user.team_name = team_name

    removed = set(old_ids) - set(ids)
    for uid in removed:
        user = db.query(models.User).filter(models.User.id == uid).first()
        if user and (user.team_name or "").strip() == team_name:
            user.team_name = None

    db.flush()
