import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { createTender, getDepartments, recomputeRisk } from "../api/endpoints";
import type { Department } from "../types";

export default function Admin() {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [deptId, setDeptId] = useState<number | "">("");
  const [title, setTitle] = useState("New public works tender");
  const [estimated, setEstimated] = useState(800000);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDepartments().then((d) => {
      setDepartments(d);
      if (d[0]) setDeptId(d[0].id);
    });
  }, []);

  async function onRecompute() {
    setBusy(true);
    setMessage("");
    try {
      const res = await recomputeRisk();
      setMessage(`Recomputed risk for ${res.recomputed} contracts.`);
    } finally {
      setBusy(false);
    }
  }

  async function onCreateTender(e: FormEvent) {
    e.preventDefault();
    if (deptId === "") return;
    setBusy(true);
    try {
      const tender = await createTender({
        external_id: `DEMO-${Date.now()}`,
        department_id: Number(deptId),
        title,
        estimated_value: estimated,
      });
      // Jump to the new tender so you can publish → simulate → close live.
      navigate(`/tenders/${tender.id}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>Admin</h1>

      <div className="card">
        <h2>Risk scoring</h2>
        <p className="muted">Re-run the risk engine (rules + ML + fusion) over every contract.</p>
        <button className="btn" disabled={busy} onClick={onRecompute}>
          Recompute all risk scores
        </button>
        {message && <p style={{ marginTop: "0.75rem" }}>{message}</p>}
      </div>

      <div className="card">
        <h2>Create a tender (then run a live auction)</h2>
        <p className="muted">
          Creates a draft tender. On its page you can publish it, simulate bids, and close it to
          watch the awarding engine run.
        </p>
        <form onSubmit={onCreateTender}>
          <label>
            Department
            <select value={deptId} onChange={(e) => setDeptId(Number(e.target.value))}>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Estimated value (€)
            <input
              type="number"
              value={estimated}
              onChange={(e) => setEstimated(Number(e.target.value))}
            />
          </label>
          <button className="btn" type="submit" disabled={busy}>
            Create tender →
          </button>
        </form>
      </div>
    </div>
  );
}
