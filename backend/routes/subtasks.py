# routers/subtasks.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, aliased
from typing import List
import models, schemas
from app.database import get_db
from core.auth import get_current_user, require_delete_eligible
from core.subtask_rbac import can_user_manage_subtasks_on_parent
from core.tenant_scope import get_project_for_user
from core.access import check_assignee
from services.notification_helpers import notify_task_updated
router = APIRouter(prefix="/subtasks", tags=["Subtasks"])

@router.post("/", response_model=schemas.SubTaskResponse)
async def create_subtask(
    subtask: schemas.SubTaskCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    # parent must exist
    parent = (
        db.query(models.Task)
        .filter(models.Task.id == subtask.parent_task_id)
        .first()
    )
    if not parent:
        raise HTTPException(status_code=404, detail="Parent task not found")

    # ✅ SECURE: Verify project access
    if not get_project_for_user(db, current_user, parent.project_id):
        raise HTTPException(status_code=404, detail="Parent task not found")

    if not can_user_manage_subtasks_on_parent(db, current_user, parent):
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to create subtasks for this parent task",
        )

    check_assignee(db, subtask.assigned_to, parent.project)

    db_subtask = models.SubTask(
        title=subtask.title,
        description=subtask.description,
        estimated_hours=subtask.estimated_hours,
        parent_task_id=subtask.parent_task_id,
        assigned_to=subtask.assigned_to,
        completed=False,
    )
    db.add(db_subtask)

    # optional: activity log
    db.add(
        models.ActivityLog(
            task_id=subtask.parent_task_id,
            user_id=current_user.id,
            action="subtask_created",
            description=f"Created subtask: {subtask.title}",
        )
    )

    db.commit()
    # 🔔 NOTIFICATION: Subtask created
    try:
        if parent.assigned_to and parent.assigned_to != current_user.id:
            await notify_task_updated(
                db, parent, current_user,
                f"Subtask created: {subtask.title}"
            )
    except Exception as e:
        print(f"Error sending subtask notification: {e}")
    db.refresh(db_subtask)
    return db_subtask



@router.get("/task/{task_id}", response_model=List[schemas.SubTaskResponse])
def get_subtasks_for_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    # user for the *subtask* assignee
    SubtaskUser = aliased(models.User)
    # the parent task of this subtask
    ParentTask = aliased(models.Task)
    # user for the *parent task* assignee
    ParentTaskUser = aliased(models.User)

    query = (
        db.query(
            models.SubTask,
            SubtaskUser.name.label("assigned_to_name"),
            ParentTask.assigned_to.label("parent_assigned_to"),
            ParentTaskUser.name.label("parent_assigned_to_name"),
        )
        # get subtask -> user
        .outerjoin(SubtaskUser, models.SubTask.assigned_to == SubtaskUser.id)
        # 👇 THIS is the important fix:
        # subtask.parent_task_id -> task.id
        .outerjoin(ParentTask, models.SubTask.parent_task_id == ParentTask.id)
        # optional: also get the name of the parent task's assignee
        .outerjoin(ParentTaskUser, ParentTask.assigned_to == ParentTaskUser.id)
        # get all subtasks under the task_id we were called with
        .filter(models.SubTask.parent_task_id == task_id)
    )

    # ✅ SECURE: Verify task access (via project)
    parent_task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not parent_task or not get_project_for_user(db, current_user, parent_task.project_id):
        raise HTTPException(status_code=404, detail="Task not found")

    rows = query.order_by(models.SubTask.created_at.asc()).all()

    results = []
    for subtask, subtask_user_name, parent_assigned_to, parent_assigned_to_name in rows:
        d = subtask.__dict__.copy()
        d.pop("_sa_instance_state", None)

        d["assigned_to_name"] = subtask_user_name
        d["parent_assigned_to"] = parent_assigned_to
        d["parent_assigned_to_name"] = parent_assigned_to_name
        results.append(d)

    return results


@router.put("/{subtask_id}", response_model=schemas.SubTaskResponse)
def update_subtask(
    subtask_id: int,
    subtask: schemas.SubTaskUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    db_subtask = db.query(models.SubTask).filter(models.SubTask.id == subtask_id).first()
    if not db_subtask:
        raise HTTPException(status_code=404, detail="Subtask not found")

    # ✅ SECURE: Verify project access via parent task
    parent = db.query(models.Task).filter(models.Task.id == db_subtask.parent_task_id).first()
    if not parent or not get_project_for_user(db, current_user, parent.project_id):
        raise HTTPException(status_code=404, detail="Subtask not found")

    update_data = subtask.dict(exclude_unset=True)
    if not update_data:
        db.refresh(db_subtask)
        return db_subtask

    check_assignee(db, update_data.get("assigned_to"), parent.project)

    completion_only = set(update_data.keys()) <= {"completed"}
    if completion_only:
        is_subtask_assignee = db_subtask.assigned_to and current_user.id == db_subtask.assigned_to
        is_parent_assignee = parent.assigned_to and current_user.id == parent.assigned_to
        if (
            is_subtask_assignee
            or is_parent_assignee
            or can_user_manage_subtasks_on_parent(db, current_user, parent)
        ):
            for k, v in update_data.items():
                setattr(db_subtask, k, v)
            db.commit()
            db.refresh(db_subtask)
            return db_subtask
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to update this subtask",
        )

    if not can_user_manage_subtasks_on_parent(db, current_user, parent):
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to update subtasks for this parent task",
        )

    for k, v in update_data.items():
        setattr(db_subtask, k, v)

    # optional log
    db.commit()
    db.refresh(db_subtask)
    return db_subtask


@router.delete("/{subtask_id}")
def delete_subtask(
    subtask_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_delete_eligible),
):
    db_subtask = db.query(models.SubTask).filter(models.SubTask.id == subtask_id).first()
    if not db_subtask:
        raise HTTPException(status_code=404, detail="Subtask not found")

    # ✅ SECURE: Verify project access via parent task
    parent = db.query(models.Task).filter(models.Task.id == db_subtask.parent_task_id).first()
    if not parent or not get_project_for_user(db, current_user, parent.project_id):
        raise HTTPException(status_code=404, detail="Subtask not found")

    if not can_user_manage_subtasks_on_parent(db, current_user, parent):
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to delete subtasks for this parent task",
        )

    db.delete(db_subtask)
    db.commit()
    return {"message": "Subtask deleted"}


@router.get("/my", response_model=List[schemas.SubTaskResponse])
def get_my_subtasks(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Get all subtasks assigned to the current user (developer/tester).
    Useful for showing 'My Subtasks' in UI.
    """
    # join with parent task and project if you want more context
    subtasks = (
        db.query(models.SubTask)
        .filter(models.SubTask.assigned_to == current_user.id)
        .order_by(models.SubTask.created_at.desc())
        .all()
    )

    # OPTIONAL: if you want to include parent task / project name,
    # you can do it here, but for now we'll just return subtasks.
    return subtasks



