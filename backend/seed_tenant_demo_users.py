"""
Create demo users for tenant ids 2 and 3 (developers per team + PM, PO, SM).

Run from the backend folder:
  python seed_tenant_demo_users.py

Default password for all seeded accounts: Demo@123456

Creates tenants 2 and 3 if they do not already exist (PostgreSQL sequence is bumped).
Existing users with the same email are updated (tenant, role, team_name, password).
"""
from __future__ import annotations

import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent
sys.path.insert(0, str(BACKEND))

from dotenv import load_dotenv

load_dotenv(BACKEND / ".env")

from sqlalchemy import text

from app.database import SessionLocal, engine
from core.auth import get_password_hash
from models.models import Tenant, User, UserRole

DEFAULT_PASSWORD = "Demo@123456"

# Labels must match PostgreSQL pg_enum for userrole (legacy DBs mixed casing).
_PG_USERROLE_LABEL = {
    UserRole.SUPER_ADMIN: "SUPER_ADMIN",
    UserRole.COMPANY_ADMIN: "COMPANY_ADMIN",
    UserRole.SCRUM_MASTER: "SCRUM_MASTER",
    UserRole.PROJECT_MANAGER: "PROJECT_MANAGER",
    UserRole.PRODUCT_OWNER: "PRODUCT_OWNER",
    UserRole.DEVELOPER: "DEVELOPER",
    UserRole.TESTER: "TESTER",
    UserRole.CLIENT: "CLIENT",
}


def _pg_role_label(role: UserRole) -> str:
    return _PG_USERROLE_LABEL[role]

# (tenant_id, display_name_if_created)
TENANT_SEEDS = [
    (2, "Organization Two"),
    (3, "Organization Three"),
]


def _ensure_tenants(db) -> None:
    for tid, name in TENANT_SEEDS:
        if not db.query(Tenant).filter(Tenant.id == tid).first():
            db.add(Tenant(id=tid, name=name))
    db.commit()
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            conn.execute(
                text(
                    "SELECT setval("
                    "pg_get_serial_sequence('tenants','id'), "
                    "COALESCE((SELECT MAX(id) FROM tenants), 1))"
                )
            )


def _upsert_user(
    db,
    *,
    email: str,
    name: str,
    role: UserRole,
    tenant_id: int,
    team_name: str | None = None,
    password: str = DEFAULT_PASSWORD,
) -> None:
    """PostgreSQL native enums need pg_enum labels (e.g. PROJECT_MANAGER), not Python Enum member names."""
    pw = get_password_hash(password)
    email_l = email.lower()
    role_label = _pg_role_label(role)

    if engine.dialect.name == "postgresql":
        db.execute(
            text(
                """
                INSERT INTO users (
                    name, email, password, role, tenant_id, team_name,
                    is_super_admin, failed_login_attempts, created_at
                )
                VALUES (
                    :name, :email, :password, CAST(:role AS userrole), :tenant_id, :team_name,
                    false, 0, NOW()
                )
                ON CONFLICT (email) DO UPDATE SET
                    name = EXCLUDED.name,
                    password = EXCLUDED.password,
                    role = EXCLUDED.role,
                    tenant_id = EXCLUDED.tenant_id,
                    team_name = EXCLUDED.team_name,
                    is_super_admin = false
                """
            ),
            {
                "name": name,
                "email": email_l,
                "password": pw,
                "role": role_label,
                "tenant_id": tenant_id,
                "team_name": team_name,
            },
        )
        db.commit()
        return

    u = db.query(User).filter(User.email == email_l).first()
    if u:
        u.name = name
        u.role = role
        u.tenant_id = tenant_id
        u.team_name = team_name
        u.password = pw
        u.is_super_admin = False
        db.commit()
        return
    db.add(
        User(
            email=email_l,
            name=name,
            password=pw,
            role=role,
            tenant_id=tenant_id,
            team_name=team_name,
            is_super_admin=False,
        )
    )
    db.commit()


def seed_tenant_users(db, tenant_id: int) -> None:
    """Six users: 3 developers (Backend / Frontend / Testing teams) + PM + PO + SM."""
    tag = f"t{tenant_id}"
    defs = [
        (f"{tag}-backend-dev@seed.optima", f"Backend Developer ({tag})", UserRole.DEVELOPER, "BackendTeam"),
        (f"{tag}-frontend-dev@seed.optima", f"Frontend Developer ({tag})", UserRole.DEVELOPER, "Frontend"),
        (f"{tag}-testing-dev@seed.optima", f"Testing Team Developer ({tag})", UserRole.DEVELOPER, "TestingTeam"),
        (f"{tag}-pm@seed.optima", f"Project Manager ({tag})", UserRole.PROJECT_MANAGER, None),
        (f"{tag}-po@seed.optima", f"Product Owner ({tag})", UserRole.PRODUCT_OWNER, None),
        (f"{tag}-sm@seed.optima", f"Scrum Master ({tag})", UserRole.SCRUM_MASTER, None),
    ]
    for email, name, role, team in defs:
        _upsert_user(db, email=email, name=name, role=role, tenant_id=tenant_id, team_name=team)


def main() -> None:
    db = SessionLocal()
    try:
        _ensure_tenants(db)
        for tid, _ in TENANT_SEEDS:
            t = db.query(Tenant).filter(Tenant.id == tid).first()
            if not t:
                print(f"Skipping tenant {tid}: row missing after ensure.")
                continue
            seed_tenant_users(db, tid)
            print(f"Seeded users for tenant {tid} ({t.name}).")
        print(f"Done. Password for all: {DEFAULT_PASSWORD}")
    except Exception as e:
        db.rollback()
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    main()
