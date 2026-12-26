from pathlib import Path

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from security.file_links import link_is_valid

router = APIRouter(prefix="/uploads", tags=["Files"])

UPLOADS_DIR = Path(__file__).resolve().parent.parent / "uploads"
_FOLDERS = {"bugs", "projects"}
_INLINE = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".pdf", ".mp4", ".webm", ".mov", ".m4v"}


@router.get("/{folder}/{filename}")
def get_upload(
    folder: str,
    filename: str,
    expires: int = Query(0),
    signature: str = Query(""),
):
    """Serve an uploaded file to someone holding a valid signed link."""
    if not link_is_valid(f"/uploads/{folder}/{filename}", expires, signature):
        raise HTTPException(status_code=403, detail="This file link is invalid or has expired")
    path = UPLOADS_DIR / folder / filename
    if folder not in _FOLDERS or Path(filename).name != filename or not path.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    disposition = "inline" if path.suffix.lower() in _INLINE else "attachment"
    return FileResponse(
        path,
        filename=filename,
        content_disposition_type=disposition,
        headers={"Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff"},
    )
