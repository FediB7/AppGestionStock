import api from "./api";
import type { CreditOrder } from "../data/mockData";

export interface CreditCustomer {
  id: string;
  customerNumber: string;
  firstName: string;
  lastName: string;
  phone: string;
  cin: string;
  grayCardNumber: string;
  plateBefore: string;
  plateAfter: string;
  orders: CreditOrder[];
}

export interface CreditCustomerInput {
  firstName: string;
  lastName: string;
  phone: string;
  cin: string;
  grayCardNumber: string;
  plateBefore: string;
  plateAfter: string;
}

export async function listCreditCustomers() {
  const { data } = await api.get<CreditCustomer[]>("/api/customers");
  return data;
}

export async function createCreditCustomer(input: CreditCustomerInput) {
  const { data } = await api.post<CreditCustomer>("/api/customers", input);
  return data;
}

export async function updateCreditCustomer(id: string, input: CreditCustomerInput) {
  const { data } = await api.put<CreditCustomer>(`/api/customers/${id}`, input);
  return data;
}

export async function deleteCreditCustomer(id: string) {
  await api.delete(`/api/customers/${id}`);
}

export async function assignCreditOrder(customerId: string, order: CreditOrder) {
  const { data } = await api.post<CreditOrder>(`/api/customers/${customerId}/orders`, {
    id: order.id,
    reference: order.reference,
    selectedAt: order.selectedAt,
    items: order.items.map((item) => ({
      productReference: item.productReference,
      productName: item.productName,
      quantity: item.quantity,
      sellingPrice: item.sellingPrice,
    })),
  });
  return data;
}

export async function returnCreditOrderItem(
  customerId: string,
  orderId: string,
  productReference: string,
) {
  const { data } = await api.delete<CreditOrder>(
    `/api/customers/${customerId}/orders/${orderId}/items/${encodeURIComponent(productReference)}`,
  );
  return data;
}