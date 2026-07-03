import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { closeTender, getTender, getTenderBids, publishTender, simulateBids } from "../api/endpoints";
import { useAuth } from "../auth/AuthContext";
import { StatusBadge } from "../components/StatusBadge";
import type { Bid, Tender } from "../types";

function euro(value: string): string {
  return "€" + Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export default function TenderDetail() {
  const { id } = useParams();
  const tenderId = Number(id);
  const { role } = useAuth();
  const [tender, setTender] = useState<Tender | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [t, b] = await Promise.all([getTender(tenderId), getTenderBids(tenderId)]);
    setTender(t);
    setBids(b);
  }, [tenderId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!tender) return <p>Loading…</p>;

  const isAdmin = role === "admin";
  const trace = tender.award_trace as
    | { winner_bid_id?: number; admitted_count?: number; c2?: { threshold?: number; flagged_bid_ids?: number[] } }
    | null;

  return (
    <div>
      <Link to="/tenders" className="back">
        ← Back to tenders
      </Link>
      <h1>
        {tender.external_id} <StatusBadge status={tender.status} />
      </h1>
      <p className="muted">
        {tender.title} · estimated {euro(tender.estimated_value)} · weights P{tender.w_price}/T
        {tender.w_time}/Q{tender.w_quality}
      </p>

      {isAdmin && (
        <div className="actions">
          {tender.status === "draft" && (
            <button className="btn" disabled={busy} onClick={() => run(() => publishTender(tenderId))}>
              Publish (open for bids)
            </button>
          )}
          {tender.status === "open" && (
            <>
              <button className="btn" disabled={busy} onClick={() => run(() => simulateBids(tenderId, 6))}>
                Simulate 6 bids
              </button>
              <button className="btn" disabled={busy} onClick={() => run(() => closeTender(tenderId))}>
                Close & award
              </button>
            </>
          )}
          {busy && <span className="muted">working…</span>}
        </div>
      )}

      {trace && (
        <div className="card">
          <h2>Award result</h2>
          <p>
            Winner: <strong>bid #{trace.winner_bid_id ?? "—"}</strong> · admitted{" "}
            {trace.admitted_count ?? "—"} bids
          </p>
          {trace.c2?.flagged_bid_ids && trace.c2.flagged_bid_ids.length > 0 && (
            <p className="muted">
              Abnormally-low excluded: bid(s) {trace.c2.flagged_bid_ids.join(", ")} (threshold{" "}
              {trace.c2.threshold})
            </p>
          )}
        </div>
      )}

      <h2>Bids ({bids.length})</h2>
      {bids.length === 0 ? (
        <p className="muted">No bids yet.</p>
      ) : (
        <table className="grid">
          <thead>
            <tr>
              <th>Bid</th>
              <th>Price</th>
              <th>Days</th>
              <th>Quality</th>
              <th>Score</th>
              <th>Rank</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {bids.map((b) => (
              <tr key={b.id} style={b.is_anomalous_low ? { opacity: 0.6 } : undefined}>
                <td>#{b.id}</td>
                <td>{euro(b.price)}</td>
                <td>{b.delivery_days}</td>
                <td>{b.quality_score ?? "—"}</td>
                <td>{b.weighted_total ?? "—"}</td>
                <td>{b.rank ?? "—"}</td>
                <td>
                  {b.is_anomalous_low ? (
                    <span className="badge" style={{ backgroundColor: "#c62828" }}>
                      excluded
                    </span>
                  ) : (
                    b.status
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
