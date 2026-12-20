
import api from "./api";

export type InvoiceType = "PURCHASE" | "SALE";

export type InvoiceSource = "MANUAL" | "SCAN" | "IMPORT";

export type InvoiceStatus =
  | "DRAFT"
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "CANCELLED";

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

  // Champs disponibles dans le détail de la dette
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
  stockMode: string;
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

  // Relations présentes dans le détail de facture
  items?: InvoiceItem[];
  stockMovements?: InvoiceStockMovement[];
  documents?: InvoiceDocument[];

  // Compteurs présents dans la liste des factures
  _count?: {
    items: number;
    stockMovements: number;
  };
}

interface InvoicesApiResponse {
  status: string;
  results: number;
  data: Invoice[];
}

interface InvoiceApiResponse {
  status: string;
  data: Invoice;
}

/**
 * Récupère la liste des factures avec filtres facultatifs.
 */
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

/**
 * Récupère le détail complet d'une facture :
 * tiers, lignes, produits, dette, paiements,
 * mouvements de stock et documents associés.
 */
export async function getInvoiceById(
  id: string
): Promise<Invoice> {
  const response = await api.get<InvoiceApiResponse>(
    `/api/invoices/${id}`
  );

  return response.data.data;
}
