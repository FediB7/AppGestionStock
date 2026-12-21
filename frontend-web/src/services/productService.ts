
import api from "./api";

export interface ProductOption {
  id: string;
  reference: string;
  name: string;
}

export interface Product {
  id: string;
  reference: string;
  name: string;
  detail: string;
  category: string;
  categoryId: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  minQuantity: number;
  status: string;
}

interface ProductApiRecord {
  id: string;
  reference: string;
  name: string;
  description: string | null;
  brand: string | null;
  purchasePrice: number;
  sellingPrice: number;
  quantity: number;
  minQuantity: number;
  categoryId: string;
  category: {
    id: string;
    name: string;
    description: string | null;
  };
}

interface ProductsApiResponse {
  status: string;
  results: number;
  data: ProductApiRecord[];
}

function getStockStatus(quantity: number, minQuantity: number): string {
  if (quantity === 0) {
    return "Rupture";
  }

  if (quantity <= minQuantity) {
    return "Faible";
  }

  return "Disponible";
}

export async function getAllProducts(): Promise<Product[]> {
  const response = await api.get<ProductsApiResponse>("/api/products");

  return response.data.data.map((product) => ({
    id: product.id,
    reference: product.reference,
    name: product.name,
    detail: product.description || product.brand || "—",
    category: product.category?.name || "Sans catégorie",
    categoryId: product.categoryId,
    purchasePrice: product.purchasePrice,
    salePrice: product.sellingPrice,
    stock: product.quantity,
    minQuantity: product.minQuantity,
    status: getStockStatus(product.quantity, product.minQuantity),
  }));
}
