"""Temporary passwords and single-use password-reset links."""
import hashlib
import secrets
import string
from datetime import datetime, timedelta
from typing import Optional

from jose import JWTError, jwt
from sqlalchemy.orm import Session

import models
from security.security_config import security_config

RESET_LINK_MINUTES = 30
_PURPOSE = "password_reset"


def generate_temporary_password() -> str:
    """A random password that satisfies the password policy."""
    alphabet = string.ascii_letters + string.digits
    body = "".join(secrets.choice(alphabet) for _ in range(12))
    return (
        body
        + secrets.choice(string.ascii_uppercase)
        + secrets.choice(string.ascii_lowercase)
        + secrets.choice(string.digits)
        + secrets.choice("!@#$%&*")
    )


def _fingerprint(user: models.User) -> str:
    # Changes with the password, so a link stops working once it has been used.
    return hashlib.sha256(user.password.encode()).hexdigest()[:32]


def create_reset_token(user: models.User) -> str:
    return jwt.encode(
        {
            "purpose": _PURPOSE,
            "uid": user.id,
            "fp": _fingerprint(user),
            "exp": datetime.utcnow() + timedelta(minutes=RESET_LINK_MINUTES),
        },
        security_config.SECRET_KEY,
        algorithm=security_config.ALGORITHM,
    )


def user_from_reset_token(db: Session, token: str) -> Optional[models.User]:
    try:
        data = jwt.decode(token, security_config.SECRET_KEY, algorithms=[security_config.ALGORITHM])
    except JWTError:
        return None
    if data.get("purpose") != _PURPOSE:
        return None
    user = db.query(models.User).filter(models.User.id == data.get("uid")).first()
    if not user or not secrets.compare_digest(_fingerprint(user), str(data.get("fp"))):
        return None
    return user
