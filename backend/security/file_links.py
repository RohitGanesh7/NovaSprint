"""Time-limited signed links for uploaded files.

Uploads are private. The API adds a signature to a file's link only when it returns
the record to someone allowed to see it, and /uploads refuses links without one.
"""
import hashlib
import hmac
import time
from typing import Optional

from security.security_config import security_config

LINK_LIFETIME_SECONDS = 12 * 60 * 60
_PREFIX = "/uploads/"


def _signature(path: str, expires: int) -> str:
    message = f"upload-link:{path}:{expires}".encode()
    return hmac.new(security_config.SECRET_KEY.encode(), message, hashlib.sha256).hexdigest()


def strip_link(path: Optional[str]) -> Optional[str]:
    """The stored path, without any signature a client sent back to us."""
    return path.split("?", 1)[0] if path else path


def sign_link(path: Optional[str]) -> Optional[str]:
    if not path or not path.startswith(_PREFIX):
        return path
    path = strip_link(path)
    expires = int(time.time()) + LINK_LIFETIME_SECONDS
    return f"{path}?expires={expires}&signature={_signature(path, expires)}"


def link_is_valid(path: str, expires: int, signature: str) -> bool:
    if expires < time.time():
        return False
    return hmac.compare_digest(_signature(path, expires).encode(), signature.encode())
