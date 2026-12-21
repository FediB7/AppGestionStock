
import api from "./api";

// =====================================================
// TYPES
// =====================================================

export type InvoiceType = "PURCHASE" | "SALE";

export type InvoiceSource = "MANUAL" | "SCAN" | "IMPORT";

export type InvoiceStatus =
  | "DRAFT"
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "CANCELLED";

export type InvoiceStockMode =
  | "STOCK_LINKED"
  | "ARCHIVE_ONLY";

export interface InvoiceFilters {
  type?: InvoiceType;
  source?: InvoiceSource;
  status?: InvoiceStatus;
  startDate?: string;
  endDate?: string;
  includeArchived?: boolean;
}

export interface InvoiceParty {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  taxNumber?: string | null;
}

export interface InvoicePayment {
  id: string;
  amount: number;
  paymentDate: string;
  method: string | null;
  reference: string | null;
  notes: string | null;
  debtId: string;
  createdAt: string;
}

export interface InvoiceDebt {
  id: string;
  status: string;
  remainingAmount: number;
  entityType?: string;
  description?: string | null;
  initialAmount?: number;
  dueDate?: string | null;
  customerId?: string | null;
  supplierId?: string | null;
  invoiceId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  payments?: InvoicePayment[];
}

export interface InvoiceProduct {
  id: string;
  reference: string;
  name: string;
  description?: string | null;
  brand?: string | null;
}

export interface InvoiceItem {
  id: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  invoiceId: string;
  productId: string;
  createdAt: string;
  product: InvoiceProduct;
}

export interface InvoiceStockMovement {
  id: string;
  type: string;
  quantity: number;
  reason: string | null;
  reference: string | null;
  source: string;
  createdAt: string;
  product: InvoiceProduct;
}

export interface InvoiceDocument {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  type: InvoiceType;
  source: InvoiceSource;
  invoiceDate: string;
  dueDate: string | null;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;

  stockMode: InvoiceStockMode;
  stockAppliedAt: string | null;

  notes: string | null;
  supplierId: string | null;
  customerId: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;

  supplier: InvoiceParty | null;
  customer: InvoiceParty | null;
  debt: InvoiceDebt | null;

  items?: InvoiceItem[];
  stockMovements?: InvoiceStockMovement[];
  documents?: InvoiceDocument[];

  _count?: {
    items: number;
    stockMovements: number;
  };
}

// =====================================================
// API RESPONSES
// =====================================================

interface InvoicesApiResponse {
  status: string;
  results: number;
  data: Invoice[];
}

interface InvoiceApiResponse {
  status: string;
  data: Invoice;
}

// =====================================================
// GET ALL INVOICES
// =====================================================

export async function getAllInvoices(
  filters: InvoiceFilters = {}
): Promise<Invoice[]> {
  const response = await api.get<InvoicesApiResponse>(
    "/api/invoices",
    {
      params: filters,
    }
  );

  return response.data.data;
}

// =====================================================
// GET INVOICE BY ID
// =====================================================

export async function getInvoiceById(
  id: string
): Promise<Invoice> {
  const response = await api.get<InvoiceApiResponse>(
    `/api/invoices/${id}`
  );

  return response.data.data;
}

// =====================================================
// APPLY STOCK TO SUPPLIER INVOICE
// =====================================================

export async function applyStockToInvoice(
  id: string
): Promise<Invoice> {
  const response = await api.post<InvoiceApiResponse>(
    `/api/invoices/${id}/validate-stock`
  );

  return response.data.data;
}
