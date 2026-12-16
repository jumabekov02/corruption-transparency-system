from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import require_analyst
from app.db.session import get_db
from app.models.user import User
from app.services.collusion_db import run_collusion_analysis

router = APIRouter(tags=["analysis"])


class ContractorRef(BaseModel):
    id: int
    name: str


class CollusionFinding(BaseModel):
    contractor_a: ContractorRef
    contractor_b: ContractorRef
    co_bid_count: int
    pair_wins: int
    win_share: float
    rotation_index: float
    cover_rate: float
    score: int
    band: str
    explanation: str
    components: list[dict]


@router.get("/analysis/collusion", response_model=list[CollusionFinding])
def collusion_analysis(
    db: Session = Depends(get_db),
    _analyst: User = Depends(require_analyst),  # analysts + admins
):
    """C4 — mine the bidding history for cartel fingerprints (co-bidding,
    win share, bid rotation, cover bidding). Sorted by suspicion score."""
    findings, names = run_collusion_analysis(db)
    return [
        CollusionFinding(
            contractor_a=ContractorRef(id=f.contractor_a, name=names.get(f.contractor_a, f"#{f.contractor_a}")),
            contractor_b=ContractorRef(id=f.contractor_b, name=names.get(f.contractor_b, f"#{f.contractor_b}")),
            co_bid_count=f.co_bid_count,
            pair_wins=f.pair_wins,
            win_share=f.win_share,
            rotation_index=f.rotation_index,
            cover_rate=f.cover_rate,
            score=f.score,
            band=f.band,
            explanation=f.explanation,
            components=f.components,
        )
        for f in findings
    ]
