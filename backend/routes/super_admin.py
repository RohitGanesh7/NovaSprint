import os
from calendar import month_abbr
from collections import defaultdict
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
import schemas
from app.database import get_db
from core.workflow import DONE_TASK_STATUSES
from core.auth import get_password_hash, get_super_admin_user
from routes.user_auth import send_welcome_email
from security.credentials import generate_temporary_password

router = APIRouter(prefix="/super-admin", tags=["Super Admin"])

_PREVIEW_LIMIT = 8


def _status_key(val) -> str:
    if val is None:
        return "unknown"
    return str(getattr(val, "value", val))


def _month_axis_labels(months_back: int = 12) -> list[str]:
    """Oldest → newest, UTC calendar months as YYYY-MM."""
    now = datetime.utcnow()
    y, m = now.year, now.month
    raw: list[str] = []
    for _ in range(months_back):
        raw.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m < 1:
            m = 12
            y -= 1
    return list(reversed(raw))


def _human_month(ym: str) -> str:
    try:
        year_s, month_s = ym.split("-")
        return f"{month_abbr[int(month_s)]} {year_s}"
    except (ValueError, IndexError):
        return ym


from services import billing


@router.get("/overview")
def platform_overview(
    db: Session = Depends(get_db),
    _: models.User = Depends(get_super_admin_user),
):
    """Aggregate metrics for the Super Admin dashboard (read-only)."""
    total_tenants = db.query(models.Tenant).count()
    total_projects = (
        db.query(models.Project).filter(models.Project.tenant_id.isnot(None)).count()
    )
    total_tenant_users = (
        db.query(models.User).filter(models.User.tenant_id.isnot(None)).count()
    )
    total_tasks = (
        db.query(func.count(models.Task.id))
        .select_from(models.Task)
        .join(models.Project, models.Task.project_id == models.Project.id)
        .filter(models.Project.tenant_id.isnot(None))
        .scalar()
        or 0
    )
    completed_tasks = (
        db.query(func.count(models.Task.id))
        .select_from(models.Task)
        .join(models.Project, models.Task.project_id == models.Project.id)
        .filter(
            models.Project.tenant_id.isnot(None),
            models.Task.status.in_(DONE_TASK_STATUSES),
        )
        .scalar()
        or 0
    )

    # Sprints
    active_sprints = (
        db.query(func.count(models.Sprint.id))
        .select_from(models.Sprint)
        .join(models.Project, models.Sprint.project_id == models.Project.id)
        .filter(
            models.Project.tenant_id.isnot(None),
            models.Sprint.status == "active",
        )
        .scalar()
        or 0
    )
    total_sprints = (
        db.query(func.count(models.Sprint.id))
        .select_from(models.Sprint)
        .join(models.Project, models.Sprint.project_id == models.Project.id)
        .filter(models.Project.tenant_id.isnot(None))
        .scalar()
        or 0
    )

    # Bugs (Comment table with bug_title populated)
    total_bugs = (
        db.query(func.count(models.Comment.id))
        .select_from(models.Comment)
        .join(models.Project, models.Comment.project_id == models.Project.id)
        .filter(
            models.Project.tenant_id.isnot(None),
            models.Comment.bug_title.isnot(None),
        )
        .scalar()
        or 0
    )
    open_bugs = (
        db.query(func.count(models.Comment.id))
        .select_from(models.Comment)
        .join(models.Project, models.Comment.project_id == models.Project.id)
        .filter(
            models.Project.tenant_id.isnot(None),
            models.Comment.bug_title.isnot(None),
            models.Comment.status == "open",
        )
        .scalar()
        or 0
    )

    # User stories
    total_stories = (
        db.query(func.count(models.UserStory.id))
        .select_from(models.UserStory)
        .join(models.Project, models.UserStory.project_id == models.Project.id)
        .filter(models.Project.tenant_id.isnot(None))
        .scalar()
        or 0
    )

    # Roles distribution
    role_rows = (
        db.query(models.User.role, func.count(models.User.id))
        .filter(models.User.tenant_id.isnot(None))
        .group_by(models.User.role)
        .all()
    )
    users_by_role = [
        {"role": _status_key(r), "count": int(c)} for r, c in role_rows
    ]

    proj_rows = (
        db.query(models.Project.status, func.count(models.Project.id))
        .filter(models.Project.tenant_id.isnot(None))
        .group_by(models.Project.status)
        .all()
    )
    projects_by_status = [
        {"status": _status_key(s), "count": int(c)} for s, c in proj_rows
    ]

    task_rows = (
        db.query(models.Task.status, func.count(models.Task.id))
        .select_from(models.Task)
        .join(models.Project, models.Task.project_id == models.Project.id)
        .filter(models.Project.tenant_id.isnot(None))
        .group_by(models.Task.status)
        .all()
    )
    tasks_by_status = [
        {"status": _status_key(s), "count": int(c)} for s, c in task_rows
    ]

    labels = _month_axis_labels(12)
    signup_bucket = {lbl: 0 for lbl in labels}
    for t in db.query(models.Tenant).all():
        if not t.created_at:
            continue
        key = t.created_at.strftime("%Y-%m")
        if key in signup_bucket:
            signup_bucket[key] += 1

    tenant_signups_by_month = [
        {
            "month": k,
            "label": _human_month(k),
            "count": signup_bucket[k],
        }
        for k in labels
    ]

    # Top tenants by user count
    tenant_ids_all = [t.id for t in db.query(models.Tenant).all()]
    tenant_names = {t.id: t.name for t in db.query(models.Tenant).all()}
    top_tenant_stats = []
    if tenant_ids_all:
        uc_rows = (
            db.query(models.User.tenant_id, func.count(models.User.id))
            .filter(models.User.tenant_id.in_(tenant_ids_all))
            .group_by(models.User.tenant_id)
            .order_by(func.count(models.User.id).desc())
            .limit(8)
            .all()
        )
        pc_rows = (
            db.query(models.Project.tenant_id, func.count(models.Project.id))
            .filter(models.Project.tenant_id.in_(tenant_ids_all))
            .group_by(models.Project.tenant_id)
            .all()
        )
        pc_map = {int(tid): int(c) for tid, c in pc_rows if tid}
        sp_rows = (
            db.query(models.Project.tenant_id, func.count(models.Sprint.id))
            .select_from(models.Sprint)
            .join(models.Project, models.Sprint.project_id == models.Project.id)
            .filter(models.Project.tenant_id.in_(tenant_ids_all))
            .group_by(models.Project.tenant_id)
            .all()
        )
        sp_map = {int(tid): int(c) for tid, c in sp_rows if tid}
        for tid, uc in uc_rows:
            tid = int(tid)
            top_tenant_stats.append(
                {
                    "id": tid,
                    "name": tenant_names.get(tid, f"Org #{tid}"),
                    "users": int(uc),
                    "projects": pc_map.get(tid, 0),
                    "sprints": sp_map.get(tid, 0),
                }
            )

    task_completion_rate = (
        round(completed_tasks / total_tasks * 100, 1) if total_tasks else 0
    )
    bug_resolution_rate = (
        round((total_bugs - open_bugs) / total_bugs * 100, 1) if total_bugs else 0
    )

    return {
        "totals": {
            "tenants": total_tenants,
            "projects": total_projects,
            "tenant_users": total_tenant_users,
            "tasks": int(total_tasks),
            "completed_tasks": int(completed_tasks),
            "active_sprints": int(active_sprints),
            "total_sprints": int(total_sprints),
            "open_bugs": int(open_bugs),
            "total_bugs": int(total_bugs),
            "user_stories": int(total_stories),
            "task_completion_rate": task_completion_rate,
            "bug_resolution_rate": bug_resolution_rate,
        },
        "projects_by_status": projects_by_status,
        "tasks_by_status": tasks_by_status,
        "tenant_signups_by_month": tenant_signups_by_month,
        "users_by_role": users_by_role,
        "top_tenants": top_tenant_stats,
    }


@router.get("/clients")
def list_clients(
    db: Session = Depends(get_db),
    _: models.User = Depends(get_super_admin_user),
):
    tenants = db.query(models.Tenant).order_by(models.Tenant.id.asc()).all()
    tenant_ids = [t.id for t in tenants]

    project_counts: dict[int, int] = {}
    user_counts: dict[int, int] = {}
    if tenant_ids:
        pc_rows = (
            db.query(models.Project.tenant_id, func.count(models.Project.id))
            .filter(models.Project.tenant_id.in_(tenant_ids))
            .group_by(models.Project.tenant_id)
            .all()
        )
        project_counts = {int(tid): int(c) for tid, c in pc_rows if tid is not None}

        uc_rows = (
            db.query(models.User.tenant_id, func.count(models.User.id))
            .filter(models.User.tenant_id.in_(tenant_ids))
            .group_by(models.User.tenant_id)
            .all()
        )
        user_counts = {int(tid): int(c) for tid, c in uc_rows if tid is not None}

    admin_by_tid: dict[int, models.User] = {}
    if tenant_ids:
        admins = (
            db.query(models.User)
            .filter(
                models.User.tenant_id.in_(tenant_ids),
                models.User.role == models.UserRole.COMPANY_ADMIN,
            )
            .order_by(models.User.tenant_id.asc(), models.User.id.asc())
            .all()
        )
        for u in admins:
            tid = int(u.tenant_id)
            if tid not in admin_by_tid:
                admin_by_tid[tid] = u

    preview_by_tid: dict[int, list[dict]] = defaultdict(list)
    if tenant_ids:
        projects_ordered = (
            db.query(models.Project)
            .filter(models.Project.tenant_id.in_(tenant_ids))
            .order_by(models.Project.tenant_id.asc(), models.Project.created_at.desc())
            .all()
        )
        for p in projects_ordered:
            tid = int(p.tenant_id)
            lst = preview_by_tid[tid]
            if len(lst) >= _PREVIEW_LIMIT:
                continue
            lst.append(
                {
                    "id": p.id,
                    "title": p.title,
                    "status": p.status,
                    "created_at": p.created_at.isoformat() if p.created_at else None,
                }
            )

    out = []
    for t in tenants:
        tid = t.id
        admin_user = admin_by_tid.get(tid)
        out.append(
            {
                "tenant": {
                    "id": tid,
                    "name": t.name,
                    "created_at": t.created_at,
                },
                "project_count": project_counts.get(tid, 0),
                "user_count": user_counts.get(tid, 0),
                "primary_admin": (
                    {
                        "id": admin_user.id,
                        "name": admin_user.name,
                        "email": admin_user.email,
                    }
                    if admin_user
                    else None
                ),
                "recent_projects": preview_by_tid.get(tid, []),
            }
        )
    return {"clients": out}


@router.get("/clients/{tenant_id}/projects", response_model=list[schemas.ProjectResponse])
def list_tenant_projects(
    tenant_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_super_admin_user),
):
    tenant = db.query(models.Tenant).filter(models.Tenant.id == tenant_id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Client organization not found")
    return (
        db.query(models.Project)
        .filter(models.Project.tenant_id == tenant_id)
        .order_by(models.Project.created_at.desc())
        .all()
    )


@router.post("/clients", response_model=schemas.TenantClientCreated)
async def create_client(
    body: schemas.TenantClientCreate,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_super_admin_user),
):
    email_lower = body.admin_email.lower().strip()
    exists = db.query(models.User).filter(models.User.email == email_lower).first()
    if exists:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this admin email already exists",
        )

    tenant = models.Tenant(name=body.organization_name.strip())
    db.add(tenant)
    db.commit()
    db.refresh(tenant)

    auto_password = generate_temporary_password()
    hashed = get_password_hash(auto_password)

    admin_user = models.User(
        email=email_lower,
        name=body.admin_name.strip(),
        password=hashed,
        role=models.UserRole.COMPANY_ADMIN,
        tenant_id=tenant.id,
        is_super_admin=False,
        must_change_password=True,
    )
    db.add(admin_user)
    db.commit()
    db.refresh(admin_user)

    admin = schemas.UserCreated.model_validate(admin_user)
    admin.email_sent = send_welcome_email(admin_user, auto_password)
    admin.temporary_password = None if admin.email_sent else auto_password

    return schemas.TenantClientCreated(
        tenant=schemas.TenantResponse.model_validate(tenant),
        admin=admin,
    )


@router.patch("/clients/{tenant_id}", response_model=schemas.TenantResponse)
def update_client(
    tenant_id: int,
    body: schemas.TenantUpdate,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_super_admin_user),
):
    tenant = db.query(models.Tenant).filter(models.Tenant.id == tenant_id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Organization not found")

    if body.name:
        tenant.name = body.name.strip()

    # Update primary admin if requested
    if body.admin_name or body.admin_email:
        admin_user = (
            db.query(models.User)
            .filter(
                models.User.tenant_id == tenant_id,
                models.User.role == models.UserRole.COMPANY_ADMIN,
            )
            .first()
        )
        if admin_user:
            if body.admin_name:
                admin_user.name = body.admin_name.strip()
            if body.admin_email:
                email_lower = body.admin_email.lower().strip()
                # Check if email is already taken by ANOTHER user
                exists = db.query(models.User).filter(
                    models.User.email == email_lower,
                    models.User.id != admin_user.id
                ).first()
                if exists:
                    raise HTTPException(status_code=400, detail="Admin email already in use")
                admin_user.email = email_lower

    db.commit()
    db.refresh(tenant)
    return tenant


@router.delete("/clients/{tenant_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_client(
    tenant_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_super_admin_user),
):
    tenant = db.query(models.Tenant).filter(models.Tenant.id == tenant_id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Organization not found")

    billing.close_account(db, tenant_id)  # stop charging before the company disappears

    # Manual cleanup to ensure no orphaned data
    # (In a production app, cascading deletes at the DB level are better)
    
    # 1. Delete Users associated with tenant
    db.query(models.User).filter(models.User.tenant_id == tenant_id).delete(synchronize_session=False)
    
    # 2. Projects will be deleted by cascading if relationships are set, 
    # but let's be safe as we saw projects relationship in models.py
    projects = db.query(models.Project).filter(models.Project.tenant_id == tenant_id).all()
    for p in projects:
        db.delete(p) # This triggers cascading for tasks, sprints, etc.
        
    db.delete(tenant)
    db.commit()
    return None
