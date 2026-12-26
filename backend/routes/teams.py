from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

import models
import schemas
from app.database import get_db
from core.auth import get_all_user, get_admin_and_scrum_master_user
from core.project_teams import sync_team_members
from security.rate_limiter import limiter
from fastapi import Request

router = APIRouter(prefix="/teams", tags=["Teams"])


def _team_response(db: Session, team: models.Team) -> schemas.TeamResponse:
    mids = [
        int(r[0])
        for r in db.query(models.TeamMember.user_id)
        .filter(models.TeamMember.team_id == team.id)
        .order_by(models.TeamMember.user_id)
        .all()
    ]
    tr = schemas.TeamResponse.model_validate(team)
    return tr.model_copy(update={"member_user_ids": mids, "member_count": len(mids)})


def _tenant_teams_query(db: Session, current_user: models.User):
    q = db.query(models.Team)
    if not current_user.is_super_admin:
        q = q.filter(models.Team.tenant_id == current_user.tenant_id)
    return q


@router.get("/", response_model=List[schemas.TeamResponse])
def list_teams(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_all_user),
):
    teams = _tenant_teams_query(db, current_user).order_by(models.Team.name).all()
    return [_team_response(db, t) for t in teams]


@router.get("/{team_id}", response_model=schemas.TeamResponse)
def get_team(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_all_user),
):
    team = _tenant_teams_query(db, current_user).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found")
    return _team_response(db, team)


@router.post("/", response_model=schemas.TeamResponse)
@limiter.limit("30/minute")
async def create_team(
    request: Request,
    body: schemas.TeamCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user),
):
    tid = getattr(current_user, "tenant_id", None)
    if tid is None and not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Organization context required to create teams.",
        )

    existing = (
        db.query(models.Team)
        .filter(models.Team.tenant_id == tid, models.Team.name == body.name.strip())
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A team with this name already exists.",
        )

    team = models.Team(
        name=body.name.strip(),
        description=body.description,
        tenant_id=tid,
    )
    db.add(team)
    db.flush()

    if body.member_user_ids:
        sync_team_members(db, team, body.member_user_ids)

    db.commit()
    db.refresh(team)

    return _team_response(db, team)


@router.put("/{team_id}", response_model=schemas.TeamResponse)
def update_team(
    team_id: int,
    body: schemas.TeamUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user),
):
    team = _tenant_teams_query(db, current_user).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found")

    data = body.model_dump(exclude_unset=True) if hasattr(body, "model_dump") else body.dict(exclude_unset=True)
    member_ids = data.pop("member_user_ids", None)

    if "name" in data and data["name"]:
        data["name"] = data["name"].strip()
        clash = (
            db.query(models.Team)
            .filter(
                models.Team.tenant_id == team.tenant_id,
                models.Team.name == data["name"],
                models.Team.id != team.id,
            )
            .first()
        )
        if clash:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A team with this name already exists.",
            )

    for key, value in data.items():
        setattr(team, key, value)

    if member_ids is not None:
        sync_team_members(db, team, member_ids)

    db.commit()
    db.refresh(team)
    return _team_response(db, team)


@router.delete("/{team_id}")
def delete_team(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_admin_and_scrum_master_user),
):
    team = _tenant_teams_query(db, current_user).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found")
    db.delete(team)
    db.commit()
    return {"message": "Team deleted successfully"}
