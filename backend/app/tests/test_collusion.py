"""Unit tests for the collusion detector (C4)."""
from app.services.collusion import TenderBids, analyze_pairs


def T(tid, winner, prices):
    return TenderBids(tender_id=tid, order_key=tid, winner_contractor_id=winner, prices=prices)


def test_perfect_rotation_cartel_scores_suspicious():
    # A and B meet 6 times, alternate wins, loser always ~3% above winner.
    tenders = []
    for i in range(6):
        winner, loser = (1, 2) if i % 2 == 0 else (2, 1)
        prices = {winner: 100_000.0, loser: 103_000.0, 99: 120_000.0}  # 99 = outsider
        tenders.append(T(i, winner, prices))
    findings = analyze_pairs(tenders)
    top = findings[0]
    assert (top.contractor_a, top.contractor_b) == (1, 2)
    assert top.band == "suspicious"
    assert top.rotation_index > 0.9
    assert top.cover_rate > 0.9


def test_pairs_below_min_common_are_ignored():
    tenders = [T(i, 1, {1: 100.0, 2: 110.0}) for i in range(2)]  # only 2 meetings
    assert analyze_pairs(tenders) == []


def test_one_sided_domination_scores_without_rotation():
    # A wins all 4 meetings; B always covers just above. Rotation must be 0
    # (no alternation), but win share + cover still raise suspicion.
    tenders = [T(i, 1, {1: 100_000.0, 2: 104_000.0}) for i in range(4)]
    top = analyze_pairs(tenders)[0]
    assert top.rotation_index == 0.0
    assert top.cover_rate > 0.5
    assert top.win_share == 1.0
    assert top.band in ("notable", "suspicious")


def test_innocent_occasional_co_bidders_score_low():
    # A and B meet 3 times; an outsider wins twice; prices far apart.
    tenders = [
        T(0, 99, {1: 100.0, 2: 130.0, 99: 90.0}),
        T(1, 99, {1: 105.0, 2: 128.0, 99: 92.0}),
        T(2, 1, {1: 100.0, 2: 125.0, 99: 111.0}),
    ]
    top = analyze_pairs(tenders)[0]
    assert top.band == "low"


def test_small_samples_are_dampened():
    # 3 meetings, 2 alternating wins with cover — pattern-like but tiny sample:
    # rotation needs >= 3 pair wins, so it must contribute 0 here.
    tenders = [
        T(0, 1, {1: 100.0, 2: 103.0}),
        T(1, 2, {1: 103.0, 2: 100.0}),
        T(2, 99, {1: 100.0, 2: 101.0, 99: 95.0}),
    ]
    top = analyze_pairs(tenders)[0]
    assert top.rotation_index == 0.0
    assert top.band != "suspicious"
