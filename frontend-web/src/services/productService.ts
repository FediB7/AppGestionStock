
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
  description: string | null;
  brand: string | null;
  category: string;
  categoryId: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  minQuantity: number;
  location: string | null;
  image: string | null;
  status: string;
}

export interface ProductFormData {
  reference: string;
  name: string;
  description: string;
  brand: string;
  purchasePrice: number;
  sellingPrice: number;
  quantity: number;
  minQuantity: number;
  categoryId: string;
  location: string;
  image: string;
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
  location: string | null;
  image: string | null;
  category: {
    id: string;
    name: string;
    description: string | null;
  };
}

interface ApiListResponse<T> {
  status: string;
  results: number;
  data: T[];
}

interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
}

interface DeleteProductResponse {
  id: string;
  reference: string;
  name: string;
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

function mapProduct(product: ProductApiRecord): Product {
  return {
    id: product.id,
    reference: product.reference,
    name: product.name,
    detail: product.description || product.brand || "—",
    description: product.description,
    brand: product.brand,
    category: product.category?.name || "Sans catégorie",
    categoryId: product.categoryId,
    purchasePrice: product.purchasePrice,
    salePrice: product.sellingPrice,
    stock: product.quantity,
    minQuantity: product.minQuantity,
    location: product.location,
    image: product.image,
    status: getStockStatus(product.quantity, product.minQuantity),
  };
}

export async function getAllProducts(): Promise<Product[]> {
  const response = await api.get<ApiListResponse<ProductApiRecord>>(
    "/api/products"
  );

  return response.data.data.map(mapProduct);
}

export async function getProductById(id: string): Promise<ProductFormData> {
  const response = await api.get<ApiResponse<ProductApiRecord>>(
    `/api/products/${id}`
  );

  const product = response.data.data;

  return {
    reference: product.reference,
    name: product.name,
    description: product.description ?? "",
    brand: product.brand ?? "",
    purchasePrice: product.purchasePrice,
    sellingPrice: product.sellingPrice,
    quantity: product.quantity,
    minQuantity: product.minQuantity,
    categoryId: product.categoryId,
    location: product.location ?? "",
    image: product.image ?? "",
  };
}

export async function createProduct(
  payload: ProductFormData
): Promise<Product> {
  const response = await api.post<ApiResponse<ProductApiRecord>>(
    "/api/products",
    payload
  );

  return mapProduct(response.data.data);
}

export async function updateProduct(
  id: string,
  payload: ProductFormData
): Promise<Product> {
  const response = await api.put<ApiResponse<ProductApiRecord>>(
    `/api/products/${id}`,
    payload
  );

  return mapProduct(response.data.data);
}

export async function deleteProduct(
  id: string
): Promise<DeleteProductResponse> {
  const response = await api.delete<ApiResponse<DeleteProductResponse>>(
    `/api/products/${id}`
  );

  return response.data.data;
}
