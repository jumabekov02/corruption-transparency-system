"""Database glue for the collusion detector (C4)."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.bid import Bid
from app.models.contractor import Contractor
from app.models.enums import BidStatus, TenderStatus
from app.models.tender import Tender
from app.services.collusion import PairFinding, TenderBids, analyze_pairs


def run_collusion_analysis(db: Session) -> tuple[list[PairFinding], dict[int, str]]:
    """Build the bidding history from the DB and mine it for suspicious pairs.

    Returns (findings, contractor_names).
    """
    tenders = db.scalars(
        select(Tender).where(Tender.status.in_([TenderStatus.awarded, TenderStatus.void]))
    ).all()

    history: list[TenderBids] = []
    for t in tenders:
        bids = db.scalars(
            select(Bid).where(Bid.tender_id == t.id, Bid.status != BidStatus.withdrawn)
        ).all()
        if len(bids) < 2:
            continue
        winner_contractor = None
        if t.winning_bid_id is not None:
            winning_bid = next((b for b in bids if b.id == t.winning_bid_id), None)
            if winning_bid is not None:
                winner_contractor = winning_bid.contractor_id
        history.append(
            TenderBids(
                tender_id=t.id,
                order_key=int(t.awarded_at.timestamp()) if t.awarded_at else t.id,
                winner_contractor_id=winner_contractor,
                prices={b.contractor_id: float(b.price) for b in bids},
            )
        )

    findings = analyze_pairs(history)

    ids = {f.contractor_a for f in findings} | {f.contractor_b for f in findings}
    names = {}
    if ids:
        rows = db.execute(select(Contractor.id, Contractor.name).where(Contractor.id.in_(ids))).all()
        names = {cid: name for cid, name in rows}
    return findings, names
