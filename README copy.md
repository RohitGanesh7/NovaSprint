# OptimaZira

**Novasprint Agile Hub** — a multi-tenant Agile project management platform for software delivery teams.

## Overview

OptimaZira powers **Novasprint**, an end-to-end Scrum management system covering projects, epics, features, user stories, sprints, tasks, QA/bug tracking, and AI-assisted requirements analysis.

## Quick Start

```bash
# Backend
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Frontend
cd frontend
npm install --legacy-peer-deps
npm start
```

Or with Docker:

```bash
docker compose up -d
# Frontend: http://localhost:5011
# Backend:  http://localhost:5012
```

## Configuration

Copy `backend/.env.example` to `backend/.env` and fill it in. `APP_URL` must be the address people use to open the app, because password-reset links point there. Accounts are invite only. Demo accounts are created only when `SEED_DEMO_USERS=true`.

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
# The database is wiped on every run. Its name must contain "test".
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/avarta_test pytest tests
```

## Documentation

| Document | Description |
|----------|-------------|
| [**User Manual**](docs/USER_MANUAL.md) | Step-by-step guide for daily users |
| [**Product Manual**](docs/PRODUCT_MANUAL.md) | Full product reference including technical details |
| [Workflow Guide (PDF)](backend/docs/COMPLETE_WORKFLOW_GUIDE.md.pdf) | Step-by-step workflow reference |
| [API Docs](http://localhost:8000/docs) | Interactive Swagger documentation (when backend is running) |

## Tech Stack

- **Frontend:** React 19, Tailwind CSS, React Router
- **Backend:** Python, FastAPI, SQLAlchemy
- **Database:** PostgreSQL
- **AI:** OptGPT LLM integration for PDF requirements analysis

## License

Proprietary. All rights reserved.
