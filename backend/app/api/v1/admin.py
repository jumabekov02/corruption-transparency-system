from datetime import datetime

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.log import Log
from app.models.user import User

router = APIRouter(tags=["admin"])


class LogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None
    action: str
    target_type: str | None
    target_id: int | None
    timestamp: datetime
    payload: dict | None


@router.get("/admin/logs", response_model=list[LogRead])
def list_logs(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
    action: str | None = None,
    limit: int = Query(50, ge=1, le=500),
):
    """The audit trail (D6): who did what, when. Filterable by action."""
    stmt = select(Log).order_by(Log.id.desc()).limit(limit)
    if action:
        stmt = stmt.where(Log.action == action)
    return db.scalars(stmt).all()
