import api from "./api";
import type { DebtRecord } from "../data/mockData";

export interface SupplierInvoiceInput {
  party: string;
  code: string;
  phone: string;
  email: string;
  reference: string;
  date: string;
  dueDate: string;
  total: number;
}

export async function listSupplierDebts() {
  const { data } = await api.get<DebtRecord[]>("/api/suppliers/debts");
  return data;
}

export async function createSupplierDebt(input: SupplierInvoiceInput) {
  const { data } = await api.post<DebtRecord>("/api/suppliers/debts", input);
  return data;
}

export async function deleteSupplierDebt(id: string | number) {
  await api.delete(`/api/suppliers/debts/${id}`);
}