import api from "./api";

export interface DashboardStats {
  stock: {
    valueMillimes: number;
    previousMonthValueMillimes: number | null;
    comparisonAvailable: boolean;
    changeMillimes: number | null;
    changePercent: number | null;
  };
  products: {
    createdThisMonth: number;
    createdPreviousMonth: number;
    change: number;
    changePercent: number | null;
  };
}

interface DashboardResponse {
  status: string;
  data: DashboardStats;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const response = await api.get<DashboardResponse>("/api/dashboard/stats");
  return response.data.data;
}