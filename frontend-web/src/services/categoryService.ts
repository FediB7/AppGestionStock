
import api from "./api";

export interface Category {
  id: string;
  name: string;
  description: string | null;
  productCount: number;
}

export interface CategoryFormData {
  name: string;
  description: string;
}

interface CategoryApiRecord {
  id: string;
  name: string;
  description: string | null;
  _count?: {
    products: number;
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

interface DeleteCategoryResponse {
  id: string;
  name: string;
}

function mapCategory(category: CategoryApiRecord): Category {
  return {
    id: category.id,
    name: category.name,
    description: category.description,
    productCount: category._count?.products ?? 0,
  };
}

export async function getAllCategories(): Promise<Category[]> {
  const response = await api.get<ApiListResponse<CategoryApiRecord>>(
    "/api/categories"
  );

  return response.data.data.map(mapCategory);
}

export async function getCategoryById(id: string): Promise<CategoryFormData> {
  const response = await api.get<ApiResponse<CategoryApiRecord>>(
    `/api/categories/${id}`
  );

  return {
    name: response.data.data.name,
    description: response.data.data.description ?? "",
  };
}

export async function createCategory(
  payload: CategoryFormData
): Promise<Category> {
  const response = await api.post<ApiResponse<CategoryApiRecord>>(
    "/api/categories",
    payload
  );

  return mapCategory(response.data.data);
}

export async function updateCategory(
  id: string,
  payload: CategoryFormData
): Promise<Category> {
  const response = await api.put<ApiResponse<CategoryApiRecord>>(
    `/api/categories/${id}`,
    payload
  );

  return mapCategory(response.data.data);
}

export async function deleteCategory(
  id: string
): Promise<DeleteCategoryResponse> {
  const response = await api.delete<ApiResponse<DeleteCategoryResponse>>(
    `/api/categories/${id}`
  );

  return response.data.data;
}
