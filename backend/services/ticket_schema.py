"""Add the ticket columns to an existing database and number the old tickets."""
from sqlalchemy import select, text

from app.database import engine
from models.models import Comment, Project, Task
from models.ticket_events import next_ticket_key, unused_project_key

COLUMNS = (
    "ALTER TABLE projects ADD COLUMN IF NOT EXISTS tenant_id INTEGER REFERENCES tenants(id)",
    "ALTER TABLE projects ADD COLUMN IF NOT EXISTS key VARCHAR(10)",
    "ALTER TABLE projects ADD COLUMN IF NOT EXISTS ticket_counter INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS key VARCHAR(30)",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS labels JSON NOT NULL DEFAULT '[]'",
    "ALTER TABLE comments ADD COLUMN IF NOT EXISTS key VARCHAR(30)",
    "ALTER TABLE comments ADD COLUMN IF NOT EXISTS labels JSON NOT NULL DEFAULT '[]'",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS due_date DATE",
    "ALTER TABLE comments ADD COLUMN IF NOT EXISTS due_date DATE",
    "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS repo VARCHAR(200)",
    "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS branch VARCHAR(200)",
    "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS tests VARCHAR(20)",
    "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS report JSON",
    "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS feedback TEXT",
    "CREATE INDEX IF NOT EXISTS ix_tasks_key ON tasks (key)",
    "CREATE INDEX IF NOT EXISTS ix_comments_key ON comments (key)",
)


def ensure_ticket_schema() -> None:
    """Safe to run on every start: only missing columns and keys are filled in."""
    projects, tasks, bugs = Project.__table__, Task.__table__, Comment.__table__
    with engine.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(727274)"))  # one server at a time
        for statement in COLUMNS:
            connection.execute(text(statement))
        for project_id, tenant_id, title in connection.execute(
            select(projects.c.id, projects.c.tenant_id, projects.c.title)
            .where(projects.c.key.is_(None)).order_by(projects.c.id)
        ).all():
            connection.execute(projects.update().where(projects.c.id == project_id)
                               .values(key=unused_project_key(connection, tenant_id, title)))
        # Oldest first, so numbers follow the order the work was created in.
        missing = []
        for table in (tasks, bugs):
            missing += [
                (created, table.name, row_id, project_id, table)
                for row_id, project_id, created in connection.execute(
                    select(table.c.id, table.c.project_id, table.c.created_at)
                    .where(table.c.key.is_(None)))
            ]
        missing.sort(key=lambda m: (str(m[0] or ""), m[1], m[2]))
        for _, _, row_id, project_id, table in missing:
            values = {"key": next_ticket_key(connection, project_id)}
            if "updated_at" in table.c:
                values["updated_at"] = table.c.updated_at  # numbering is not an edit
            connection.execute(table.update().where(table.c.id == row_id).values(**values))
