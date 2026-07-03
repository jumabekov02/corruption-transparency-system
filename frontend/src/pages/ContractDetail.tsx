import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { getContract } from "../api/endpoints";
import { RiskBadge } from "../components/RiskBadge";
import type { ContractDetail as Detail } from "../types";

function euro(value: string | null): string {
  if (value === null) return "—";
  return "€" + Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export default function ContractDetail() {
  const { id } = useParams();
  const [contract, setContract] = useState<Detail | null>(null);

  useEffect(() => {
    if (id) getContract(Number(id)).then(setContract);
  }, [id]);

  if (!contract) return <p>Loading…</p>;

  const breakdown = contract.risk_score?.components?.breakdown ?? [];

  return (
    <div>
      <Link to="/contracts" className="back">
        ← Back to contracts
      </Link>
      <h1>Contract #{contract.id}</h1>
      <p className="muted">
        Awarded {euro(contract.awarded_value)} · Final {euro(contract.final_cost)} ·{" "}
        {contract.status.replace("_", " ")}
      </p>

      {contract.risk_score && (
        <div className="card">
          <h2>
            Risk score:&nbsp;
            <RiskBadge band={contract.risk_score.band} score={contract.risk_score.total_score} />
          </h2>
          <p>{contract.risk_score.explanation}</p>
        </div>
      )}

      <h2>Why this score?</h2>
      <table className="grid">
        <thead>
          <tr>
            <th>Source</th>
            <th>Signal</th>
            <th>Points</th>
            <th>Explanation</th>
          </tr>
        </thead>
        <tbody>
          {breakdown.map((comp, i) => (
            <tr key={i}>
              <td>
                <span className={`tag tag-${comp.source}`}>{comp.source}</span>
              </td>
              <td>{comp.type}</td>
              <td>+{comp.score}</td>
              <td>{comp.explanation}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
