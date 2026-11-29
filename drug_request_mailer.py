"""Email helpers for the Request New Drug feature."""

from __future__ import annotations

import os
import smtplib
import ssl
from email.message import EmailMessage
from typing import Dict


DEVELOPER_EMAIL = "krestya79@gmail.com"
EMAIL_SUBJECT = "New Drug Request Submission"


def build_drug_request_message(payload: Dict[str, str]) -> str:
    """Return a clean text email body for a new drug request."""
    fields = {
        "Drug Name": payload.get("drug_name", ""),
        "Active Ingredient": payload.get("active_ingredient", ""),
        "Dosage / Strength": payload.get("dosage_strength", ""),
        "Manufacturer": payload.get("manufacturer", ""),
        "Category": payload.get("category", ""),
        "Usage / Notes": payload.get("usage_notes", ""),
        "User Email": payload.get("user_email", ""),
    }

    lines = ["New Drug Request Submission", ""]
    for label, value in fields.items():
        lines.append(f"{label}: {value or 'Not provided'}")
    return "\n".join(lines)


def send_drug_request_email(payload: Dict[str, str]) -> None:
    """Send the new drug request email using SMTP settings from environment variables."""
    smtp_host = os.getenv("PHAEGIS_SMTP_HOST", "").strip()
    smtp_port = int(os.getenv("PHAEGIS_SMTP_PORT", "587"))
    smtp_username = os.getenv("PHAEGIS_SMTP_USERNAME", "").strip()
    smtp_password = os.getenv("PHAEGIS_SMTP_PASSWORD", "").strip()
    from_email = os.getenv("PHAEGIS_SMTP_FROM_EMAIL", smtp_username).strip()

    if not smtp_host or not smtp_username or not smtp_password or not from_email:
        raise RuntimeError("Drug request email is not configured on the server.")

    message = EmailMessage()
    message["Subject"] = EMAIL_SUBJECT
    message["From"] = from_email
    message["To"] = DEVELOPER_EMAIL
    message.set_content(build_drug_request_message(payload))

    context = ssl.create_default_context()
    with smtplib.SMTP(smtp_host, smtp_port, timeout=30) as server:
        server.starttls(context=context)
        server.login(smtp_username, smtp_password)
        server.send_message(message)
