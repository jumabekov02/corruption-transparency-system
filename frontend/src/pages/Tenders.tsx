import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getTenders } from "../api/endpoints";
import { StatusBadge } from "../components/StatusBadge";
import type { Tender } from "../types";

function euro(value: string): string {
  return "€" + Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export default function Tenders() {
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTenders()
      .then(setTenders)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading…</p>;

  return (
    <div>
      <h1>Tenders</h1>
      <table className="grid">
        <thead>
          <tr>
            <th>Tender</th>
            <th>Title</th>
            <th>Estimated</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {tenders.map((t) => (
            <tr key={t.id}>
              <td>
                <Link to={`/tenders/${t.id}`}>{t.external_id}</Link>
              </td>
              <td>{t.title}</td>
              <td>{euro(t.estimated_value)}</td>
              <td>
                <StatusBadge status={t.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
