import api from "./api";
import type { CreditOrder, DebtRecord } from "../data/mockData";

export async function collectCustomerDebt(
  customerId: string,
  orderId: string,
  amount: number,
) {
  const { data } = await api.post<CreditOrder>(
    `/api/payments/customers/${customerId}/orders/${orderId}`,
    { amount },
  );
  return data;
}

export async function paySupplierDebt(invoiceId: string | number, amount: number) {
  const { data } = await api.post<DebtRecord>(
    `/api/suppliers/debts/${invoiceId}/payments`,
    { amount },
  );
  return data;
}