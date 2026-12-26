"""Upload a Jira export or an Excel sheet: first a preview, then the import."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy.orm import Session

import models
from app.database import get_db
from core.auth import effective_user_role, get_current_user
from core.tenant_scope import get_project_for_user
from security.rate_limiter import limiter
from services import importer

router = APIRouter(prefix="/import", tags=["Import"])

ROLES = (models.UserRole.COMPANY_ADMIN, models.UserRole.PROJECT_MANAGER, models.UserRole.SCRUM_MASTER)


@router.post("/tickets")
@limiter.limit("20/minute")
def import_tickets(request: Request, project_id: int = Form(...), save: bool = Form(False),
                   file: UploadFile = File(...), db: Session = Depends(get_db),
                   current_user: models.User = Depends(get_current_user)):
    """Without `save` nothing is changed: the answer shows what would happen."""
    if effective_user_role(current_user) not in ROLES:
        raise HTTPException(status_code=403, detail="Only an admin, project manager or scrum master can import")
    project = get_project_for_user(db, current_user, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        headings, rows = importer.read_table(file.filename or "", file.file.read(importer.MAX_BYTES + 1))
        tickets, notes = importer.parse(headings, rows)
        result = importer.run(db, current_user, project, tickets, save)
    except importer.ImportProblem as problem:
        raise HTTPException(status_code=400, detail=str(problem))
    return {**notes, **result, "rows": len(rows), "saved": save}
