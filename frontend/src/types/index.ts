// TypeScript mirrors of the backend's JSON shapes.

export type RiskBand = "low" | "medium" | "high";
export type ContractStatus = "in_progress" | "completed" | "cancelled";

export interface RiskSummary {
  total_score: number;
  band: RiskBand;
}

export interface RiskComponent {
  source: string; // "rule" | "ml" | "award"
  type: string;
  score: number;
  explanation: string;
}

export interface RiskScoreDetail extends RiskSummary {
  explanation: string | null;
  components: { breakdown: RiskComponent[] } | null;
}

export interface Indicator {
  type: string;
  score: number;
  explanation: string | null;
}

export interface Contract {
  id: number;
  tender_id: number;
  contractor_id: number;
  awarded_value: string;
  final_cost: string | null;
  start_date: string | null;
  planned_end: string | null;
  actual_end: string | null;
  status: ContractStatus;
  risk_score: RiskSummary | null;
}

export interface ContractDetail extends Omit<Contract, "risk_score"> {
  risk_score: RiskScoreDetail | null;
  indicators: Indicator[];
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  role: string;
  user_id: number;
}

export type TenderStatus = "draft" | "open" | "closed" | "awarded" | "void";

export interface Tender {
  id: number;
  external_id: string;
  department_id: number;
  title: string;
  description: string | null;
  estimated_value: string;
  closing_at: string | null;
  w_price: number;
  w_time: number;
  w_quality: number;
  status: TenderStatus;
  winning_bid_id: number | null;
  awarded_at: string | null;
  award_trace: Record<string, unknown> | null;
}

export interface Bid {
  id: number;
  tender_id: number;
  contractor_id: number;
  price: string;
  delivery_days: number;
  quality_score: number | null;
  status: string;
  submitted_at: string;
  weighted_total: number | null;
  rank: number | null;
  is_anomalous_low: boolean;
  exclusion_reason: string | null;
}

export interface Department {
  id: number;
  name: string;
  region: string | null;
}

export interface CollusionFinding {
  contractor_a: { id: number; name: string };
  contractor_b: { id: number; name: string };
  co_bid_count: number;
  pair_wins: number;
  win_share: number;
  rotation_index: number;
  cover_rate: number;
  score: number;
  band: "low" | "notable" | "suspicious";
  explanation: string;
  components: { signal: string; points: number; explanation: string }[];
}

export interface DashboardSummary {
  totals: { contracts: number; high: number; medium: number; low: number };
  risk_distribution: { band: RiskBand; count: number }[];
  top_risk: { id: number; awarded_value: number; score: number; band: RiskBand }[];
  top_contractors: { name: string; total_awarded: number; contracts: number }[];
  budget: { id: number; awarded: number; final: number }[];
}
