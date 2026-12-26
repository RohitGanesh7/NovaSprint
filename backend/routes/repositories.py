"""A Company Admin connects each project to the GitHub repository the coding agent works on."""
import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from services.billing import require_feature
from app.database import get_db
from core.auth import effective_user_role, get_current_user
from core.tenant_scope import filter_projects_query, get_project_for_user
from services import ai_settings, github

router = APIRouter(prefix="/repositories", tags=["Repositories"])


class RepositoryIn(BaseModel):
    repo: str = Field(..., max_length=200)
    token: Optional[str] = Field(None, max_length=300)  # leave empty to keep the saved one
    base_branch: str = Field("", max_length=200)
    auto_start: bool = False


def _company_admin(current_user: models.User = Depends(get_current_user)) -> models.User:
    if effective_user_role(current_user) != models.UserRole.COMPANY_ADMIN:
        raise HTTPException(status_code=403, detail="Only the Company Admin can connect repositories")
    return current_user


def _project(db, user, project_id):
    project = get_project_for_user(db, user, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


def _public(project, link):
    return {"project_id": project.id, "project": project.title,
            "repo": link.repo if link else "", "base_branch": (link.base_branch or "") if link else "",
            "auto_start": bool(link and link.auto_start), "connected": bool(link)}


@router.get("")
def list_repositories(db: Session = Depends(get_db), current_user: models.User = Depends(_company_admin)):
    projects = filter_projects_query(db, db.query(models.Project), current_user).order_by(models.Project.title)
    return [_public(p, db.get(models.ProjectRepository, p.id)) for p in projects]


@router.put("/{project_id}")
def save_repository(project_id: int, body: RepositoryIn, db: Session = Depends(get_db),
                    current_user: models.User = Depends(_company_admin)):
    require_feature(db, current_user.tenant_id, "ai")
    project = _project(db, current_user, project_id)
    name = re.sub(r"^https://github\.com/|\.git$|/$", "", body.repo.strip())
    if not re.fullmatch(r"[A-Za-z0-9-]+/[A-Za-z0-9_.-]+", name) or name.endswith(("/.", "/..")):
        raise HTTPException(status_code=400, detail="Enter the repository as owner/name")
    branch = body.base_branch.strip()
    if branch and (not re.fullmatch(r"[A-Za-z0-9_./-]+", branch) or ".." in branch):
        raise HTTPException(status_code=400, detail="That branch name is not valid")
    link = db.get(models.ProjectRepository, project.id)
    token = (body.token or "").strip()
    if not token:
        if not link or link.repo != name:
            raise HTTPException(status_code=400, detail="Enter a GitHub token for this repository")
        token = ai_settings.decrypt(link.token)
    try:
        info = github.Repo(name, token).info()
    except github.GitHubError as error:
        raise HTTPException(status_code=400, detail=str(error))
    if not (info.get("permissions") or {}).get("push"):
        raise HTTPException(status_code=400, detail="The token cannot write to this repository")
    if not link:
        link = models.ProjectRepository(project_id=project.id)
        db.add(link)
    link.repo, link.token, link.base_branch, link.auto_start = name, ai_settings.encrypt(token), branch or None, body.auto_start
    db.commit()
    return _public(project, link)


@router.delete("/{project_id}")
def disconnect_repository(project_id: int, db: Session = Depends(get_db),
                          current_user: models.User = Depends(_company_admin)):
    project = _project(db, current_user, project_id)
    db.query(models.ProjectRepository).filter_by(project_id=project.id).delete()
    db.commit()
    return _public(project, None)
