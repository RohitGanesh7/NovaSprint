"""Who a ticket can be given to, who is suggested, and telling people about it."""
from sqlalchemy.orm import Session

import models
from services.notification_service import NotificationService

DONE_TASKS = (models.TaskStatus.COMPLETED, models.TaskStatus.PRODUCTION)
DONE_BUG_BOARD = ("completed", "production")
DONE_BUG = ("fixed", "verified", "closed")


def assignee_id(kind, ticket):
    return ticket.assigned_to if kind == "task" else ticket.in_progress_by


def set_assignee(kind, ticket, user_id):
    if kind == "task":
        ticket.assigned_to = user_id
    else:
        ticket.in_progress_by = user_id


def candidates(db: Session, project: models.Project) -> list:
    """People on the project plus Company Admins. Clients are never assignees."""
    team = db.query(models.User).filter(
        models.User.tenant_id == project.tenant_id,
        models.User.is_super_admin.is_(False),
        models.User.role.notin_([models.UserRole.CLIENT, models.UserRole.SUPER_ADMIN]),
    )
    members = {row[0] for row in db.query(models.ProjectMember.user_id).filter_by(project_id=project.id)}
    people = team.order_by(models.User.name).all()
    if not members:  # older projects without a member list
        return people
    return [p for p in people if p.id in members or p.role == models.UserRole.COMPANY_ADMIN]


def _workload(db, project, kind, ticket):
    """Per person: open tickets everywhere, and finished tickets here that share a label."""
    open_count, similar = {}, {}
    labels = set(ticket.labels or [])
    tasks = db.query(models.Task).join(models.Project).filter(models.Project.tenant_id == project.tenant_id)
    bugs = db.query(models.Comment).join(models.Project, models.Comment.project_id == models.Project.id) \
        .filter(models.Project.tenant_id == project.tenant_id)
    for other_kind, rows in (("task", tasks), ("bug", bugs)):
        for row in rows:
            owner = assignee_id(other_kind, row)
            if not owner or (other_kind, row.id) == (kind, ticket.id):
                continue
            if other_kind == "task":
                done = row.status in DONE_TASKS
            else:
                done = row.board_status in DONE_BUG_BOARD or row.status in DONE_BUG
            if not done:
                open_count[owner] = open_count.get(owner, 0) + 1
            elif row.project_id == project.id and labels & set(row.labels or []):
                similar[owner] = similar.get(owner, 0) + 1
    return open_count, similar


def options(db: Session, project, kind, ticket) -> list:
    """Everyone who can be chosen, with their load. The best developer is marked as suggested."""
    people = candidates(db, project)
    open_count, similar = _workload(db, project, kind, ticket)
    rows = [{"id": p.id, "name": p.name, "role": p.role.value, "open_count": open_count.get(p.id, 0),
             "similar_done": similar.get(p.id, 0), "suggested": False, "reason": None} for p in people]
    current = assignee_id(kind, ticket)
    developers = [r for r in rows if r["role"] == models.UserRole.DEVELOPER.value and r["id"] != current]
    if developers:
        best = min(developers, key=lambda r: (-r["similar_done"], r["open_count"], r["name"]))
        best["suggested"] = True
        parts = [f"{best['open_count']} open ticket{'' if best['open_count'] == 1 else 's'}"]
        if best["similar_done"]:
            parts.append(f"has finished {best['similar_done']} with the same labels")
        best["reason"] = ", ".join(parts)
    return rows


async def notify(db: Session, kind, ticket, actor, previous_id):
    """Tell the new assignee, and the person the ticket was taken from."""
    current = assignee_id(kind, ticket)
    if current == previous_id:
        return
    title = ticket.title if kind == "task" else (ticket.bug_title or "Bug")
    where = {"project_id": ticket.project_id, "sprint_id": ticket.sprint_id,
             "task_id" if kind == "task" else "bug_id": ticket.id}
    messages = [(current, "task_assigned", "Ticket assigned to you",
                 f"{actor.name} assigned you {ticket.key}: {title}"),
                (previous_id, "task_updated", "Ticket reassigned",
                 f"{actor.name} moved {ticket.key}: {title} off your list")]
    for user_id, kind_of_notice, heading, message in messages:
        if user_id and user_id != actor.id:
            try:
                await NotificationService.create_notification(
                    db=db, user_id=user_id, notification_type=kind_of_notice,
                    title=heading, message=message, **where)
            except Exception as error:  # the assignment itself is already saved
                print(f"Error sending assignment notification: {error}")
