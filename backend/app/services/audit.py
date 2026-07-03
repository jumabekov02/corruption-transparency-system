"""Audit logging (D6): every relevant action writes a Log row.

For a transparency platform the platform itself must be auditable —
who did what, to which object, when.
"""
from sqlalchemy.orm import Session

from app.models.log import Log


def log_action(
    db: Session,
    *,
    action: str,
    user_id: int | None = None,
    target_type: str | None = None,
    target_id: int | None = None,
    payload: dict | None = None,
) -> None:
    """Stage a Log row. The caller's commit persists it in the same transaction."""
    db.add(
        Log(
            user_id=user_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            payload=payload,
        )
    )
