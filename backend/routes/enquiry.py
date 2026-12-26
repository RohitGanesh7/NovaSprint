"""A visitor or customer asks a question, and it is emailed to whoever runs the platform."""
import os
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field

from core.brand import BRAND
from security.rate_limiter import limiter
from services.email_service import EmailService

router = APIRouter(tags=["Enquiries"])

TOPICS = {"help": "Help", "basic": "Basic plan", "premium": "Premium plan"}


class Enquiry(BaseModel):
    topic: Literal["help", "basic", "premium"] = "help"
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    company: str = Field("", max_length=150)
    phone: str = Field("", max_length=30)
    message: str = Field("", max_length=2000)
    website: str = Field("", max_length=200)  # hidden on the form: only programs fill it in


def recipient():
    return os.getenv("SUPPORT_EMAIL") or os.getenv("SMTP_MAIL") or os.getenv("SUPER_ADMIN_EMAIL")


def _line(value: str) -> str:
    return " ".join(value.split())


@router.post("/enquiry")
@limiter.limit("3/minute;20/hour")
def send_enquiry(request: Request, body: Enquiry):
    if body.website:
        return {"message": "Thank you. We will reply by email."}
    # The address to send to is fixed by the server, so this cannot be used to mail anyone else.
    text = (f"Topic: {TOPICS[body.topic]}\n"
            f"Name: {_line(body.name)}\n"
            f"Email: {body.email}\n"
            f"Company: {_line(body.company) or '-'}\n"
            f"Phone: {_line(body.phone) or '-'}\n\n"
            f"{body.message.strip() or '(no message)'}\n")
    subject = f"{BRAND} {TOPICS[body.topic]}: {_line(body.name)}"
    to = recipient()
    if not to or not EmailService.send_email(subject=subject, body=text, to_email=to):
        raise HTTPException(status_code=503, detail="We could not send your message. Please try again later.")
    return {"message": "Thank you. We will reply by email."}
