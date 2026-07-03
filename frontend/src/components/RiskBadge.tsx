import type { RiskBand } from "../types";

const COLORS: Record<RiskBand, string> = {
  low: "#2e7d32", // green
  medium: "#ed6c02", // orange
  high: "#c62828", // red
};

export function RiskBadge({ band, score }: { band: RiskBand; score?: number }) {
  return (
    <span className="badge" style={{ backgroundColor: COLORS[band] }}>
      {score !== undefined ? `${score} · ` : ""}
      {band}
    </span>
  );
}
