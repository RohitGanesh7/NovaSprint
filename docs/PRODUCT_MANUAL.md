# Avarta (OptimaZira) — Product Manual

**Version:** 1.0  
**Last updated:** July 2026  
**Product name:** Avarta Agile Hub  
**Repository:** OptimaZira

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Getting Started](#2-geting-started)
3. [User Roles & Permissions](#3-user-roles--permissions)
4. [Navigation Overview](#4-navigation-overview)
5. [Agile Workflow Guide](#5-agile-workflow-guide)
6. [Module Reference](#6-module-reference)
7. [AI Analysis](#7-ai-analysis)
8. [Quality Assurance & Bug Management](#8-quality-assurance--bug-management)
9. [Client Portal](#9-client-portal)
10. [Super Admin Guide](#10-super-admin-guide)
11. [Notifications](#11-notifications)
12. [Security & Account Management](#12-security--account-management)
13. [Reports & Analytics](#13-reports--analytics)
14. [Technical Reference](#14-technical-reference)
15. [Appendix](#15-appendix)

---

## 1. Introduction

### What is Avarta?

**Avarta** (built on the **OptimaZira** platform) is a multi-tenant Agile project management system designed for software delivery teams. It provides end-to-end support for the Scrum lifecycle — from project setup and backlog grooming through sprint execution, quality assurance, and stakeholder reporting.

### Who is it for?

| Audience | Purpose |
|----------|---------|
| **Company Admins** | Manage users, projects, and organizational settings |
| **Product Owners & Project Managers** | Define scope, approve stories, and track delivery |
| **Scrum Masters** | Plan sprints, manage backlog, and coordinate the team |
| **Developers** | Execute tasks, fix bugs, and track progress |
| **Testers (QA)** | Report, verify, and manage bugs |
| **Clients** | View read-only project progress and sprint status |
| **Platform Super Admins** | Provision and manage tenant organizations |

### Core Value

- **Structured Agile hierarchy:** Project → Epic → Feature → User Story → Sprint → Task
- **Governance built in:** Story approval workflow prevents unapproved work from entering sprints
- **Quality loop:** Integrated bug reporting, developer fixes, and tester verification
- **Multi-tenant isolation:** Each organization operates in its own secure workspace
- **AI-assisted onboarding:** Upload a PDF requirements document to auto-generate backlog artifacts

### Architecture at a Glance

```
┌─────────────────┐     REST / WebSocket     ┌─────────────────┐
│  React Frontend │ ◄──────────────────────► │  FastAPI Backend│
│  (Port 5011)    │                          │  (Port 5012)    │
└─────────────────┘                          └────────┬────────┘
                                                      │
                                             ┌────────▼────────┐
                                             │   PostgreSQL    │
                                             └─────────────────┘
                                                      │
                                             ┌────────▼────────┐
                                             │  OptGPT AI API  │
                                             │  (AI Analysis)  │
                                             └─────────────────┘
```

---

## 2. Getting Started

### Prerequisites

| Component | Requirement |
|-----------|-------------|
| Python | 3.10+ |
| Node.js | 20+ |
| Database | PostgreSQL |
| AI (optional) | OptGPT LLM service |
| Email (optional) | SMTP server for registration and password reset |

### Local Development Setup

**Backend:**

```bash
cd backend
pip install -r requirements.txt
# Configure backend/.env (see Technical Reference)
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

- API documentation: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

**Frontend:**

```bash
cd frontend
npm install --legacy-peer-deps
npm start
```

- Application: `http://localhost:3000`

### Docker Deployment

```bash
docker compose up -d
```

| Service | Port |
|---------|------|
| Frontend | 5011 |
| Backend | 5012 |

### First Login

On first startup, the system seeds default users if they do not exist:

| Email | Role |
|-------|------|
| `admin@example.com` | Company Admin |
| `developer@example.com` | Developer |
| `tester@example.com` | Tester |

A **Platform Super Admin** is also created from the `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` environment variables.

> **Note:** New users registered via the public registration page receive an auto-generated password by email.

### Registration

1. Navigate to `/register`
2. Enter name and email
3. A password is generated and sent to your email address
4. Log in at `/login` with your credentials

---

## 3. User Roles & Permissions

### Role Overview

| Role | Description |
|------|-------------|
| **Super Admin** | Platform-wide administrator; manages tenant organizations |
| **Company Admin** | Full tenant administrator; user management and Admin Guide access |
| **Project Manager** | Project coordination, team assignment, and delivery oversight |
| **Scrum Master** | Sprint planning, backlog management, and team facilitation |
| **Product Owner** | Backlog ownership, story creation, and approval authority |
| **Developer** | Task execution, deployment, and bug fixes |
| **Tester (QA)** | Bug reporting, verification, and test management |
| **Client** | Read-only access to assigned project dashboards |

### Permissions Matrix

| Capability | Super Admin | Company Admin | PM | Scrum Master | Product Owner | Developer | Tester | Client |
|------------|:-----------:|:-------------:|:--:|:------------:|:-------------:|:---------:|:------:|:------:|
| View Dashboard | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓* |
| Manage Projects | — | ✓ | ✓ | ✓ | ✓ | View | View | — |
| Delete Projects | — | ✓ | ✓ | — | ✓ | — | — | — |
| AI Analysis | — | ✓ | ✓ | ✓ | ✓ | — | — | — |
| Approve/Reject Stories | — | ✓ | ✓ | ✓ | ✓ | — | — | — |
| Sprint Backlog (write) | — | ✓ | ✓ | ✓ | — | — | — | — |
| Delete Sprints | — | ✓ | — | — | ✓ | — | — | — |
| Create/Edit Tasks | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| Manage Subtasks | — | ✓ | ✓ | ✓ | Lane-matched | Lane-matched | Lane-matched | — |
| View Bugs | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| Report/Edit/Verify Bugs | — | — | — | — | — | Fix only | ✓ | — |
| Delete Bug Records | — | — | — | — | — | — | ✓ | — |
| Delete General Records | — | ✓ | ✓ | — | ✓ | ✓ | — | — |
| Manage Users | — | ✓ | View | View | View | View | View | — |
| Delete Users | — | ✓ | — | — | — | — | — | — |
| Admin Guide | — | ✓ | — | — | — | — | — | — |
| Manage Organizations | ✓ | — | — | — | — | — | — | — |

*Client users see the Client Dashboard instead of the standard Dashboard.

### Data Visibility

- All tenant data is scoped by **organization (tenant)**
- Non-admin users see only projects they are assigned to as **project members**
- **Client** users see only projects where they are designated as the project client
- **Super Admins** operate at the platform level and cannot perform tenant-level mutations

---

## 4. Navigation Overview

### Tenant Workspace (Sidebar)

| Menu Item | Route | Visible To |
|-----------|-------|------------|
| Dashboard | `/dashboard` | All roles except Client |
| Projects | `/projects` | All roles except Client |
| Epics | `/projects` | All roles except Client |
| Features | `/features` | All roles except Client |
| User Stories | `/user-stories` | All roles except Client |
| Tasks | `/tasks` | All roles including Client |
| Sprints | `/sprints` | All roles including Client |
| Sprint Backlog | `/backlog` | All roles except Client |
| Bugs | `/bugs` | All roles except Client |
| Reports | `/reports` | All roles except Client |
| Users | `/users` | All roles except Client |
| Admin Guide | `/admin-guide` | Company Admin only |
| Client Dashboard | `/client-dashboard` | Client only |

### Super Admin Workspace

| Menu Item | Route |
|-----------|-------|
| Dashboard | `/super-admin` |
| Organizations | `/super-admin/organizations` |
| Create Company | `/super-admin/create-company` |

Super Admin users are automatically redirected to `/super-admin` and cannot access tenant workspace routes.

### Additional Routes

| Route | Description |
|-------|-------------|
| `/login` | Sign in |
| `/register` | Create account |
| `/profile` | User profile |
| `/projects/new` | Create project |
| `/tasks/new` | Create task |
| `/tasks/:id` | Task details |
| `/tasks/:id/edit` | Edit task |
| `/sprints/new` | Create sprint |
| `/sprints/:id` | Sprint detail |
| `/sprints/:id/board` | Kanban board |
| `/sprints/:id/burndown` | Burndown chart |
| `/sprint-planning/:sprintId` | Sprint planning view |
| `/bugs/dev` | Developer bug view |
| `/bugs/tester` | Tester bug view |

---

## 5. Agile Workflow Guide

Avarta follows a structured eight-step workflow from project initiation to reporting.

### The Golden Flow

```
Project → Epic → Feature → User Story → Sprint → Task → QA/Bugs → Reports
```

### Step 1: Project Initiation

**Who:** Company Admin, Project Manager  
**Where:** Projects (`/projects`)

1. Create a new project with title, description, start/end dates
2. Assign a **client** (client-role user) for stakeholder visibility
3. Add **project members** individually or assign **Teams** (teams expand into members)
4. Configure environment URLs (Dev, UAT) and Git repository links
5. Upload lifecycle documents:
   - Requirements document
   - Analysis output and questions
   - Design documents (SAD, ERD, etc.)

> A project is the container for all work. Without a project, no epics, stories, or tasks can exist.

### Step 2: Epics & Hierarchy

**Who:** Admin, Project Manager, Product Owner  
**Where:** Epics (`/epics`), Features (`/features`)

1. Create **Epics** — large initiatives (e.g., "Authentication System")
2. Create **Features** under epics (e.g., "Social Login", "Password Reset")
3. Link features to their parent epic and project

This establishes the structural skeleton of the product.

### Step 3: Product Backlog

**Who:** Product Owner, Admin, Project Manager  
**Where:** User Stories (`/user-stories`)

1. Create **User Stories** with title, description, acceptance criteria, and story points
2. Link each story to an Epic and/or Feature
3. Submit stories for approval

**Approval workflow:**

| Status | Meaning |
|--------|---------|
| `pending` | Awaiting review |
| `approved` | Ready for sprint scheduling |
| `rejected` | Returned for revision |

> Only **approved** stories can be added to a sprint backlog. This prevents scope creep.

### Step 4: Sprint Planning

**Who:** Scrum Master, Project Manager  
**Where:** Sprints (`/sprints`), Sprint Backlog (`/backlog`)

1. Create a **Sprint** with name, start date, end date, and goal
2. Sprint statuses: `planning` → `active` → `completed`
3. Move approved user stories into the **Sprint Backlog**
4. Optionally add existing tasks and bug-fix items to the sprint

Use **Sprint Planning** (`/sprint-planning/:sprintId`) for the planning ceremony view.

### Step 5: Daily Tasking

**Who:** Developers  
**Where:** Tasks (`/tasks`), Sprint Board (`/sprints/:id/board`)

1. Developers break user stories into **Tasks**
2. Assign tasks to team members
3. Use **Subtasks** for granular progress tracking on complex work
4. Move tasks through the status workflow (see below)

**Task Status Flow:**

```
todo → in_progress → deployment → ready_for_testing → testing → production → completed
                              ↘ testing_failed ↗              ↘ bug_reported
```

| Status | Description |
|--------|-------------|
| `todo` | Not yet started |
| `in_progress` | Actively being worked on |
| `deployment` | Deployed to a test environment |
| `ready_for_testing` | Handed off to QA |
| `testing` | Under QA review |
| `testing_failed` | Failed QA; returned to development |
| `production` | Deployed to production |
| `bug_reported` | A bug was found during testing |
| `completed` | Done |

**Task Types:** `development`, `testing`, `bug_fix`

### Step 6: Quality Assurance

**Who:** Testers  
**Where:** Bugs (`/bugs`), Tester Bugs (`/bugs/tester`)

1. Testers report **Bugs** against tasks or projects
2. Each bug includes title, severity, steps to reproduce, and attachments
3. Bugs appear in a high-density flat view for cross-project visibility
4. Testers can bulk-upload bugs via Excel sheet

### Step 7: Bug Verification

**Who:** Developers and Testers  
**Where:** Dev Bugs (`/bugs/dev`), Tester Bugs (`/bugs/tester`)

1. Developer marks a bug as **Fixed** and adds dev comments
2. Tester **Verifies** (closes) or **Reopens** the bug
3. The cycle repeats until the bug is verified closed

**Bug Permissions by Role:**

| Role | Permissions |
|------|-------------|
| Company Admin | View |
| Project Manager | View |
| Product Owner | View |
| Scrum Master | View |
| Developer | View, fix, start work, add dev comments |
| Tester (QA) | Create, view, edit, delete, upload, verify |

### Step 8: Reporting & Analytics

**Who:** All team roles  
**Where:** Reports (`/reports`)

1. View project-wide bug summaries by status, severity, and priority
2. Export results to Excel for stakeholder meetings
3. Use Sprint Burndown (`/sprints/:id/burndown`) for sprint-level progress tracking

---

## 6. Module Reference

### Projects

**Route:** `/projects`

The central hub for project management.

| Action | Description |
|--------|-------------|
| Create project | Set title, dates, client, environment URLs, Git links |
| Edit project | Update details, members, and teams |
| Upload documents | Attach requirements, analysis, and design files |
| Project overview | View project summary and statistics |
| AI Analysis | Upload a PDF BRD to auto-generate backlog (see Section 7) |
| Delete project | Remove project (Admin, PM, PO only) |

**Project fields:**

- Title, description, start/end dates, status
- Owner, client, tenant
- Dev URL, UAT URL
- Git links (frontend, middle tier, database)
- Document attachments (requirements, analysis, design)

### Epics

**Route:** `/epics`

Large bodies of work that group related features. Each epic belongs to a project.

### Features

**Route:** `/features`

Functional capabilities within an epic. Features link to epics and projects.

### User Stories

**Route:** `/user-stories`

Detailed requirements written from the user's perspective.

| Field | Description |
|-------|-------------|
| Title | Short summary |
| Description | Detailed explanation |
| Acceptance criteria | Conditions of satisfaction |
| Story points | Effort estimate |
| Status | pending / approved / rejected |
| Epic / Feature | Parent hierarchy links |

**Actions:** Create, edit, approve, reject

### Sprint Backlog

**Route:** `/backlog`

Manage what goes into each sprint:

- Add/remove approved user stories
- Add/remove tasks
- Add/remove bug-fix items
- View available (unscheduled) stories and tasks

### Sprints

**Route:** `/sprints`

| View | Route | Description |
|------|-------|-------------|
| Sprint list | `/sprints` | All sprints with status filters |
| Sprint detail | `/sprints/:id` | Overview, tasks, and bugs in sprint |
| Sprint board | `/sprints/:id/board` | Kanban-style task board |
| Burndown | `/sprints/:id/burndown` | Sprint burndown chart |
| Sprint planning | `/sprint-planning/:sprintId` | Planning ceremony interface |

**Sprint lifecycle:** Create → Start (planning → active) → Complete (active → completed)

### Tasks

**Route:** `/tasks`

| Action | Description |
|--------|-------------|
| Create task | Link to user story, assign, set type and priority |
| View details | Comments, activity log, subtasks, status history |
| Edit task | Update fields, reassign, change status |
| Add comments | Team discussion on the task |
| Manage subtasks | Break work into smaller pieces |

### Teams

Teams are named groups of users that can be assigned to projects. When a team is assigned to a project, all team members become project members.

**Managed via:** Users page and project team picker

### Users

**Route:** `/users`

| Action | Who Can Perform |
|--------|-----------------|
| View users | All tenant roles |
| Create user | Company Admin |
| Edit user | Company Admin |
| Delete user | Company Admin |
| Unlock account | Company Admin |

---

## 7. AI Analysis

Avarta includes an AI-powered requirements analysis feature that converts PDF Business Requirements Documents (BRDs) into structured Agile artifacts.

### Who Can Use It

Company Admin, Project Manager, Scrum Master, Product Owner

### How It Works

1. Open a project on the **Projects** page
2. Click **AI Analysis** to open the analysis modal
3. Upload a **PDF** requirements document (drag-and-drop or file picker)
4. Click **Analyze** — the system runs a multi-step pipeline:

| Step | Description |
|------|-------------|
| 1. PDF Parsing | Extract text from the uploaded document |
| 2. Text Chunking | Split content into processable segments |
| 3. Requirement Extraction | AI identifies epics, features, and user stories |
| 4. Sprint Planning | AI generates a suggested sprint plan |
| 5. Test Case Generation | AI creates test cases per user story |
| 6. Test Strategy | AI builds an overall test strategy |
| 7. Finalization | Results compiled for review |

5. Review results in tabbed views:
   - **Backlog** — Epics, features, and user stories (expandable hierarchy)
   - **Sprint Plan** — Suggested sprint assignments
   - **Test Cases** — Generated test cases per story
   - **Test Strategy** — Overall testing approach

6. Click **Create** to commit approved artifacts to the database
   - Epics, features, and user stories are created in the project
   - Stories are auto-approved and ready for sprint scheduling

### Requirements

- PDF file format only
- OptGPT LLM service must be configured and reachable (see environment variables)
- Analysis may take several minutes for large documents

### Standalone AI Tool

A separate Streamlit demo application is available at `backend/ai_agent/streamlit_app.py` for development and testing purposes. This is independent of the main Avarta application.

---

## 8. Quality Assurance & Bug Management

### Bug Lifecycle

```
Reported → In Progress (Dev) → Fixed → Verified (QA) → Closed
                                    ↘ Reopened ↗
```

### Reporting a Bug (Tester)

1. Navigate to **Bugs** or **Tester Bugs**
2. Create a new bug with:
   - Title and description
   - Severity and priority
   - Steps to reproduce
   - Attachments (screenshots, logs)
   - Link to related task/project
3. Submit the bug

### Fixing a Bug (Developer)

1. Navigate to **Dev Bugs** (`/bugs/dev`)
2. Start work on the bug
3. Add dev comments explaining the fix
4. Mark the bug as **Fixed**

### Verifying a Bug (Tester)

1. Navigate to **Tester Bugs** (`/bugs/tester`)
2. Review the developer's fix
3. **Verify** (close) if fixed, or **Reopen** if the issue persists

### Bulk Bug Upload

Testers can upload bugs in bulk using an Excel sheet template via the bug upload feature.

### Bug Reports

Download project-level bug reports from the Reports page or bug module for stakeholder review.

---

## 9. Client Portal

### Client Dashboard

**Route:** `/client-dashboard`  
**Role:** Client

Clients assigned to projects can:

- View their assigned projects
- See sprint counts and progress
- Monitor task status across sprints
- Access a read-only view of project delivery

Clients do **not** have access to the standard team dashboard, backlog management, or bug operations.

### Feedback

The platform supports client feedback (rating and message) per project and sprint. Feedback API endpoints are available; some feedback UI routes may be disabled in the current release.

---

## 10. Super Admin Guide

### Overview

**Route:** `/super-admin`

Platform Super Admins manage the multi-tenant infrastructure. They operate in a separate workspace from tenant users.

### Dashboard

View platform-wide metrics:

- Total tenant organizations
- Total projects across all tenants
- Total tasks and activity charts

### Organizations

**Route:** `/super-admin/organizations`

- List all tenant organizations
- View organization details
- Manage tenant status

### Create Company

**Route:** `/super-admin/create-company`

Provision a new tenant organization:

1. Enter company/organization name
2. Create the initial Company Admin user (name, email)
3. The new tenant receives its own isolated workspace

### Restrictions

- Super Admins cannot access tenant workspace routes (projects, tasks, sprints, etc.)
- Super Admins cannot perform tenant-level data mutations
- Super Admin accounts are bootstrapped from environment variables on first startup

---

## 11. Notifications

### In-App Notifications

Avarta provides real-time in-app notifications delivered via WebSocket (`/notifications/ws`).

### Notification Types

| Category | Events |
|----------|--------|
| **Tasks** | Assigned, updated, completed, ready for testing, testing failed, test completed, in production |
| **Bugs** | Reported, fixed, ready for testing, testing failed, test completed, in production |
| **Sprints** | Started, ending soon, completed |
| **Stories** | Approved, rejected |
| **General** | Comment added, mention, feedback received, deadline approaching, project created |

### Notification Center

- View all notifications from the header notification bell
- Mark individual notifications as read
- Clear all notifications
- Unread count badge displayed in real time

---

## 12. Security & Account Management

### Authentication

- **JWT-based** authentication with configurable token expiry
- **Single active session** per user — signing in elsewhere ends the previous session
- **Account lockout** after repeated failed login attempts
- **Password policy** enforced on registration and password changes

### Password Management

- Public registration generates a secure password sent via email
- Forgot password flow sends a reset link to the registered email
- Company Admins can unlock locked accounts

### Session Security

If your account is signed in from another device, you will see a **Session Ended** modal and must sign in again.

### Rate Limiting

API endpoints are protected by rate limiting to prevent abuse.

### File Validation

Uploaded files (project documents, bug attachments) are validated for type and content using server-side checks.

### Security Headers

The backend applies security headers middleware (CORS, TrustedHost, etc.) for production hardening.

---

## 13. Reports & Analytics

### Reports Page

**Route:** `/reports`

- Bug summaries filtered by project, status, severity, and priority
- Export to **Excel** for stakeholder meetings
- Dashboard-level statistics on the main Dashboard page

### Sprint Burndown

**Route:** `/sprints/:id/burndown`

Visual chart showing remaining work over the sprint duration.

### Project Reports

Individual project reports available from the project detail view, including member lists and progress statistics.

---

## 14. Technical Reference

### Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, React Router 7, Tailwind CSS, Axios, Recharts |
| Backend | Python 3.10, FastAPI, SQLAlchemy, Pydantic, Uvicorn |
| Database | PostgreSQL |
| Auth | JWT (python-jose), bcrypt |
| Real-time | WebSocket notifications |
| AI | OptGPT LLM API, PyMuPDF |
| Email | SMTP (Office365 default) |
| DevOps | Docker, GitHub Actions CI/CD |

### Environment Variables

#### Backend (`backend/.env`)

| Variable | Purpose |
|----------|---------|
| `SECRET_KEY` | JWT signing key (required) |
| `DATABASE_URL` | PostgreSQL connection string |
| `DB_POOL_SIZE` | Connection pool size |
| `DB_MAX_OVERFLOW` | Max overflow connections |
| `DB_POOL_TIMEOUT` | Pool wait timeout (seconds) |
| `DB_POOL_RECYCLE` | Connection recycle interval |
| `ALGORITHM` | JWT algorithm (default: HS256) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime |
| `DEBUG` | Debug mode flag |
| `ENVIRONMENT` | Environment name |
| `ALLOWED_HOSTS` | Trusted host middleware |
| `SMTP_HOST` | Mail server host |
| `SMTP_PORT` | Mail server port |
| `SMTP_MAIL` | Sender email address |
| `EMAIL_HOST_PASSWORD` | SMTP password |
| `APP_URL` | Frontend base URL (for email links) |
| `SUPER_ADMIN_EMAIL` | Platform super admin bootstrap email |
| `SUPER_ADMIN_PASSWORD` | Platform super admin bootstrap password |
| `OPTGPT_API_URL` | OptGPT LLM API base URL |
| `OPTGPT_MODEL_NAME` | LLM model identifier |
| `OPTGPT_MAX_RETRIES` | LLM retry count |
| `OPTGPT_RETRY_BASE_SEC` | Retry backoff base (seconds) |
| `OPTGPT_MAX_CONCURRENT` | Max concurrent LLM calls |
| `OPTGPT_MAX_TEST_STORIES` | Cap on stories for test generation |
| `OPTGPT_TEST_CONCURRENCY` | Test generation concurrency |
| `OPTGPT_TEST_BATCH_SIZE` | Batch size for test generation |

#### Frontend

| Variable | Purpose |
|----------|---------|
| `REACT_APP_API_URL` | Backend API base URL (production) |
| `REACT_APP_WS_URL` | WebSocket base URL for notifications |

### API Documentation

Interactive API documentation is auto-generated by FastAPI:

| URL | Format |
|-----|--------|
| `/docs` | Swagger UI |
| `/redoc` | ReDoc |

### Key API Route Groups

| Prefix | Description |
|--------|-------------|
| `/auth` | Authentication, registration, user management |
| `/projects` | Project CRUD, documents, members |
| `/teams` | Team management |
| `/epics` | Epic CRUD |
| `/features` | Feature CRUD |
| `/user-stories` | User story CRUD, approve/reject |
| `/product-backlog` | Product backlog management |
| `/sprints` | Sprint CRUD, board, start/complete |
| `/sprint-backlog` | Sprint backlog items |
| `/tasks` | Task CRUD, comments |
| `/subtasks` | Subtask CRUD |
| `/bugs` | Bug CRUD, status, reports, attachments |
| `/activity` | Activity logs |
| `/notifications` | Notifications + WebSocket |
| `/client` | Client dashboard, feedback |
| `/super-admin` | Platform administration |
| `/ai` | AI analysis and artifact creation |
| `/uploads` | Static file serving |

### Database Utilities

| Script | Purpose |
|--------|---------|
| `ensure_super_admin.py` | Bootstrap super admin and default tenant |
| `db_migrate.py` | Database migration helper |
| `db_clear_prod.py` | Clear production data (use with caution) |
| `reset_sequences.py` | Reset PostgreSQL sequences |
| `backup_testdb.py` | Backup test database |
| `seed_tenant_demo_users.py` | Seed demo users for a tenant |

---

## 15. Appendix

### Entity Relationship Diagram

```
Tenant
  ├── Users
  ├── Teams ── TeamMembers
  └── Projects
        ├── ProjectMembers
        ├── ProjectTeams
        ├── Epics
        │     └── Features
        │           └── UserStories
        ├── Sprints
        │     ├── SprintBacklog (UserStories)
        │     └── Tasks
        │           └── SubTasks
        ├── Tasks (linked to UserStories & Sprints)
        ├── Comments (Bugs)
        ├── Feedbacks
        └── ActivityLogs

User
  ├── Notifications
  ├── Assigned Tasks
  └── Project Memberships
```

### Task Status Reference

| Status | Label | Typical Owner |
|--------|-------|---------------|
| `todo` | To Do | Developer |
| `in_progress` | In Progress | Developer |
| `deployment` | Deployment | Developer |
| `ready_for_testing` | Ready for Testing | Developer → Tester |
| `testing` | Testing | Tester |
| `testing_failed` | Testing Failed | Tester → Developer |
| `production` | Production | Developer |
| `bug_reported` | Bug Reported | Tester |
| `completed` | Completed | — |

### Backlog Status Reference

| Status | Meaning |
|--------|---------|
| `pending` | Awaiting approval |
| `approved` | Ready for sprint |
| `rejected` | Needs revision |

### Existing Documentation

| Document | Location |
|----------|----------|
| User Manual | `docs/USER_MANUAL.md` |
| This Product Manual | `docs/PRODUCT_MANUAL.md` |
| In-App Admin Guide | `/admin-guide` (Company Admin) |
| Workflow Guide (PDF) | `backend/docs/COMPLETE_WORKFLOW_GUIDE.md.pdf` |
| Database Documentation (PDF) | `frontend/src/components/database_documentation.md.pdf` |
| API Documentation | `/docs` (Swagger), `/redoc` (ReDoc) |

### Support

For additional help:

1. Review the **Admin Guide** in the application (`/admin-guide`)
2. Consult the API documentation at `/docs`
3. Contact your system administrator or platform support team

---

*© 2026 Avarta / OptimaZira. All rights reserved.*
