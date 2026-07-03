import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { getDashboard } from "../api/endpoints";
import type { DashboardSummary, RiskBand } from "../types";

const BAND_COLORS: Record<RiskBand, string> = {
  low: "#2e7d32",
  medium: "#ed6c02",
  high: "#c62828",
};

const AXIS = { fontSize: 11, fill: "#9aa3b2" };

function euroShort(n: number): string {
  if (n >= 1_000_000) return `€${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `€${Math.round(n / 1_000)}k`;
  return `€${n}`;
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    getDashboard().then(setData);
  }, []);

  if (!data) return <p>Loading…</p>;

  return (
    <div>
      <h1>Dashboard</h1>

      <div className="stats">
        <StatCard label="Total contracts" value={data.totals.contracts} />
        <StatCard label="High risk" value={data.totals.high} color="#ff6b6b" />
        <StatCard label="Medium risk" value={data.totals.medium} color="#ffb74d" />
        <StatCard label="Low risk" value={data.totals.low} color="#81c784" />
      </div>

      <div className="charts">
        <div className="card">
          <h2>Risk distribution</h2>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={data.risk_distribution}
                dataKey="count"
                nameKey="band"
                innerRadius={60}
                outerRadius={100}
                label={(d) => `${d.band}: ${d.count}`}
              >
                {data.risk_distribution.map((d) => (
                  <Cell key={d.band} fill={BAND_COLORS[d.band]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h2>Top contractors by awarded value</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.top_contractors} margin={{ top: 8, right: 8, bottom: 40, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#272b35" />
              <XAxis dataKey="name" tick={AXIS} interval={0} angle={-25} textAnchor="end" height={60} />
              <YAxis tick={AXIS} tickFormatter={euroShort} />
              <Tooltip formatter={(v: number) => euroShort(v)} />
              <Bar dataKey="total_awarded" fill="#6aa9ff" name="Total awarded" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card wide">
          <h2>Awarded vs final cost — largest contracts</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.budget} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#272b35" />
              <XAxis dataKey="id" tickFormatter={(v) => `#${v}`} tick={AXIS} />
              <YAxis tick={AXIS} tickFormatter={euroShort} />
              <Tooltip formatter={(v: number) => euroShort(v)} />
              <Legend />
              <Bar dataKey="awarded" fill="#6aa9ff" name="Awarded" />
              <Bar dataKey="final" fill="#ed6c02" name="Final cost" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <h2>Highest-risk contracts</h2>
      <table className="grid">
        <thead>
          <tr>
            <th>Contract</th>
            <th>Awarded</th>
            <th>Risk</th>
          </tr>
        </thead>
        <tbody>
          {data.top_risk.map((c) => (
            <tr key={c.id}>
              <td>
                <Link to={`/contracts/${c.id}`}>#{c.id}</Link>
              </td>
              <td>{euroShort(c.awarded_value)}</td>
              <td>
                <span className="badge" style={{ backgroundColor: BAND_COLORS[c.band] }}>
                  {c.score} · {c.band}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="stat-card">
      <div className="stat-value" style={{ color }}>
        {value}
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
