import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getContracts } from "../api/endpoints";
import { RiskBadge } from "../components/RiskBadge";
import type { Contract } from "../types";

function euro(value: string | null): string {
  if (value === null) return "—";
  return "€" + Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export default function Contracts() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [minRisk, setMinRisk] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getContracts(minRisk > 0 ? { min_risk: minRisk } : undefined)
      .then(setContracts)
      .finally(() => setLoading(false));
  }, [minRisk]);

  return (
    <div>
      <h1>Contracts</h1>
      <div className="toolbar">
        <label>
          Minimum risk:&nbsp;
          <select value={minRisk} onChange={(e) => setMinRisk(Number(e.target.value))}>
            <option value={0}>All</option>
            <option value={31}>Medium and up (31+)</option>
            <option value={61}>High only (61+)</option>
          </select>
        </label>
        <span className="muted">{contracts.length} contracts</span>
      </div>

      {loading ? (
        <p>Loading…</p>
      ) : (
        <table className="grid">
          <thead>
            <tr>
              <th>Contract</th>
              <th>Awarded</th>
              <th>Final cost</th>
              <th>Status</th>
              <th>Risk</th>
            </tr>
          </thead>
          <tbody>
            {contracts.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link to={`/contracts/${c.id}`}>#{c.id}</Link>
                </td>
                <td>{euro(c.awarded_value)}</td>
                <td>{euro(c.final_cost)}</td>
                <td>{c.status.replace("_", " ")}</td>
                <td>
                  {c.risk_score ? (
                    <RiskBadge band={c.risk_score.band} score={c.risk_score.total_score} />
                  ) : (
                    "—"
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
