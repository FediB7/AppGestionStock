import api from "./api";

export type MovementType = "IN" | "OUT";

export interface MovementFilters {
  type?: MovementType;
  productId?: string;
  startDate?: string;
  endDate?: string;
}

export interface MovementProduct {
  id: string;
  reference: string;
  name: string;
}

export interface MovementInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
}

export interface StockMovement {
  id: string;
  type: MovementType;
  quantity: number;
  reason: string | null;
  reference: string | null;
  source: string;
  createdAt: string;
  productId: string;
  invoiceId: string | null;
  product: MovementProduct;
  invoice: MovementInvoice | null;
}

export interface MovementFormData {
  productId: string;
  quantity: number;
  reason: string;
  source?: string;
}

export interface MovementRegistrationResult {
  movement: StockMovement;
  product: {
    id: string;
    reference: string;
    name: string;
    quantity: number;
  };
}

interface MovementsApiResponse {
  status: string;
  results: number;
  data: StockMovement[];
}

interface MovementApiResponse {
  status: string;
  data: StockMovement;
}

interface MovementRegistrationApiResponse {
  status: string;
  message: string;
  data: MovementRegistrationResult;
}

/**
 * Récupère l'historique des mouvements de stock.
 * Les filtres sont transmis à l'API backend.
 */
export async function getAllMovements(
  filters: MovementFilters = {}
): Promise<StockMovement[]> {
  const response = await api.get<MovementsApiResponse>(
    "/api/movements",
    {
      params: filters,
    }
  );

  return response.data.data;
}

/**
 * Récupère les mouvements associés à un produit.
 */
export async function getMovementsByProduct(
  productId: string,
  filters: Omit<MovementFilters, "productId"> = {}
): Promise<{
  product: MovementProduct;
  movements: StockMovement[];
}> {
  const response = await api.get<{
    status: string;
    results: number;
    data: {
      product: MovementProduct;
      movements: StockMovement[];
    };
  }>(`/api/movements/product/${productId}`, {
    params: filters,
  });

  return response.data.data;
}

/**
 * Récupère un mouvement par son identifiant.
 */
export async function getMovementById(
  id: string
): Promise<StockMovement> {
  const response = await api.get<MovementApiResponse>(
    `/api/movements/${id}`
  );

  return response.data.data;
}

/**
 * Enregistre une entrée de stock.
 * Le backend impose le type IN et l'origine MANUAL.
 */
export async function registerEntry(
  payload: MovementFormData
): Promise<MovementRegistrationResult> {
  const response = await api.post<MovementRegistrationApiResponse>(
    "/api/movements/in",
    {
      ...payload,
      source: "MANUAL",
    }
  );

  return response.data.data;
}

/**
 * Enregistre une sortie de stock.
 * Le backend impose le type OUT et l'origine MANUAL,
 * puis vérifie le stock disponible.
 */
export async function registerExit(
  payload: MovementFormData
): Promise<MovementRegistrationResult> {
  const response = await api.post<MovementRegistrationApiResponse>(
    "/api/movements/out",
    {
      ...payload,
      source: "MANUAL",
    }
  );

  return response.data.data;
}
