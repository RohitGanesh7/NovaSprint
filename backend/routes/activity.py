# routers/activity.py (New file)

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Optional
import models, schemas
from app.database import get_db
from core.auth import get_current_user
from core.tenant_scope import get_project_for_user, ensure_actor_can_manage_target_user

router = APIRouter(prefix="/activity", tags=["activity"])

@router.get("/task/{task_id}", response_model=List[schemas.ActivityLogResponse])
def get_task_activity(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get activity log for a specific task"""
    # ✅ SECURE: Verify project access via task
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task or not get_project_for_user(db, current_user, task.project_id):
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Task activity not found")

    activities = db.query(models.ActivityLog).filter(
        models.ActivityLog.task_id == task_id
    ).order_by(models.ActivityLog.created_at.desc()).all()
    
    result = []
    for activity in activities:
        user = db.query(models.User).filter(models.User.id == activity.user_id).first()
        result.append({
            **activity.__dict__,
            "user_name": user.name if user else "Unknown"
        })
    
    return result

@router.get("/user/{user_id}", response_model=List[schemas.ActivityLogResponse])
def get_user_activity(
    user_id: int,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get activity log for a specific user"""
    # ✅ SECURE: Verify target user is in same tenant
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="User not found")
    
    ensure_actor_can_manage_target_user(current_user, target_user)

    activities = db.query(models.ActivityLog).filter(
        models.ActivityLog.user_id == user_id
    ).order_by(
        models.ActivityLog.created_at.desc()
    ).limit(limit).all()
    
    result = []
    for activity in activities:
        user = db.query(models.User).filter(models.User.id == activity.user_id).first()
        result.append({
            **activity.__dict__,
            "user_name": user.name if user else "Unknown"
        })
    
    return result