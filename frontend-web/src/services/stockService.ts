import api from "./api";

export type LowStockStatus =
  | "OUT_OF_STOCK"
  | "AT_THRESHOLD"
  | "LOW_STOCK";

export interface LowStockProduct {
  id: string;
  reference: string;
  name: string;
  quantity: number;
  minQuantity: number;
  updatedAt: string;
  shortage: number;
  status: LowStockStatus;
  category: {
    id: string;
    name: string;
  };
}

interface LowStockResponse {
  status: string;
  results: number;
  data: LowStockProduct[];
}

export async function getLowStockProducts(): Promise<LowStockProduct[]> {
  const response = await api.get<LowStockResponse>(
    "/api/stock/low-stock"
  );

  return response.data.data;
}