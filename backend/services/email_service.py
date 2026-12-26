# services/email_service.py
import smtplib
from email.message import EmailMessage
from typing import Optional
import os
import httpx
from dotenv import load_dotenv

load_dotenv()


class EmailService:
    SMTP_HOST = os.getenv("SMTP_HOST", "smtp.office365.com")
    SMTP_PORT = int(os.getenv("SMTP_PORT", 587))
    SMTP_MAIL = os.getenv("SMTP_MAIL")
    EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD")

    @staticmethod
    def _send_via_resend(
        api_key: str,
        sender: str,
        to_email: str,
        subject: str,
        body: str,
        html_body: Optional[str] = None,
    ) -> bool:
        """Send an email over HTTPS using the Resend API."""
        payload = {
            "from": sender or "Novasprint <onboarding@resend.dev>",
            "to": [to_email],
            "subject": subject,
            "text": body,
        }
        if html_body:
            payload["html"] = html_body
        resp = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {api_key}"},
            json=payload,
            timeout=20,
        )
        if 200 <= resp.status_code < 300:
            print(f"✓ Email sent via Resend to {to_email}", flush=True)
            return True
        print(f"✗ Resend error ({resp.status_code}): {resp.text}", flush=True)
        return False

    @staticmethod
    def _send_via_brevo(
        api_key: str,
        sender: str,
        to_email: str,
        subject: str,
        body: str,
        html_body: Optional[str] = None,
    ) -> bool:
        """Send an email over HTTPS using the Brevo transactional API."""
        payload = {
            "sender": {"email": sender},
            "to": [{"email": to_email}],
            "subject": subject,
            "textContent": body,
        }
        if html_body:
            payload["htmlContent"] = html_body
        resp = httpx.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={"api-key": api_key, "accept": "application/json"},
            json=payload,
            timeout=20,
        )
        if 200 <= resp.status_code < 300:
            print(f"✓ Email sent via Brevo to {to_email}", flush=True)
            return True
        print(f"✗ Brevo error ({resp.status_code}): {resp.text}", flush=True)
        return False

    @staticmethod
    def send_email(
        subject: str,
        body: str,
        to_email: str,
        html_body: Optional[str] = None
    ) -> bool:
        """
        Send email via Resend/Brevo HTTPS API when configured, otherwise SMTP with STARTTLS.
        """
        try:
            sender = (os.getenv("EMAIL_FROM") or EmailService.SMTP_MAIL or "").strip()
            resend_key = (os.getenv("RESEND_API_KEY") or "").strip()
            if resend_key:
                return EmailService._send_via_resend(
                    resend_key, sender, to_email, subject, body, html_body
                )

            brevo_key = (os.getenv("BREVO_API_KEY") or "").strip()
            if brevo_key:
                return EmailService._send_via_brevo(
                    brevo_key, sender, to_email, subject, body, html_body
                )

            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = EmailService.SMTP_MAIL
            msg["To"] = to_email

            # Set plain text content
            msg.set_content(body)

            # Add HTML version if provided
            if html_body:
                msg.add_alternative(html_body, subtype='html')

            # Send email
            with smtplib.SMTP(EmailService.SMTP_HOST, EmailService.SMTP_PORT, timeout=20) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(EmailService.SMTP_MAIL, EmailService.EMAIL_HOST_PASSWORD)
                server.send_message(msg)

            print(f"✓ Email sent successfully to {to_email}", flush=True)
            return True

        except smtplib.SMTPAuthenticationError as e:
            print(f"✗ Authentication failed: {e}", flush=True)
            return False
        except Exception as e:
            print(f"✗ Error sending email: {e}", flush=True)
            return False