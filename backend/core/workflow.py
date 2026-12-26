"""Board rules: which statuses count as finished, and who may move work where."""
from fastapi import HTTPException

import models
from core.auth import effective_user_role
from core.tenant_scope import reject_platform_super_admin

DONE_TASK_STATUSES = (models.TaskStatus.COMPLETED, models.TaskStatus.PRODUCTION)

_R = models.UserRole

# Mirrors the rules shown on the sprint board. Statuses not listed are open to
# everyone who can move work; testers are limited further below.
_RESTRICTED = {
    "testing": {_R.TESTER, _R.COMPANY_ADMIN, _R.SCRUM_MASTER, _R.PROJECT_MANAGER, _R.PRODUCT_OWNER},
    "testing_failed": {_R.TESTER, _R.COMPANY_ADMIN},
    "completed": {_R.TESTER, _R.COMPANY_ADMIN, _R.SCRUM_MASTER, _R.PROJECT_MANAGER, _R.PRODUCT_OWNER},
    "production": {_R.TESTER, _R.COMPANY_ADMIN, _R.SCRUM_MASTER, _R.PROJECT_MANAGER},
}
_TESTER_ALLOWED = {"testing", "testing_failed", "completed", "production"}


def _key(status) -> str:
    return str(getattr(status, "value", status))


def is_done(status) -> bool:
    return _key(status) in {s.value for s in DONE_TASK_STATUSES}


def check_status_change(user: models.User, old_status, new_status) -> None:
    """Raise 403 unless this user's role may move work into new_status."""
    reject_platform_super_admin(user)
    old, new = _key(old_status), _key(new_status)
    if old == new:
        return
    role = effective_user_role(user)
    label = new.replace("_", " ")
    if role is None or role == _R.CLIENT:
        raise HTTPException(status_code=403, detail="Your role cannot move work on the board")
    if role == _R.TESTER and new not in _TESTER_ALLOWED:
        raise HTTPException(
            status_code=403,
            detail="Testers can only move items to Testing, Testing Failed, Completed, or Production",
        )
    if new in _RESTRICTED and role not in _RESTRICTED[new]:
        raise HTTPException(status_code=403, detail=f"Your role cannot move items to {label}")
