import api from "./api";

export interface DebtSummary {
  total: number;
  paid: number;
  remaining: number;
  count: number;
}

export async function getDebtSummary(type: "customer" | "supplier") {
  const { data } = await api.get<DebtSummary>(`/api/debts/summary?type=${type}`);
  return data;
}