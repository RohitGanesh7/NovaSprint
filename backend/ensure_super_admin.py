"""
One-shot:
  1) Ensures multitenant columns/tables exist (PostgreSQL).
  2) Creates or upgrades the platform super admin from SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD in .env

Run from backend folder: python ensure_super_admin.py
"""
import os
import sys

from dotenv import load_dotenv

load_dotenv()

from sqlalchemy import text
from sqlalchemy.exc import ProgrammingError, DBAPIError

from app.database import SessionLocal, engine
from core.auth import get_password_hash
from models.models import User, UserRole


def migrate_legacy_user_roles_sql() -> None:
    """Migrate legacy role admin/ADMIN → SUPER_ADMIN (platform) or COMPANY_ADMIN (tenant)."""
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            conn.execute(
                text(
                    "UPDATE users SET role = CAST('SUPER_ADMIN' AS userrole) "
                    "WHERE is_super_admin = true AND lower(role::text) = 'admin'"
                )
            )
            conn.execute(
                text(
                    "UPDATE users SET role = CAST('COMPANY_ADMIN' AS userrole) "
                    "WHERE lower(role::text) = 'admin'"
                )
            )
            conn.execute(
                text(
                    "UPDATE users SET role = CAST('PROJECT_MANAGER' AS userrole) "
                    "WHERE lower(role::text) = 'project_manager'"
                )
            )
    elif engine.dialect.name == "sqlite":
        with engine.begin() as conn:
            conn.execute(
                text(
                    "UPDATE users SET role = 'SUPER_ADMIN' "
                    "WHERE is_super_admin = 1 AND lower(role) = 'admin'"
                )
            )
            conn.execute(
                text(
                    "UPDATE users SET role = 'COMPANY_ADMIN' WHERE lower(role) = 'admin'"
                )
            )
            conn.execute(
                text(
                    "UPDATE users SET role = 'PROJECT_MANAGER' WHERE lower(role) = 'project_manager'"
                )
            )


def ensure_project_members_table_and_backfill() -> None:
    """Create project_members if missing; seed from owners, clients, and task participants."""
    ddl = """
    CREATE TABLE IF NOT EXISTS project_members (
        project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (project_id, user_id)
    )
    """
    with engine.begin() as conn:
        conn.execute(text(ddl.strip()))

    db = SessionLocal()
    try:
        from models.models import Project, ProjectMember, Task

        existing_pairs = {
            (row.project_id, row.user_id) for row in db.query(ProjectMember).all()
        }
        to_add = []
        for p in db.query(Project).all():
            if p.owner_id and (p.id, p.owner_id) not in existing_pairs:
                to_add.append(ProjectMember(project_id=p.id, user_id=p.owner_id))
                existing_pairs.add((p.id, p.owner_id))
            if p.client_id and (p.id, p.client_id) not in existing_pairs:
                to_add.append(ProjectMember(project_id=p.id, user_id=p.client_id))
                existing_pairs.add((p.id, p.client_id))
        for t in db.query(Task).all():
            for uid in (t.assigned_to, t.created_by):
                if uid and (t.project_id, uid) not in existing_pairs:
                    to_add.append(ProjectMember(project_id=t.project_id, user_id=uid))
                    existing_pairs.add((t.project_id, uid))
        if to_add:
            db.add_all(to_add)
            db.commit()
    finally:
        db.close()


def ensure_multitenant_schema_postgres() -> None:
    """Safe DDL for existing DBs that predate tenants / tenant_id columns."""
    stmts = [
        """
        CREATE TABLE IF NOT EXISTS tenants (
            id SERIAL PRIMARY KEY,
            name VARCHAR(200) NOT NULL,
            created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
        )
        """,
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS tenant_id INTEGER REFERENCES tenants(id)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN NOT NULL DEFAULT false",
        "ALTER TABLE projects ADD COLUMN IF NOT EXISTS tenant_id INTEGER REFERENCES tenants(id)",
        "ALTER TABLE IF EXISTS billing_accounts ADD COLUMN IF NOT EXISTS plan VARCHAR(10)",
        "ALTER TABLE IF EXISTS billing_accounts ADD COLUMN IF NOT EXISTS checkout_plan VARCHAR(10)",
    ]
    if engine.dialect.name == "postgresql":
        stmts.append(
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS active_jtis JSONB NOT NULL DEFAULT '[]'::jsonb"
        )
        stmts.append(
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false"
        )
    elif engine.dialect.name == "sqlite":
        stmts.append(
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS active_jtis TEXT NOT NULL DEFAULT '[]'"
        )
        stmts.append(
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password INTEGER NOT NULL DEFAULT 0"
        )
    with engine.begin() as conn:
        for raw in stmts:
            conn.execute(text(raw.strip()))

        n = conn.execute(text("SELECT COUNT(*) FROM tenants")).scalar()
        if not n:
            conn.execute(text("INSERT INTO tenants (name) VALUES ('Default Organization')"))

        tid = conn.execute(text("SELECT id FROM tenants ORDER BY id ASC LIMIT 1")).scalar()

        conn.execute(
            text(
                "UPDATE users SET tenant_id = :tid "
                "WHERE tenant_id IS NULL AND is_super_admin = false"
            ),
            {"tid": tid},
        )
        conn.execute(
            text("UPDATE projects SET tenant_id = :tid WHERE tenant_id IS NULL"),
            {"tid": tid},
        )

    if engine.dialect.name == "postgresql":
        try:
            with engine.connect() as conn:
                conn = conn.execution_options(isolation_level="AUTOCOMMIT")
                conn.execute(
                    text(
                        "ALTER TYPE userrole RENAME VALUE 'project_manager' TO 'PROJECT_MANAGER'"
                    )
                )
        except DBAPIError as e:  # nothing to rename on an up-to-date database
            msg = str(getattr(e, "orig", e)).lower()
            if "does not exist" not in msg and "not an existing enum label" not in msg:
                raise

        for label in ("PROJECT_MANAGER", "COMPANY_ADMIN", "SUPER_ADMIN"):
            try:
                with engine.connect() as conn:
                    conn = conn.execution_options(isolation_level="AUTOCOMMIT")
                    conn.execute(text(f"ALTER TYPE userrole ADD VALUE '{label}'"))
            except ProgrammingError as e:
                msg = str(getattr(e, "orig", e)).lower()
                if "duplicate_object" not in msg and "already exists" not in msg:
                    raise
    migrate_legacy_user_roles_sql()
    ensure_project_members_table_and_backfill()
    ensure_project_setup_columns()
    ensure_teams_tables_and_bootstrap()


def ensure_teams_tables_and_bootstrap() -> None:
    """Create teams / team_members / project_teams and seed from user.team_name."""
    stmts = [
        """
        CREATE TABLE IF NOT EXISTS teams (
            id SERIAL PRIMARY KEY,
            name VARCHAR(200) NOT NULL,
            description TEXT,
            tenant_id INTEGER NOT NULL REFERENCES tenants(id),
            created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
            CONSTRAINT uq_teams_tenant_name UNIQUE (tenant_id, name)
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS team_members (
            team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            PRIMARY KEY (team_id, user_id)
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS project_teams (
            project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
            PRIMARY KEY (project_id, team_id)
        )
        """,
    ]
    if engine.dialect.name == "sqlite":
        stmts = [
            """
            CREATE TABLE IF NOT EXISTS teams (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name VARCHAR(200) NOT NULL,
                description TEXT,
                tenant_id INTEGER NOT NULL REFERENCES tenants(id),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (tenant_id, name)
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS team_members (
                team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                PRIMARY KEY (team_id, user_id)
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS project_teams (
                project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
                PRIMARY KEY (project_id, team_id)
            )
            """,
        ]

    with engine.begin() as conn:
        for raw in stmts:
            conn.execute(text(raw.strip()))

    db = SessionLocal()
    try:
        from models.models import Team, TeamMember, User

        for tenant_row in db.execute(text("SELECT id FROM tenants")).fetchall():
            tenant_id = tenant_row[0]
            users = (
                db.query(User)
                .filter(
                    User.tenant_id == tenant_id,
                    User.is_super_admin.is_(False),
                    User.team_name.isnot(None),
                    User.team_name != "",
                )
                .all()
            )
            names = sorted({u.team_name.strip() for u in users if u.team_name and u.team_name.strip()})
            for name in names:
                team = (
                    db.query(Team)
                    .filter(Team.tenant_id == tenant_id, Team.name == name)
                    .first()
                )
                if not team:
                    team = Team(name=name, tenant_id=tenant_id)
                    db.add(team)
                    db.flush()
                existing = {
                    r[0]
                    for r in db.query(TeamMember.user_id)
                    .filter(TeamMember.team_id == team.id)
                    .all()
                }
                for u in users:
                    if (u.team_name or "").strip() == name and u.id not in existing:
                        db.add(TeamMember(team_id=team.id, user_id=u.id))
                        existing.add(u.id)
        db.commit()
    finally:
        db.close()


def ensure_project_setup_columns() -> None:
    """Add environment, git, and document path columns to projects."""
    cols = [
        ("dev_url", "VARCHAR(500)"),
        ("uat_url", "VARCHAR(500)"),
        ("git_frontend", "VARCHAR(200)"),
        ("git_middle_tier", "VARCHAR(200)"),
        ("git_db", "VARCHAR(200)"),
        ("requirements_file", "VARCHAR(500)"),
        ("analysis_output_file", "VARCHAR(500)"),
        ("analysis_questions_file", "VARCHAR(500)"),
        ("design_sad_file", "VARCHAR(500)"),
        ("design_file2", "VARCHAR(500)"),
        ("design_db_erd_file", "VARCHAR(500)"),
    ]
    with engine.begin() as conn:
        for name, col_type in cols:
            if engine.dialect.name == "postgresql":
                conn.execute(
                    text(f"ALTER TABLE projects ADD COLUMN IF NOT EXISTS {name} {col_type}")
                )
            elif engine.dialect.name == "sqlite":
                try:
                    conn.execute(text(f"ALTER TABLE projects ADD COLUMN {name} {col_type}"))
                except Exception:
                    pass


def main() -> None:
    email = os.getenv("SUPER_ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("SUPER_ADMIN_PASSWORD", "").strip()
    if not email or not password:
        print(
            "Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in backend/.env",
            file=sys.stderr,
        )
        sys.exit(1)

    ensure_multitenant_schema_postgres()

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user:
            user.is_super_admin = True
            user.tenant_id = None
            user.role = UserRole.SUPER_ADMIN
            user.password = get_password_hash(password)
            db.commit()
            print(f"Updated existing user to platform super admin: {email}")
        else:
            db.add(
                User(
                    email=email,
                    name="Platform Super Admin",
                    password=get_password_hash(password),
                    role=UserRole.SUPER_ADMIN,
                    tenant_id=None,
                    is_super_admin=True,
                )
            )
            db.commit()
            print(f"Created platform super admin: {email}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
