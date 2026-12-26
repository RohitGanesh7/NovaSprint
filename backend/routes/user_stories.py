# routes_user_stories.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime
import models, schemas
from app.database import get_db
from core.auth import get_current_user, effective_user_role, USER_STORY_GOVERNANCE_ROLES
from core.tenant_scope import reject_platform_super_admin, filter_user_stories_query, get_project_for_user

# 🔔 Notification imports
from core.access import check_same_project
from services.notification_helpers import (
    notify_user_story_created,
    notify_user_story_approved,
    notify_user_story_rejected,
    get_product_owner,
    get_scrum_master
)

router = APIRouter(prefix="/user-stories", tags=["User Stories"])

def require_po(current_user: models.User = Depends(get_current_user)):
    reject_platform_super_admin(current_user)
    if effective_user_role(current_user) not in USER_STORY_GOVERNANCE_ROLES:
        raise HTTPException(
            status_code=403,
            detail="Only Product Owner, Project Manager, Scrum Master, or Company Admin allowed",
        )
    return current_user

@router.post("/", response_model=schemas.UserStoryResponse)
async def create_story(
    story: schemas.UserStoryCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    project = get_project_for_user(db, user, story.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    check_same_project(db, models.Epic, story.epic_id, story.project_id, "Epic")
    data = story.dict()
    data["story_points"] = data.pop("effort_points", None)
    db_story = models.UserStory(
        **data,
        created_by=user.id,
        approval_status="pending"
    )
    db.add(db_story)
    db.commit()
    # 🔔 NOTIFICATION: New user story created - notify Product Owner for approval
    product_owners = [uid for uid in get_product_owner(db, story.project_id) if uid != user.id]
    if product_owners:
        await notify_user_story_created(db, db_story, user, product_owners)
    db.refresh(db_story)
    
    
    
    return db_story

@router.get("/", response_model=list[schemas.UserStoryResponse])
def list_stories(
    project_id: int | None = None,
    epic_id: int | None = None,
    status: str | None = None,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    q = db.query(models.UserStory)
    if project_id: q = q.filter(models.UserStory.project_id == project_id)
    if epic_id: q = q.filter(models.UserStory.epic_id == epic_id)
    if status: q = q.filter(models.UserStory.approval_status == status)
    q = filter_user_stories_query(db, q, user)
    return q.order_by(models.UserStory.created_at.desc()).all()

@router.put("/{story_id}", response_model=schemas.UserStoryResponse)
def update_story(
    story_id: int,
    data: schemas.UserStoryUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    s = db.query(models.UserStory).filter(models.UserStory.id == story_id).first()
    if not s: raise HTTPException(status_code=404, detail="User story not found")
    if not get_project_for_user(db, user, s.project_id):
        raise HTTPException(status_code=404, detail="User story not found")
    if effective_user_role(user) == models.UserRole.CLIENT:
        raise HTTPException(status_code=403, detail="Your role cannot edit user stories")
    changes = data.dict(exclude_unset=True)
    # Approval has its own endpoints, limited to the roles that may approve.
    changes.pop("approval_status", None)
    changes.pop("rejection_reason", None)
    if "effort_points" in changes:
        changes["story_points"] = changes.pop("effort_points")
    check_same_project(db, models.Epic, changes.get("epic_id"), s.project_id, "Epic")
    if s.approval_status == models.BacklogStatus.APPROVED \
            and effective_user_role(user) not in USER_STORY_GOVERNANCE_ROLES:
        raise HTTPException(status_code=403, detail="Your role cannot edit approved stories")
    for k, v in changes.items():
        setattr(s, k, v)
    db.commit(); db.refresh(s); return s

@router.post("/{story_id}/approve", response_model=schemas.UserStoryResponse)
async def approve_story(
    story_id: int,
    db: Session = Depends(get_db),
    po: models.User = Depends(require_po)
):
    s = db.query(models.UserStory).filter(models.UserStory.id == story_id).first()
    if not s: raise HTTPException(status_code=404, detail="User story not found")
    if not get_project_for_user(db, po, s.project_id):
        raise HTTPException(status_code=404, detail="User story not found")
    s.approval_status = "approved"
    s.approved_by = po.id
    s.approval_date = datetime.utcnow()
    s.rejection_reason = None
    db.commit(); 
     # 🔔 NOTIFICATION: User story approved
    notify_users = list({s.created_by, *get_scrum_master(db, s.project_id)})
    await notify_user_story_approved(db, s, po, notify_users)
    
    db.refresh(s)
    
   
    return s

@router.post("/{story_id}/reject", response_model=schemas.UserStoryResponse)
async def reject_story(
    story_id: int,
    reason: dict,
    db: Session = Depends(get_db),
    po: models.User = Depends(require_po)
):
    s = db.query(models.UserStory).filter(models.UserStory.id == story_id).first()
    if not s: raise HTTPException(status_code=404, detail="User story not found")
    if not get_project_for_user(db, po, s.project_id):
        raise HTTPException(status_code=404, detail="User story not found")
    s.approval_status = "rejected"
    s.approved_by = po.id
    s.approval_date = datetime.utcnow()
    s.rejection_reason = reason.get("reason")
    db.commit(); 
    # 🔔 NOTIFICATION: User story rejected
    notify_users = list({s.created_by, *get_scrum_master(db, s.project_id)})
    await notify_user_story_rejected(db, s, po, notify_users, reason.get("reason", ""))
    
    db.refresh(s)
    
    
    return s