from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.contract import Contract
from app.models.contractor import Contractor
from app.models.risk_score import RiskScore

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard/summary")
def dashboard_summary(db: Session = Depends(get_db)):
    """Aggregated numbers for the dashboard charts (public)."""
    # Risk-band distribution.
    dist_rows = db.execute(
        select(RiskScore.band, func.count()).group_by(RiskScore.band)
    ).all()
    dist = {band.value: count for band, count in dist_rows}
    risk_distribution = [{"band": b, "count": dist.get(b, 0)} for b in ("low", "medium", "high")]

    total = db.scalar(select(func.count(Contract.id))) or 0

    # Top contracts by risk score.
    top_risk_rows = db.execute(
        select(Contract.id, Contract.awarded_value, RiskScore.total_score, RiskScore.band)
        .join(RiskScore, RiskScore.contract_id == Contract.id)
        .order_by(RiskScore.total_score.desc())
        .limit(6)
    ).all()
    top_risk = [
        {"id": cid, "awarded_value": float(av), "score": s, "band": b.value}
        for cid, av, s, b in top_risk_rows
    ]

    # Top contractors by total awarded value.
    top_contractor_rows = db.execute(
        select(Contractor.name, func.sum(Contract.awarded_value), func.count(Contract.id))
        .join(Contract, Contract.contractor_id == Contractor.id)
        .group_by(Contractor.id, Contractor.name)
        .order_by(func.sum(Contract.awarded_value).desc())
        .limit(6)
    ).all()
    top_contractors = [
        {"name": n, "total_awarded": float(t), "contracts": c}
        for n, t, c in top_contractor_rows
    ]

    # Awarded vs final cost for the largest completed contracts.
    budget_rows = db.execute(
        select(Contract.id, Contract.awarded_value, Contract.final_cost)
        .where(Contract.final_cost.is_not(None))
        .order_by(Contract.awarded_value.desc())
        .limit(8)
    ).all()
    budget = [
        {"id": cid, "awarded": float(av), "final": float(fc)} for cid, av, fc in budget_rows
    ]

    return {
        "totals": {
            "contracts": total,
            "high": dist.get("high", 0),
            "medium": dist.get("medium", 0),
            "low": dist.get("low", 0),
        },
        "risk_distribution": risk_distribution,
        "top_risk": top_risk,
        "top_contractors": top_contractors,
        "budget": budget,
    }
