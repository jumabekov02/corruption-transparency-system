import type {
  Bid,
  CollusionFinding,
  Contract,
  ContractDetail,
  DashboardSummary,
  Department,
  LoginResponse,
  Tender,
} from "../types";
import { api } from "./client";

export async function login(email: string, password: string): Promise<LoginResponse> {
  // The backend's login expects form fields "username" + "password" (OAuth2 form).
  const body = new URLSearchParams({ username: email, password });
  const { data } = await api.post<LoginResponse>("/auth/login", body);
  return data;
}

export async function getContracts(params?: { min_risk?: number }): Promise<Contract[]> {
  const { data } = await api.get<Contract[]>("/contracts", { params });
  return data;
}

export async function getContract(id: number): Promise<ContractDetail> {
  const { data } = await api.get<ContractDetail>(`/contracts/${id}`);
  return data;
}

export async function getDashboard(): Promise<DashboardSummary> {
  const { data } = await api.get<DashboardSummary>("/dashboard/summary");
  return data;
}

// --- Tenders ---
export async function getTenders(): Promise<Tender[]> {
  const { data } = await api.get<Tender[]>("/tenders");
  return data;
}

export async function getTender(id: number): Promise<Tender> {
  const { data } = await api.get<Tender>(`/tenders/${id}`);
  return data;
}

export async function getTenderBids(id: number): Promise<Bid[]> {
  const { data } = await api.get<Bid[]>(`/tenders/${id}/bids`);
  return data;
}

export async function publishTender(id: number): Promise<Tender> {
  const { data } = await api.post<Tender>(`/tenders/${id}/publish`);
  return data;
}

export async function simulateBids(id: number, count = 6): Promise<Bid[]> {
  const { data } = await api.post<Bid[]>(`/tenders/${id}/simulate-bids`, null, { params: { count } });
  return data;
}

export async function closeTender(id: number): Promise<Tender> {
  const { data } = await api.post<Tender>(`/tenders/${id}/close`);
  return data;
}

export async function createTender(payload: {
  external_id: string;
  department_id: number;
  title: string;
  estimated_value: number;
}): Promise<Tender> {
  const { data } = await api.post<Tender>("/tenders", payload);
  return data;
}

// --- Misc ---
export async function getDepartments(): Promise<Department[]> {
  const { data } = await api.get<Department[]>("/departments");
  return data;
}

export async function recomputeRisk(): Promise<{ recomputed: number }> {
  const { data } = await api.post<{ recomputed: number }>("/admin/risk/recompute");
  return data;
}

export async function getCollusion(): Promise<CollusionFinding[]> {
  const { data } = await api.get<CollusionFinding[]>("/analysis/collusion");
  return data;
}
