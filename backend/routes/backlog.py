# from fastapi import APIRouter, Depends, HTTPException, status, Request
# from sqlalchemy.orm import Session, joinedload
# from typing import List
# from datetime import datetime
# import models
# import schemas
# from app.database import get_db
# from core.auth import get_all_user, get_current_user
# from security.rate_limiter import limiter  # ✅ Already imported, good
# # 🔔 Notification imports
# from services.notification_helpers import (
#     notify_user_story_created,
#     notify_user_story_approved,
#     notify_user_story_rejected,
#     get_product_owner as get_po_id,  # Rename to avoid conflict
#     get_scrum_master as get_sm_id    # Rename to avoid conflict
# )

# router = APIRouter(prefix="/product-backlog", tags=["Product Backlog"])

# # Helper: Check if user is Product Owner (different from notification helper)
# def require_product_owner(current_user: models.User = Depends(get_current_user)):
#     """Check if current user is Product Owner or Admin"""
#     if current_user.role not in [models.UserRole.PRODUCT_OWNER, models.UserRole.COMPANY_ADMIN, models.UserRole.SCRUM_MASTER]:
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail="Only Product Owner or Admin can perform this action"
#         )
#     return current_user

# # Helper: Check if user can create backlog items
# def can_create_backlog(current_user: models.User = Depends(get_current_user)):
#     """Check if user can create backlog items"""
#     if current_user.role not in [
#         models.UserRole.PRODUCT_OWNER,
#         models.UserRole.SCRUM_MASTER,
#         models.UserRole.COMPANY_ADMIN
#     ]:
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail="Only Product Owner, Scrum Master, or Admin can create backlog items"
#         )
#     return current_user


# # Helper function to enrich backlog items with names
# def enrich_backlog_with_names(backlog_items, db: Session):
#     """Add project, epic, and feature names to backlog items"""
#     enriched_items = []
    
#     for item in backlog_items:
#         # Convert to dict if it's a model instance
#         if hasattr(item, '__dict__'):
#             item_dict = {
#                 "id": item.id,
#                 "project_id": item.project_id,
#                 "epic_id": item.epic_id,
#                 "feature_id": item.feature_id,
#                 "title": item.title,
#                 "description": item.description,
#                 "acceptance_criteria": item.acceptance_criteria,
#                 "priority": item.priority,
#                 "story_points": item.story_points,
#                 "approval_status": item.approval_status,
#                 "approved_by": item.approved_by,
#                 "approval_date": item.approval_date,
#                 "rejection_reason": item.rejection_reason,
#                 "created_by": item.created_by,
#                 "created_at": item.created_at,
#                 "updated_at": item.updated_at,
#             }
#         else:
#             item_dict = item
        
#         # Get project name
#         if item.project_id:
#             project = db.query(models.Project).filter(models.Project.id == item.project_id).first()
#             item_dict["project_name"] = project.title if project else None
#         else:
#             item_dict["project_name"] = None
        
#         # Get epic name
#         if item.epic_id:
#             epic = db.query(models.Epic).filter(models.Epic.id == item.epic_id).first()
#             item_dict["epic_name"] = epic.name if epic else None
#         else:
#             item_dict["epic_name"] = None
        
#         # Get feature name
#         if item.feature_id:
#             feature = db.query(models.Feature).filter(models.Feature.id == item.feature_id).first()
#             item_dict["feature_name"] = feature.title if feature else None
#         else:
#             item_dict["feature_name"] = None
        
#         # Get creator name
#         if item.created_by:
#             creator = db.query(models.User).filter(models.User.id == item.created_by).first()
#             item_dict["created_by_name"] = creator.name if creator else None
#         else:
#             item_dict["created_by_name"] = None
        
#         # Get approver name
#         if item.approved_by:
#             approver = db.query(models.User).filter(models.User.id == item.approved_by).first()
#             item_dict["approved_by_name"] = approver.name if approver else None
#         else:
#             item_dict["approved_by_name"] = None
        
#         enriched_items.append(item_dict)
    
#     return enriched_items


# # 1️⃣ CREATE Product Backlog Item (User Story)
# @router.post("/", status_code=status.HTTP_201_CREATED)
# @limiter.limit("20/minute")  # ✅ Add rate limiting
# async def create_backlog_item(
#     request: Request,  # ✅ Add this
#     backlog: schemas.ProductBacklogCreate,
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(can_create_backlog)
# ):
#     """Create a new product backlog item (user story)"""
    
#     # Verify project exists
#     project = db.query(models.Project).filter(models.Project.id == backlog.project_id).first()
#     if not project:
#         raise HTTPException(status_code=404, detail="Project not found")

#     # Create user story with pending status
#     data = backlog.dict(exclude={"approval_status"})
#     new_backlog = models.UserStory(
#         **data,
#         created_by=current_user.id,
#         approval_status="pending"
#     )

#     db.add(new_backlog)
#     db.commit()
#     db.refresh(new_backlog)
    
#     # 🔔 NOTIFICATION: New user story created - notify all Product Owners for approval
#     try:
#         product_owner_ids = get_po_id(db, new_backlog.project_id)  # now sync, list[int]

#         for po_id in product_owner_ids:
#             if po_id and po_id != current_user.id:
#                 await notify_user_story_created(
#                     db,
#                     new_backlog,
#                     current_user,
#                     [po_id]  # 👈 MUST be a list, not a single integer
#                 )
#     except Exception as e:
#         print(f"Error sending user story creation notification: {e}")

#     # Enrich with names before returning
#     # enriched = enrich_backlog_with_names([new_backlog], db)[0]

#     return {
#         "message": "Product backlog item created successfully. Awaiting Product Owner approval.",
#         "backlog": new_backlog
#     }


# # 2️⃣ GET ALL Product Backlog Items (with filters + pagination)
# @router.get("/")
# def get_backlog_items(
#     project_id: int = None,
#     epic_id: int = None,
#     feature_id: int = None,
#     approval_status: str = None,
#     skip: int = 0,
#     limit: int = 10,
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(get_all_user)
# ):
#     """Get product backlog items with optional filters + pagination"""
    
#     query = db.query(models.UserStory)
    
#     if project_id:
#         query = query.filter(models.UserStory.project_id == project_id)
    
#     if epic_id:
#         query = query.filter(models.UserStory.epic_id == epic_id)
    
#     if feature_id:
#         query = query.filter(models.UserStory.feature_id == feature_id)
    
#     if approval_status:
#         query = query.filter(models.UserStory.approval_status == approval_status.lower())
    
#     # total BEFORE pagination
#     total = query.count()
    
#     backlogs = (
#         query
#         .order_by(models.UserStory.created_at.desc())
#         .offset(skip)
#         .limit(limit)
#         .all()
#     )
    
#     # Enrich with names
#     enriched_backlogs = enrich_backlog_with_names(backlogs, db)
    
#     return {
#         "count": total,              # total matching items
#         "backlogs": enriched_backlogs  # only this page with names
#     }


# # 3️⃣ GET Pending Backlog Items (for Product Owner approval)
# @router.get("/pending")
# def get_pending_backlogs(
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(require_product_owner)
# ):
#     """Get all pending backlog items awaiting Product Owner approval"""
    
#     pending_backlogs = db.query(models.UserStory).filter(
#         models.UserStory.approval_status == "pending"
#     ).order_by(models.UserStory.created_at.desc()).all()
    
#     # Enrich with names
#     enriched_backlogs = enrich_backlog_with_names(pending_backlogs, db)
    
#     return {
#         "count": len(enriched_backlogs),
#         "pending_backlogs": enriched_backlogs
#     }


# # 4️⃣ APPROVE Product Backlog Item (Product Owner only)
# @router.post("/{backlog_id}/approve")
# async def approve_backlog(
#     backlog_id: int,
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(require_product_owner)
# ):
#     """Approve a product backlog item (Product Owner only)"""
    
#     backlog = db.query(models.UserStory).filter(
#         models.UserStory.id == backlog_id
#     ).first()
    
#     if not backlog:
#         raise HTTPException(status_code=404, detail="Backlog item not found")
    
#     if backlog.approval_status == "approved":
#         raise HTTPException(status_code=400, detail="Backlog item is already approved")
    
#     # Update approval status
#     backlog.approval_status = "approved"
#     backlog.approved_by = current_user.id
#     backlog.approval_date = datetime.utcnow()
#     backlog.rejection_reason = None
    
#     db.commit()
#     db.refresh(backlog)
    
#     # 🔔 NOTIFICATION: User story approved
#     try:
#         scrum_master_ids = get_sm_id(db, backlog.project_id)  # now sync, list[int]

#         # Start with the creator of the backlog item
#         notify_users: List[int] = [backlog.created_by]

#         # Add all Scrum Masters
#         if scrum_master_ids:
#             notify_users.extend(scrum_master_ids)

#         # Remove None values, duplicates, and current user
#         notify_users = list({
#             u for u in notify_users
#             if u and u != current_user.id
#         })

#         if notify_users:
#             await notify_user_story_approved(db, backlog, current_user, notify_users)
#     except Exception as e:
#         print(f"Error sending user story approval notification: {e}")

#     # Enrich with names
#     enriched = enrich_backlog_with_names([backlog], db)[0]
    
#     return {
#         "message": "Product backlog item approved successfully",
#         "backlog": enriched
#     }


# # 5️⃣ REJECT Product Backlog Item (Product Owner only)
# @router.post("/{backlog_id}/reject")
# async def reject_backlog(
#     backlog_id: int,
#     rejection_data: schemas.BacklogRejection,
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(require_product_owner)
# ):
#     """Reject a product backlog item with reason (Product Owner only)"""
    
#     backlog = db.query(models.UserStory).filter(
#         models.UserStory.id == backlog_id
#     ).first()
    
#     if not backlog:
#         raise HTTPException(status_code=404, detail="Backlog item not found")
    
#     if backlog.approval_status == "rejected":
#         raise HTTPException(status_code=400, detail="Backlog item is already rejected")
    
#     # Update rejection status
#     backlog.approval_status = "rejected"
#     backlog.approved_by = current_user.id
#     backlog.approval_date = datetime.utcnow()
#     backlog.rejection_reason = rejection_data.reason
    
#     db.commit()
#     db.refresh(backlog)
    
#     # 🔔 NOTIFICATION: User story rejected
#     try:
#         scrum_master_ids = get_sm_id(db, backlog.project_id)  # now sync, list[int]

#         notify_users: List[int] = [backlog.created_by]

#         if scrum_master_ids:
#             notify_users.extend(scrum_master_ids)

#         # Remove None values, duplicates, and current user
#         notify_users = list({
#             u for u in notify_users
#             if u and u != current_user.id
#         })

#         if notify_users:
#             await notify_user_story_rejected(
#                 db, backlog, current_user, notify_users, rejection_data.reason
#             )
#     except Exception as e:
#         print(f"Error sending user story rejection notification: {e}")

#     # Enrich with names
#     enriched = enrich_backlog_with_names([backlog], db)[0]

#     return {
#         "message": "Product backlog item rejected",
#         "backlog": enriched
#     }


# # 6️⃣ UPDATE Product Backlog Item
# @router.put("/{backlog_id}")
# def update_backlog(
#     backlog_id: int,
#     backlog_update: schemas.ProductBacklogUpdate,
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(can_create_backlog)
# ):
#     """Update a product backlog item"""
    
#     backlog = db.query(models.UserStory).filter(
#         models.UserStory.id == backlog_id
#     ).first()
    
#     if not backlog:
#         raise HTTPException(status_code=404, detail="Backlog item not found")
    
#     # If already approved, only Product Owner can update
#     if backlog.approval_status == "approved":
#         if current_user.role not in [models.UserRole.PRODUCT_OWNER, models.UserRole.COMPANY_ADMIN]:
#             raise HTTPException(
#                 status_code=403,
#                 detail="Only Product Owner can update approved backlog items"
#             )
    
#     # Update fields
#     for key, value in backlog_update.dict(exclude_unset=True).items():
#         setattr(backlog, key, value)
    
#     # Reset approval if content changed (unless updated by Product Owner)
#     if current_user.role not in [models.UserRole.PRODUCT_OWNER, models.UserRole.COMPANY_ADMIN]:
#         if backlog.approval_status == "approved":
#             backlog.approval_status = "pending"
#             backlog.approved_by = None
#             backlog.approval_date = None
    
#     db.commit()
#     db.refresh(backlog)
    
#     # Enrich with names
#     enriched = enrich_backlog_with_names([backlog], db)[0]
    
#     return {
#         "message": "Product backlog item updated successfully",
#         "backlog": enriched
#     }


# # 7️⃣ DELETE Product Backlog Item
# @router.delete("/{backlog_id}")
# def delete_backlog(
#     backlog_id: int,
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(require_product_owner)
# ):
#     """Delete a product backlog item (Product Owner or Admin only)"""
    
#     backlog = db.query(models.UserStory).filter(
#         models.UserStory.id == backlog_id
#     ).first()
    
#     if not backlog:
#         raise HTTPException(status_code=404, detail="Backlog item not found")
    
#     db.delete(backlog)
#     db.commit()
    
#     return {"message": "Product backlog item deleted successfully"}


# # 8️⃣ GET Approved Backlog Items (for sprint planning)
# @router.get("/approved")
# def get_approved_backlogs(
#     project_id: int = None,
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(get_current_user)
# ):
#     """Get all approved backlog items ready for sprint planning"""
    
#     query = db.query(models.UserStory).filter(
#         models.UserStory.approval_status == "approved"
#     )
    
#     if project_id:
#         query = query.filter(models.UserStory.project_id == project_id)
    
#     approved_backlogs = query.order_by(
#         models.UserStory.priority.desc(),
#         models.UserStory.created_at.asc()
#     ).all()
    
#     # Enrich with names
#     enriched_backlogs = enrich_backlog_with_names(approved_backlogs, db)
    
#     return {
#         "count": len(enriched_backlogs),
#         "approved_backlogs": enriched_backlogs
#     }


# # 9️⃣ GET Backlog Statistics
# @router.get("/stats/{project_id}")
# def get_backlog_stats(
#     project_id: int,
#     db: Session = Depends(get_db),
#     current_user: models.User = Depends(get_current_user)
# ):
#     """Get backlog statistics for a project"""
    
#     total = db.query(models.UserStory).filter(
#         models.UserStory.project_id == project_id
#     ).count()
    
#     pending = db.query(models.UserStory).filter(
#         models.UserStory.project_id == project_id,
#         models.UserStory.approval_status == "pending"
#     ).count()
    
#     approved = db.query(models.UserStory).filter(
#         models.UserStory.project_id == project_id,
#         models.UserStory.approval_status == "approved"
#     ).count()
    
#     rejected = db.query(models.UserStory).filter(
#         models.UserStory.project_id == project_id,
#         models.UserStory.approval_status == "rejected"
#     ).count()
    
#     return {
#         "total": total,
#         "pending": pending,
#         "approved": approved,
#         "rejected": rejected
#     }



from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session, joinedload
from typing import List
from datetime import datetime
import models
import schemas
from app.database import get_db
from core.auth import (
    get_all_user,
    get_current_user,
    effective_user_role,
    USER_STORY_GOVERNANCE_ROLES,
    require_tenant_resource_delete,
)
from core.tenant_scope import (
    filter_projects_query,
    get_project_for_user,
    is_platform_super_admin,
)
from core.access import check_same_project, get_story_or_404, scope_projects_to_user
from core.workflow import DONE_TASK_STATUSES, is_done
from security.rate_limiter import limiter
# 🔔 Notification imports
from services.notification_helpers import (
    notify_user_story_created,
    notify_user_story_approved,
    notify_user_story_rejected,
    get_product_owner as get_po_id,
    get_scrum_master as get_sm_id
)

router = APIRouter(prefix="/product-backlog", tags=["Product Backlog"])


def _allowed_project_ids_or_none(db: Session, current_user: models.User):
    """None = no filter (platform super admin); empty list = no access."""
    if is_platform_super_admin(current_user):
        return None
    rows = filter_projects_query(db, db.query(models.Project.id), current_user).all()
    return [r[0] for r in rows]


# Helper: Check if user is Product Owner (different from notification helper)
def require_product_owner(current_user: models.User = Depends(get_current_user)):
    """Product Owner, Admin, Scrum Master, or Project Manager (approve/reject/delete pending governance)."""
    if effective_user_role(current_user) not in USER_STORY_GOVERNANCE_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Product Owner, Project Manager, Scrum Master, or Company Admin can perform this action",
        )
    return current_user

# Helper: Check if user can create backlog items
def can_create_backlog(current_user: models.User = Depends(get_current_user)):
    """Check if user can create backlog items"""
    if effective_user_role(current_user) not in {
        models.UserRole.PRODUCT_OWNER,
        models.UserRole.SCRUM_MASTER,
        models.UserRole.PROJECT_MANAGER,
        models.UserRole.COMPANY_ADMIN,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Product Owner, Scrum Master, or Admin can create backlog items"
        )
    return current_user


# 🆕 Helper function to check if user story is completed
def check_user_story_completion(user_story_id: int, db: Session) -> bool:
    """
    Check if all tasks related to a user story are completed.
    Returns True if all tasks are completed, False otherwise.
    If no tasks exist, returns False (pending).
    """
    # Get all tasks related to this user story
    tasks = db.query(models.Task).filter(
        models.Task.user_story_id == user_story_id
    ).all()
    
    # If no tasks exist, consider it pending
    if not tasks:
        return False
    
    # Check if all tasks are completed
    all_completed = all(is_done(task.status) for task in tasks)
    
    return all_completed


# Helper function to enrich backlog items with names and completion status
def enrich_backlog_with_names(backlog_items, db: Session):
    """Add project, epic, feature names and completion status to backlog items"""
    enriched_items = []
    
    for item in backlog_items:
        # Convert to dict if it's a model instance
        if hasattr(item, '__dict__'):
            item_dict = {
                "id": item.id,
                "project_id": item.project_id,
                "epic_id": item.epic_id,
                "feature_id": item.feature_id,
                "title": item.title,
                "description": item.description,
                "acceptance_criteria": item.acceptance_criteria,
                "priority": item.priority,
                "story_points": item.story_points,
                "approval_status": item.approval_status,
                "approved_by": item.approved_by,
                "approval_date": item.approval_date,
                "rejection_reason": item.rejection_reason,
                "created_by": item.created_by,
                "created_at": item.created_at,
                "updated_at": item.updated_at,
            }
        else:
            item_dict = item
        
        # Get project name
        if item.project_id:
            project = db.query(models.Project).filter(models.Project.id == item.project_id).first()
            item_dict["project_name"] = project.title if project else None
        else:
            item_dict["project_name"] = None
        
        # Get epic name
        if item.epic_id:
            epic = db.query(models.Epic).filter(models.Epic.id == item.epic_id).first()
            item_dict["epic_name"] = epic.name if epic else None
        else:
            item_dict["epic_name"] = None
        
        # Get feature name
        if item.feature_id:
            feature = db.query(models.Feature).filter(models.Feature.id == item.feature_id).first()
            item_dict["feature_name"] = feature.title if feature else None
        else:
            item_dict["feature_name"] = None
        
        # Get creator name
        if item.created_by:
            creator = db.query(models.User).filter(models.User.id == item.created_by).first()
            item_dict["created_by_name"] = creator.name if creator else None
        else:
            item_dict["created_by_name"] = None
        
        # Get approver name
        if item.approved_by:
            approver = db.query(models.User).filter(models.User.id == item.approved_by).first()
            item_dict["approved_by_name"] = approver.name if approver else None
        else:
            item_dict["approved_by_name"] = None
        
        # 🆕 Check completion status
        item_dict["is_completed"] = check_user_story_completion(item.id, db)
        
        # 🆕 Get task counts
        total_tasks = db.query(models.Task).filter(
            models.Task.user_story_id == item.id
        ).count()
        
        completed_tasks = db.query(models.Task).filter(
            models.Task.user_story_id == item.id,
            models.Task.status.in_(DONE_TASK_STATUSES)
        ).count()
        
        item_dict["total_tasks"] = total_tasks
        item_dict["completed_tasks"] = completed_tasks
        
        enriched_items.append(item_dict)
    
    return enriched_items


# 1️⃣ CREATE Product Backlog Item (User Story)
@router.post("/", status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
async def create_backlog_item(
    request: Request,
    backlog: schemas.ProductBacklogCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(can_create_backlog)
):
    """Create a new product backlog item (user story)"""
    
    # Verify project exists and belongs to tenant
    project = db.query(models.Project).filter(models.Project.id == backlog.project_id)
    project = scope_projects_to_user(project, current_user)
    project = project.first()
    
    if not project:
        raise HTTPException(status_code=404, detail="Project not found or access denied")

    # Create user story with pending status
    check_same_project(db, models.Epic, backlog.epic_id, backlog.project_id, "Epic")
    check_same_project(db, models.Feature, backlog.feature_id, backlog.project_id, "Feature")

    data = backlog.dict(exclude={"approval_status"})
    new_backlog = models.UserStory(
        **data,
        created_by=current_user.id,
        approval_status="pending"
    )

    db.add(new_backlog)
    db.commit()
    db.refresh(new_backlog)
    
    # 🔔 NOTIFICATION: New user story created
    try:
        product_owner_ids = get_po_id(db, new_backlog.project_id)

        for po_id in product_owner_ids:
            if po_id and po_id != current_user.id:
                await notify_user_story_created(
                    db,
                    new_backlog,
                    current_user,
                    [po_id]
                )
    except Exception as e:
        print(f"Error sending user story creation notification: {e}")

    return {
        "message": "Product backlog item created successfully. Awaiting Product Owner approval.",
        "backlog": new_backlog
    }


# 2️⃣ GET ALL Product Backlog Items (with filters + pagination + completion status)
@router.get("/")
def get_backlog_items(
    project_id: int = None,
    epic_id: int = None,
    feature_id: int = None,
    approval_status: str = None,
    sprint_id: int = None,  # 🆕 Add sprint filter
    skip: int = 0,
    limit: int = 10,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_all_user)
):
    """Get product backlog items with optional filters + pagination + completion status"""
    
    query = db.query(models.UserStory)
    
    if project_id:
        query = query.filter(models.UserStory.project_id == project_id)
    
    if epic_id:
        query = query.filter(models.UserStory.epic_id == epic_id)
    
    if feature_id:
        query = query.filter(models.UserStory.feature_id == feature_id)
    
    if approval_status:
        query = query.filter(models.UserStory.approval_status == approval_status.lower())
    
    # 🆕 Filter by sprint if provided
    if sprint_id:
        query = query.join(models.SprintBacklog).filter(
            models.SprintBacklog.sprint_id == sprint_id
        )

    allowed = _allowed_project_ids_or_none(db, current_user)
    if allowed is not None:
        if not allowed:
            return {
                "count": 0,
                "backlogs": [],
                "pending_stories": [],
                "completed_stories": [],
                "pending_count": 0,
                "completed_count": 0,
            }
        query = query.filter(models.UserStory.project_id.in_(allowed))

    # total BEFORE pagination
    total = query.count()
    
    backlogs = (
        query
        .order_by(models.UserStory.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    
    # Enrich with names and completion status
    enriched_backlogs = enrich_backlog_with_names(backlogs, db)
    
    # 🆕 Separate into pending and completed
    pending_stories = [story for story in enriched_backlogs if not story["is_completed"]]
    completed_stories = [story for story in enriched_backlogs if story["is_completed"]]
    
    return {
        "count": total,
        "backlogs": enriched_backlogs,
        "pending_stories": pending_stories,
        "completed_stories": completed_stories,
        "pending_count": len(pending_stories),
        "completed_count": len(completed_stories)
    }


# 🆕 GET Product Backlog Items by Sprint with Completion Status
@router.get("/by-sprint/{sprint_id}")
def get_backlog_by_sprint(
    sprint_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get all user stories in a specific sprint, separated by completion status"""
    
    # Verify sprint exists and belongs to tenant
    sprint = db.query(models.Sprint).join(models.Project).filter(models.Sprint.id == sprint_id)
    sprint = scope_projects_to_user(sprint, current_user)
    sprint = sprint.first()
    
    if not sprint:
        raise HTTPException(status_code=404, detail="Sprint not found or access denied")
        raise HTTPException(status_code=404, detail="Sprint not found")

    if not get_project_for_user(db, current_user, sprint.project_id):
        raise HTTPException(status_code=404, detail="Sprint not found")
    
    # Get all user stories in this sprint
    sprint_backlog_items = db.query(models.SprintBacklog).filter(
        models.SprintBacklog.sprint_id == sprint_id
    ).all()
    
    user_story_ids = [item.user_story_id for item in sprint_backlog_items]
    
    user_stories = db.query(models.UserStory).filter(
        models.UserStory.id.in_(user_story_ids)
    ).all()
    
    # Enrich with names and completion status
    enriched_stories = enrich_backlog_with_names(user_stories, db)
    
    # Separate into pending and completed
    pending_stories = [story for story in enriched_stories if not story["is_completed"]]
    completed_stories = [story for story in enriched_stories if story["is_completed"]]
    
    return {
        "sprint_id": sprint_id,
        "sprint_name": sprint.name,
        "total_stories": len(enriched_stories),
        "pending_stories": pending_stories,
        "completed_stories": completed_stories,
        "pending_count": len(pending_stories),
        "completed_count": len(completed_stories)
    }


# 3️⃣ GET Pending Backlog Items (for Product Owner approval)
@router.get("/pending")
def get_pending_backlogs(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_product_owner)
):
    """Get all pending backlog items awaiting Product Owner approval"""
    
    pending_backlogs = db.query(models.UserStory).filter(
        models.UserStory.approval_status == "pending"
    )
    allowed = _allowed_project_ids_or_none(db, current_user)
    if allowed is not None:
        if not allowed:
            return {"count": 0, "pending_backlogs": []}
        pending_backlogs = pending_backlogs.filter(
            models.UserStory.project_id.in_(allowed)
        )

    pending_backlogs = pending_backlogs.order_by(
        models.UserStory.created_at.desc()
    ).all()
    
    # Enrich with names
    enriched_backlogs = enrich_backlog_with_names(pending_backlogs, db)
    
    return {
        "count": len(enriched_backlogs),
        "pending_backlogs": enriched_backlogs
    }


# 4️⃣ APPROVE Product Backlog Item (Product Owner only)
@router.post("/{backlog_id}/approve")
async def approve_backlog(
    backlog_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_product_owner)
):
    """Approve a product backlog item (Product Owner only)"""
    
    backlog = get_story_or_404(db, current_user, backlog_id)
    
    if backlog.approval_status == "approved":
        raise HTTPException(status_code=400, detail="Backlog item is already approved")
    
    # Update approval status
    backlog.approval_status = "approved"
    backlog.approved_by = current_user.id
    backlog.approval_date = datetime.utcnow()
    backlog.rejection_reason = None
    
    db.commit()
    db.refresh(backlog)
    
    # 🔔 NOTIFICATION: User story approved
    try:
        scrum_master_ids = get_sm_id(db, backlog.project_id)
        notify_users: List[int] = [backlog.created_by]

        if scrum_master_ids:
            notify_users.extend(scrum_master_ids)

        notify_users = list({
            u for u in notify_users
            if u and u != current_user.id
        })

        if notify_users:
            await notify_user_story_approved(db, backlog, current_user, notify_users)
    except Exception as e:
        print(f"Error sending user story approval notification: {e}")

    # Enrich with names
    enriched = enrich_backlog_with_names([backlog], db)[0]
    
    return {
        "message": "Product backlog item approved successfully",
        "backlog": enriched
    }


# 5️⃣ REJECT Product Backlog Item (Product Owner only)
@router.post("/{backlog_id}/reject")
async def reject_backlog(
    backlog_id: int,
    rejection_data: schemas.BacklogRejection,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_product_owner)
):
    """Reject a product backlog item with reason (Product Owner only)"""
    
    backlog = get_story_or_404(db, current_user, backlog_id)
    
    if backlog.approval_status == "rejected":
        raise HTTPException(status_code=400, detail="Backlog item is already rejected")
    
    # Update rejection status
    backlog.approval_status = "rejected"
    backlog.approved_by = current_user.id
    backlog.approval_date = datetime.utcnow()
    backlog.rejection_reason = rejection_data.reason
    
    db.commit()
    db.refresh(backlog)
    
    # 🔔 NOTIFICATION: User story rejected
    try:
        scrum_master_ids = get_sm_id(db, backlog.project_id)
        notify_users: List[int] = [backlog.created_by]

        if scrum_master_ids:
            notify_users.extend(scrum_master_ids)

        notify_users = list({
            u for u in notify_users
            if u and u != current_user.id
        })

        if notify_users:
            await notify_user_story_rejected(
                db, backlog, current_user, notify_users, rejection_data.reason
            )
    except Exception as e:
        print(f"Error sending user story rejection notification: {e}")

    # Enrich with names
    enriched = enrich_backlog_with_names([backlog], db)[0]

    return {
        "message": "Product backlog item rejected",
        "backlog": enriched
    }


# 6️⃣ UPDATE Product Backlog Item
@router.put("/{backlog_id}")
def update_backlog(
    backlog_id: int,
    backlog_update: schemas.ProductBacklogUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(can_create_backlog)
):
    """Update a product backlog item"""
    
    backlog = get_story_or_404(db, current_user, backlog_id)
    
    # If already approved, only governance roles (same as approve/reject) may update
    if backlog.approval_status == "approved":
        if effective_user_role(current_user) not in USER_STORY_GOVERNANCE_ROLES:
            raise HTTPException(
                status_code=403,
                detail="Only Product Owner, Project Manager, Scrum Master, or Company Admin can update approved backlog items",
            )
    
    # Update fields
    check_same_project(db, models.Epic, backlog_update.epic_id, backlog.project_id, "Epic")
    check_same_project(db, models.Feature, backlog_update.feature_id, backlog.project_id, "Feature")
    for key, value in backlog_update.dict(exclude_unset=True).items():
        setattr(backlog, key, value)
    
    # Reset approval if content changed (unless updated by a governance role)
    if effective_user_role(current_user) not in USER_STORY_GOVERNANCE_ROLES:
        if backlog.approval_status == "approved":
            backlog.approval_status = "pending"
            backlog.approved_by = None
            backlog.approval_date = None
    
    db.commit()
    db.refresh(backlog)
    
    # Enrich with names
    enriched = enrich_backlog_with_names([backlog], db)[0]
    
    return {
        "message": "Product backlog item updated successfully",
        "backlog": enriched
    }


# 7️⃣ DELETE Product Backlog Item
@router.delete("/{backlog_id}")
def delete_backlog(
    backlog_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_tenant_resource_delete),
):
    """Delete a product backlog item (Company Admin, Product Owner, or Project Manager)."""
    
    backlog = get_story_or_404(db, current_user, backlog_id)
    
    db.delete(backlog)
    db.commit()
    
    return {"message": "Product backlog item deleted successfully"}


# 8️⃣ GET Approved Backlog Items (for sprint planning)
@router.get("/approved")
def get_approved_backlogs(
    project_id: int = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get all approved backlog items ready for sprint planning"""
    
    query = db.query(models.UserStory).filter(
        models.UserStory.approval_status == "approved"
    )
    
    if project_id:
        query = query.filter(models.UserStory.project_id == project_id)

    allowed = _allowed_project_ids_or_none(db, current_user)
    if allowed is not None:
        if not allowed:
            return {"count": 0, "approved_backlogs": []}
        query = query.filter(models.UserStory.project_id.in_(allowed))

    approved_backlogs = query.order_by(
        models.UserStory.priority.desc(),
        models.UserStory.created_at.asc()
    ).all()
    
    # Enrich with names
    enriched_backlogs = enrich_backlog_with_names(approved_backlogs, db)
    
    return {
        "count": len(enriched_backlogs),
        "approved_backlogs": enriched_backlogs
    }


# 9️⃣ GET Backlog Statistics
@router.get("/stats/{project_id}")
def get_backlog_stats(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get backlog statistics for a project"""

    if not get_project_for_user(db, current_user, project_id):
        raise HTTPException(status_code=404, detail="Project not found")
    
    total = db.query(models.UserStory).filter(
        models.UserStory.project_id == project_id
    ).count()
    
    pending = db.query(models.UserStory).filter(
        models.UserStory.project_id == project_id,
        models.UserStory.approval_status == "pending"
    ).count()
    
    approved = db.query(models.UserStory).filter(
        models.UserStory.project_id == project_id,
        models.UserStory.approval_status == "approved"
    ).count()
    
    rejected = db.query(models.UserStory).filter(
        models.UserStory.project_id == project_id,
        models.UserStory.approval_status == "rejected"
    ).count()
    
    return {
        "total": total,
        "pending": pending,
        "approved": approved,
        "rejected": rejected
    }