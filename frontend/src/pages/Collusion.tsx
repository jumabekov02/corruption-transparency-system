import { useEffect, useState } from "react";

import { getCollusion } from "../api/endpoints";
import type { CollusionFinding } from "../types";

const BAND_COLORS: Record<CollusionFinding["band"], string> = {
  low: "#2e7d32",
  notable: "#ed6c02",
  suspicious: "#c62828",
};

export default function Collusion() {
  const [findings, setFindings] = useState<CollusionFinding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getCollusion()
      .then(setFindings)
      .catch(() => setError("Analyst or admin login required."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading…</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <div>
      <h1>Collusion analysis</h1>
      <p className="muted">
        Pairs of companies whose joint bidding history matches cartel fingerprints: frequent
        co-bidding, dominating shared tenders, taking turns winning (bid rotation) and losing
        bids placed just above the winner (cover bidding).
      </p>
      <table className="grid">
        <thead>
          <tr>
            <th>Pair</th>
            <th>Met</th>
            <th>Pair wins</th>
            <th>Rotation</th>
            <th>Cover rate</th>
            <th>Suspicion</th>
          </tr>
        </thead>
        <tbody>
          {findings.map((f, i) => (
            <tr key={i}>
              <td>
                {f.contractor_a.name} + {f.contractor_b.name}
              </td>
              <td>{f.co_bid_count}×</td>
              <td>
                {f.pair_wins} ({Math.round(f.win_share * 100)}%)
              </td>
              <td>{f.rotation_index.toFixed(2)}</td>
              <td>{Math.round(f.cover_rate * 100)}%</td>
              <td>
                <span className="badge" style={{ backgroundColor: BAND_COLORS[f.band] }}>
                  {f.score} · {f.band}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {findings.length > 0 && (
        <>
          <h2>Top finding — why?</h2>
          <div className="card">
            <p>{findings[0].explanation}</p>
          </div>
        </>
      )}
    </div>
  );
}
