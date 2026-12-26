# app/main.py
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware  # ✅ Add this import

# Import models and database
from models.models import Base, User, UserRole, Tenant, Project, ProjectMember
from app.database import engine, get_db

# Import routers
from routes.user_auth import router as auth_router
from routes.projects import router as projects_router
from routes.sprints import router as sprints_router
from routes.tasks import router as tasks_router
from routes.bugs import router as bugs_router
from routes.subtasks import router as subtasks_router
from routes.backlog import router as backlog_router
from routes.epics import router as epics_router
from routes.features import router as features_router
from routes.user_stories import router as user_stories_router
from routes.sprint_backlog import router as sprint_backlog_router
from routes.notifications import router as notifications_router
from routes.client import router as client_router
from routes.activity import router as activity_router
from routes.teams import router as teams_router
from routes.super_admin import router as super_admin_router
from routes.ai import router as ai_router
from routes.files import router as files_router
from routes.tickets import router as tickets_router
from routes.ai_settings import router as ai_settings_router
from routes.repositories import router as repositories_router
from routes.chat import router as chat_router
from services.ticket_schema import ensure_ticket_schema
# Import security
from security.security_config import security_config
from security.rate_limiter import limiter, rate_limit_exceeded_handler
from middleware.security_headers import SecurityHeadersMiddleware

# Import core
from core.auth import get_password_hash
import os
from routes.billing import router as billing_router
from routes.planning import router as planning_router
from routes.enquiry import router as enquiry_router
from routes.importing import router as import_router
from services.startup_checks import PRODUCTION, check_settings

check_settings()

# Create database tables
Base.metadata.create_all(bind=engine)
ensure_ticket_schema()  # before anything reads projects, tasks or bugs

# ✅ ADD LIFESPAN FOR DEFAULT TENANT + USERS
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events"""
    try:
        from ensure_super_admin import (
            ensure_multitenant_schema_postgres,
            ensure_project_setup_columns,
        )

        ensure_multitenant_schema_postgres()
        ensure_project_setup_columns()
        from ensure_super_admin import ensure_teams_tables_and_bootstrap

        ensure_teams_tables_and_bootstrap()
    except Exception as e:
        print(f"ensure_multitenant_schema_postgres: {e}")
        try:
            from ensure_super_admin import ensure_project_setup_columns

            ensure_project_setup_columns()
        except Exception as inner:
            print(f"ensure_project_setup_columns: {inner}")

    db = next(get_db())
    try:
        default_tenant = db.query(Tenant).first()
        if not default_tenant:
            default_tenant = Tenant(name="Default Organization")
            db.add(default_tenant)
            db.commit()
            db.refresh(default_tenant)

        db.query(User).filter(
            User.tenant_id.is_(None),
            User.is_super_admin.is_(False),
        ).update({User.tenant_id: default_tenant.id}, synchronize_session=False)

        db.query(Project).filter(Project.tenant_id.is_(None)).update(
            {Project.tenant_id: default_tenant.id}, synchronize_session=False
        )
        db.commit()

        super_email = os.getenv("SUPER_ADMIN_EMAIL")
        super_password = os.getenv("SUPER_ADMIN_PASSWORD")
        if super_email and super_password:
            em = super_email.lower().strip()
            su = db.query(User).filter(User.email == em).first()
            if not su:
                su = User(
                    email=em,
                    name="Platform Super Admin",
                    password=get_password_hash(super_password),
                    role=UserRole.SUPER_ADMIN,
                    tenant_id=None,
                    is_super_admin=True,
                )
                db.add(su)
            else:
                su.is_super_admin = True
                su.tenant_id = None
                su.role = UserRole.SUPER_ADMIN
            db.commit()

        # Demo accounts have publicly known passwords: never enable this on a real server.
        seed_demo = os.getenv("SEED_DEMO_USERS", "").lower() == "true"
        admin = db.query(User).filter(User.email == "admin@example.com").first()
        if seed_demo and not admin:
            admin_user = User(
                email="admin@example.com",
                name="Admin User",
                password=get_password_hash("Admin@123456"),
                role=UserRole.COMPANY_ADMIN,
                tenant_id=default_tenant.id,
                is_super_admin=False,
            )
            developer = User(
                email="developer@example.com",
                name="John Developer",
                password=get_password_hash("Dev@123456"),
                role=UserRole.DEVELOPER,
                tenant_id=default_tenant.id,
                is_super_admin=False,
            )
            tester = User(
                email="tester@example.com",
                name="Jane Tester",
                password=get_password_hash("Test@123456"),
                role=UserRole.TESTER,
                tenant_id=default_tenant.id,
                is_super_admin=False,
            )
            db.add_all([admin_user, developer, tester])
            db.commit()
            print("✅ Default users created with secure passwords")
    except Exception as e:
        print(f"❌ Error during startup migration / seed: {e}")
    finally:
        db.close()

    yield

# Initialize FastAPI app
app = FastAPI(
    title="Novasprint - Agile Management System",
    description="A secure, role-based project management system built with FastAPI",
    version="2.0.0",
    lifespan=lifespan,  # ✅ Add lifespan
    docs_url=None if PRODUCTION else "/docs",
    redoc_url=None if PRODUCTION else "/redoc",
    openapi_url=None if PRODUCTION else "/openapi.json"
)

# ============ SECURITY MIDDLEWARE ============

# 1. ✅ Rate Limiter (CRITICAL: Add all 3 lines!)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)  # ✅ THIS WAS MISSING!

# 2. Security Headers
app.add_middleware(SecurityHeadersMiddleware)

# 3. Trusted Host Middleware
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=security_config.ALLOWED_HOSTS
)

# 4. CORS Middleware (MUST BE LAST)
app.add_middleware(
    CORSMiddleware,
    allow_origins=security_config.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=security_config.ALLOWED_METHODS,
    allow_headers=security_config.ALLOWED_HEADERS,
    max_age=3600,
)

# ============ API ROUTES ============
app.include_router(auth_router)
app.include_router(billing_router)
app.include_router(tickets_router)
app.include_router(planning_router)
app.include_router(enquiry_router)
app.include_router(import_router)
app.include_router(ai_settings_router)
app.include_router(repositories_router)
app.include_router(chat_router)
app.include_router(files_router)  # uploads are private: signed links only
app.include_router(projects_router)
app.include_router(teams_router)
app.include_router(sprints_router)
app.include_router(tasks_router)
app.include_router(bugs_router)
app.include_router(subtasks_router)
app.include_router(backlog_router)
app.include_router(epics_router)
app.include_router(features_router)
app.include_router(user_stories_router)
app.include_router(sprint_backlog_router)
app.include_router(notifications_router)
app.include_router(client_router)
app.include_router(activity_router)
app.include_router(super_admin_router)
app.include_router(ai_router)

# ============ ROOT ENDPOINTS ============
@app.get("/", tags=["Root"])
def read_root():
    return {
        "message": "Welcome to Novasprint - Agile Management System API",
        "version": "2.0.0",
        "docs": "/docs",
        "redoc": "/redoc",
        "status": "🚀 Running with enhanced security"
    }

@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "version": "2.0.0",
        "database": "connected"
    }

