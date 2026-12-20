
import api from "./api";

export interface ProductOption {
  id: string;
  reference: string;
  name: string;
}

interface ProductsApiResponse {
  status: string;
  results: number;
  data: ProductOption[];
}

/**
 * Récupère les produits disponibles pour les filtres.
 */
export async function getAllProducts(): Promise<ProductOption[]> {
  const response = await api.get<ProductsApiResponse>(
    "/api/products"
  );

  return response.data.data;
}
