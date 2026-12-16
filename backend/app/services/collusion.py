"""Collusion pattern detection (C4) — pure algorithm, no I/O.

Mines the bidding history for PAIRS of contractors whose joint behaviour matches
known cartel fingerprints:

  * co-bidding      — they keep meeting in the same tenders;
  * win share       — when they meet, one of THEM usually wins;
  * bid rotation    — they take turns winning (the classic cartel pattern);
  * cover bidding   — the "loser" bids just above the winner to fake competition.

Each signal is dampened for small samples (an alternation over 2 wins is noise;
over 6 wins it is a pattern). Every score ships with an explanation
("no unexplained judgments").
"""
from __future__ import annotations

from dataclasses import dataclass, field
from itertools import combinations

# --- Tunable parameters (inspectable / defensible) ---
MIN_COMMON_TENDERS = 3     # pairs meeting less often than this are ignored
MIN_WINS_FOR_ROTATION = 3  # rotation needs enough wins to be a pattern
MIN_WINS_FOR_COVER = 2     # cover-bidding needs at least 2 observations
COVER_MARGIN = 0.04        # losing bid within +4% of the winner = "cover"
FULL_SAMPLE_WINS = 6       # wins at/above this get full signal weight

# Component weights (sum = 100)
W_COBID = 15
W_WINSHARE = 25
W_ROTATION = 35
W_COVER = 25

NOTABLE_THRESHOLD = 40
# Calibrated against the synthetic market: random co-bidding among ~10 companies
# peaks in the 60s; only engineered patterns exceed 70.
SUSPICIOUS_THRESHOLD = 70


@dataclass
class TenderBids:
    """One awarded tender's bidding picture, in chronological order_key order."""

    tender_id: int
    order_key: int                      # chronological ordering (e.g. awarded_at timestamp)
    winner_contractor_id: int | None    # None if void
    prices: dict[int, float]            # contractor_id -> bid price (active bids)


@dataclass
class PairFinding:
    contractor_a: int
    contractor_b: int
    co_bid_count: int
    pair_wins: int
    win_share: float
    rotation_index: float
    cover_rate: float
    score: int
    band: str                            # "low" | "notable" | "suspicious"
    explanation: str
    components: list[dict] = field(default_factory=list)


def _band(score: int) -> str:
    if score >= SUSPICIOUS_THRESHOLD:
        return "suspicious"
    if score >= NOTABLE_THRESHOLD:
        return "notable"
    return "low"


def analyze_pairs(tenders: list[TenderBids]) -> list[PairFinding]:
    """Return findings for every co-bidding pair, sorted by score descending."""
    # Index: which tenders did each pair share?
    all_contractors = set()
    for t in tenders:
        all_contractors.update(t.prices.keys())

    findings: list[PairFinding] = []
    ordered = sorted(tenders, key=lambda t: t.order_key)

    for a, b in combinations(sorted(all_contractors), 2):
        common = [t for t in ordered if a in t.prices and b in t.prices]
        n = len(common)
        if n < MIN_COMMON_TENDERS:
            continue

        # Tenders (among the common ones) won by a member of the pair, in order.
        pair_won = [t for t in common if t.winner_contractor_id in (a, b)]
        k = len(pair_won)
        win_share = k / n

        # Rotation: how often does the winner ALTERNATE between a and b?
        winners = [t.winner_contractor_id for t in pair_won]
        both_won = len(set(winners)) == 2
        if k >= MIN_WINS_FOR_ROTATION and both_won:
            alternations = sum(1 for i in range(k - 1) if winners[i] != winners[i + 1])
            rotation_raw = alternations / (k - 1)
            rotation_index = rotation_raw * min(k, FULL_SAMPLE_WINS) / FULL_SAMPLE_WINS
        else:
            rotation_index = 0.0

        # Cover bidding: the losing member's price sits just above the winner's.
        covers = 0
        for t in pair_won:
            winner = t.winner_contractor_id
            loser = b if winner == a else a
            wp, lp = t.prices.get(winner), t.prices.get(loser)
            if wp and lp and wp > 0 and 0 <= (lp - wp) / wp <= COVER_MARGIN:
                covers += 1
        if k >= MIN_WINS_FOR_COVER:
            cover_rate = (covers / k) * min(k, FULL_SAMPLE_WINS) / FULL_SAMPLE_WINS
        else:
            cover_rate = 0.0

        co_bid_component = round(W_COBID * min(n, 6) / 6)
        # Win share is also dampened by sample size: dominating 3 meetings is
        # normal for a strong bidder; dominating 6+ is a pattern.
        winshare_component = round(W_WINSHARE * win_share * min(n, 6) / 6)
        rotation_component = round(W_ROTATION * rotation_index)
        cover_component = round(W_COVER * cover_rate)
        score = min(100, co_bid_component + winshare_component + rotation_component + cover_component)

        components = [
            {"signal": "co_bidding", "points": co_bid_component,
             "explanation": f"Met in {n} common tender(s)."},
            {"signal": "win_share", "points": winshare_component,
             "explanation": f"The pair won {k} of those {n} tenders ({win_share:.0%})."},
            {"signal": "bid_rotation", "points": rotation_component,
             "explanation": ("Winners alternate between the two companies "
                             f"(rotation index {rotation_index:.2f})." if rotation_component
                             else "No meaningful alternation pattern.")},
            {"signal": "cover_bidding", "points": cover_component,
             "explanation": (f"In {covers} of {k} pair wins the loser bid within "
                             f"{COVER_MARGIN:.0%} above the winner." if cover_component
                             else "No cover-bidding pattern.")},
        ]
        explanation = (
            f"Suspicion {score}/100 ({_band(score)}): "
            + " ".join(c["explanation"] for c in components if c["points"] > 0)
        )
        findings.append(
            PairFinding(
                contractor_a=a, contractor_b=b,
                co_bid_count=n, pair_wins=k,
                win_share=round(win_share, 3),
                rotation_index=round(rotation_index, 3),
                cover_rate=round(cover_rate, 3),
                score=score, band=_band(score),
                explanation=explanation, components=components,
            )
        )

    findings.sort(key=lambda f: (-f.score, f.contractor_a, f.contractor_b))
    return findings
