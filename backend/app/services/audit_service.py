"""Admin activity audit logging service."""
import json
from typing import Any
from sqlalchemy.orm import Session

from app.models import AdminActivityLog


def log_admin_action(
    db: Session,
    admin_user_id: int,
    action: str,
    target_type: str,
    target_id: Any,
    details: dict | None = None,
    ip_address: str | None = None,
) -> AdminActivityLog:
    entry = AdminActivityLog(
        admin_user_id=admin_user_id,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        details_json=json.dumps(details or {}),
        ip_address=ip_address,
    )
    db.add(entry)
    return entry
