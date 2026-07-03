import type { TenderStatus } from "../types";

const COLORS: Record<TenderStatus, string> = {
  draft: "#5c6470",
  open: "#1565c0",
  closed: "#6a1b9a",
  awarded: "#2e7d32",
  void: "#b71c1c",
};

export function StatusBadge({ status }: { status: TenderStatus }) {
  return (
    <span className="badge" style={{ backgroundColor: COLORS[status] }}>
      {status}
    </span>
  );
}
