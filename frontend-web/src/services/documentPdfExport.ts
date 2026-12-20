
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";

import type {
  StockMovement,
  MovementFilters,
} from "./movementService";

import type {
  Invoice,
  InvoiceFilters,
} from "./invoiceService";

// =====================================================
// SHARED HELPERS
// =====================================================

const COLORS = {
  primary: [71, 84, 101] as [number, number, number],
  secondary: [85, 108, 150] as [number, number, number],
  muted: [110, 120, 135] as [number, number, number],
  border: [220, 225, 232] as [number, number, number],
  light: [246, 248, 251] as [number, number, number],
};

function formatPrice(value: number): string {
  return `${new Intl.NumberFormat("fr-TN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(value)} DT`;
}

function formatDate(value?: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("fr-TN", {
    dateStyle: "medium",
    timeZone: "Africa/Tunis",
  }).format(date);
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("fr-TN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Tunis",
  }).format(date);
}

function getInvoiceTypeLabel(type: string): string {
  return type === "PURCHASE"
    ? "Facture fournisseur"
    : type === "SALE"
      ? "Facture client"
      : type;
}

function getInvoiceSourceLabel(source: string): string {
  const labels: Record<string, string> = {
    MANUAL: "Ajout manuel",
    SCAN: "Scannee",
    IMPORT: "Importee",
  };

  return labels[source] ?? source;
}

function getInvoiceStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    DRAFT: "Brouillon",
    UNPAID: "Non payee",
    PARTIALLY_PAID: "Partiellement payee",
    PAID: "Payee",
    CANCELLED: "Annulee",
  };

  return labels[status] ?? status;
}

function getMovementTypeLabel(type: string): string {
  return type === "IN" ? "Entree" : "Sortie";
}

function getMovementSourceLabel(source: string): string {
  const labels: Record<string, string> = {
    MANUAL: "Manuel",
    INVOICE: "Facture",
  };

  return labels[source] ?? source;
}

function addDocumentHeader(
  doc: jsPDF,
  title: string,
  subtitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.primary);
  doc.text(title, 12, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text(subtitle, 12, 22);

  doc.text(
    `Genere le ${formatDateTime(new Date().toISOString())}`,
    pageWidth - 12,
    16,
    { align: "right" }
  );

  return 29;
}

function addPageFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(12, pageHeight - 12, pageWidth - 12, pageHeight - 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);

    doc.text(
      "StockManager - Document genere automatiquement",
      12,
      pageHeight - 7
    );

    doc.text(
      `Page ${page} / ${totalPages}`,
      pageWidth - 12,
      pageHeight - 7,
      { align: "right" }
    );
  }
}

function getTableEndY(doc: jsPDF, fallback: number): number {
  const tableDocument = doc as jsPDF & {
    lastAutoTable?: { finalY: number };
  };

  return tableDocument.lastAutoTable?.finalY ?? fallback;
}

function savePdf(doc: jsPDF, filename: string): void {
  addPageFooters(doc);
  doc.save(filename);
}

function addFilterSummary(
  doc: jsPDF,
  filters: string[],
  startY: number,
): number {
  if (filters.length === 0) {
    return startY;
  }

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);

  const lines = doc.splitTextToSize(
    `Filtres appliques : ${filters.join(" | ")}`,
    pageWidth - 24,
  );

  doc.text(lines, 12, startY);

  return startY + lines.length * 4 + 4;
}

// =====================================================
// MOVEMENT HISTORY PDF
// =====================================================

export function exportMovementsToPdf(
  movements: StockMovement[],
  filters: MovementFilters = {},
): void {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setProperties({
    title: "Historique des mouvements de stock",
    subject: "Historique des entrees et sorties de stock",
    author: "StockManager",
  });

  let startY = addDocumentHeader(
    doc,
    "HISTORIQUE DES MOUVEMENTS",
    `${movements.length} mouvement(s) de stock`,
  );

  const filterSummary: string[] = [];

  if (filters.type) {
    filterSummary.push(
      `Type : ${getMovementTypeLabel(filters.type)}`,
    );
  }

  if (filters.productId) {
    filterSummary.push(`Produit ID : ${filters.productId}`);
  }

  if (filters.startDate) {
    filterSummary.push(`Du : ${formatDate(filters.startDate)}`);
  }

  if (filters.endDate) {
    filterSummary.push(`Au : ${formatDate(filters.endDate)}`);
  }

  startY = addFilterSummary(doc, filterSummary, startY);

  if (movements.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(11);
    doc.setTextColor(...COLORS.muted);

    doc.text(
      "Aucun mouvement ne correspond aux criteres selectionnes.",
      pageWidth / 2,
      65,
      { align: "center" },
    );
  } else {
    autoTable(doc, {
      startY,
      margin: { left: 12, right: 12, bottom: 16 },

      head: [[
        "DATE",
        "PRODUIT",
        "REFERENCE",
        "TYPE",
        "QUANTITE",
        "MOTIF",
        "ORIGINE",
        "FACTURE",
      ]],

      body: movements.map((movement) => [
        formatDateTime(movement.createdAt),
        movement.product?.name ?? "—",
        movement.product?.reference ?? "—",
        getMovementTypeLabel(movement.type),
        String(movement.quantity),
        movement.reason ?? "—",
        getMovementSourceLabel(movement.source),
        movement.invoice?.invoiceNumber ?? movement.reference ?? "—",
      ]),

      theme: "grid",

      styles: {
        font: "helvetica",
        fontSize: 7,
        cellPadding: 2.5,
        textColor: COLORS.primary,
        lineColor: COLORS.border,
        lineWidth: 0.15,
        overflow: "linebreak",
        valign: "middle",
      },

      headStyles: {
        fillColor: COLORS.primary,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },

      alternateRowStyles: {
        fillColor: COLORS.light,
      },

      columnStyles: {
        0: { cellWidth: 30 },
        1: { cellWidth: 35 },
        2: { cellWidth: 29 },
        3: { cellWidth: 19, halign: "center" },
        4: { cellWidth: 20, halign: "center" },
        5: { cellWidth: 45 },
        6: { cellWidth: 22, halign: "center" },
        7: { cellWidth: 45 },
      },

      showHead: "everyPage",
    });
  }

  const dateSuffix = new Date().toISOString().slice(0, 10);

  savePdf(
    doc,
    `historique-mouvements-${dateSuffix}.pdf`,
  );
}

// =====================================================
// INVOICE LIST PDF
// =====================================================

export function exportInvoicesToPdf(
  invoices: Invoice[],
  filters: InvoiceFilters & { search?: string } = {},
): void {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setProperties({
    title: "Liste des factures",
    subject: "Liste des factures StockManager",
    author: "StockManager",
  });

  let startY = addDocumentHeader(
    doc,
    "LISTE DES FACTURES",
    `${invoices.length} facture(s)`,
  );

  const filterSummary: string[] = [];

  if (filters.search?.trim()) {
    filterSummary.push(`Recherche : ${filters.search.trim()}`);
  }

  if (filters.type) {
    filterSummary.push(`Type : ${getInvoiceTypeLabel(filters.type)}`);
  }

  if (filters.source) {
    filterSummary.push(`Origine : ${getInvoiceSourceLabel(filters.source)}`);
  }

  if (filters.status) {
    filterSummary.push(`Statut : ${getInvoiceStatusLabel(filters.status)}`);
  }

  if (filters.startDate) {
    filterSummary.push(`Du : ${formatDate(filters.startDate)}`);
  }

  if (filters.endDate) {
    filterSummary.push(`Au : ${formatDate(filters.endDate)}`);
  }

  if (filters.includeArchived) {
    filterSummary.push("Factures archivees incluses");
  }

  startY = addFilterSummary(doc, filterSummary, startY);

  if (invoices.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(11);
    doc.setTextColor(...COLORS.muted);

    doc.text(
      "Aucune facture ne correspond aux criteres selectionnes.",
      pageWidth / 2,
      65,
      { align: "center" },
    );
  } else {
    autoTable(doc, {
      startY,
      margin: { left: 12, right: 12, bottom: 16 },

      head: [[
        "NUMERO",
        "TIERS",
        "TYPE",
        "ORIGINE",
        "DATE",
        "ECHEANCE",
        "MONTANT TOTAL",
        "MONTANT PAYE",
        "RESTE",
        "STATUT",
      ]],

      body: invoices.map((invoice) => [
        invoice.invoiceNumber,
        invoice.supplier?.name ?? invoice.customer?.name ?? "—",
        getInvoiceTypeLabel(invoice.type),
        getInvoiceSourceLabel(invoice.source),
        formatDate(invoice.invoiceDate),
        formatDate(invoice.dueDate),
        formatPrice(invoice.totalAmount),
        formatPrice(invoice.paidAmount),
        formatPrice(
          Math.max(0, invoice.totalAmount - invoice.paidAmount),
        ),
        getInvoiceStatusLabel(invoice.status),
      ]),

      theme: "grid",

      styles: {
        font: "helvetica",
        fontSize: 7,
        cellPadding: 2.2,
        textColor: COLORS.primary,
        lineColor: COLORS.border,
        lineWidth: 0.15,
        overflow: "linebreak",
        valign: "middle",
      },

      headStyles: {
        fillColor: COLORS.primary,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },

      alternateRowStyles: {
        fillColor: COLORS.light,
      },

      columnStyles: {
        0: { cellWidth: 29 },
        1: { cellWidth: 32 },
        2: { cellWidth: 28 },
        3: { cellWidth: 21 },
        4: { cellWidth: 22 },
        5: { cellWidth: 22 },
        6: { cellWidth: 25, halign: "right" },
        7: { cellWidth: 25, halign: "right" },
        8: { cellWidth: 22, halign: "right" },
        9: { cellWidth: 22 },
      },

      showHead: "everyPage",
    });
  }

  const dateSuffix = new Date().toISOString().slice(0, 10);

  savePdf(
    doc,
    `liste-factures-${dateSuffix}.pdf`,
  );
}

// =====================================================
// SINGLE INVOICE DETAIL PDF
// =====================================================

export function exportInvoiceDetailsToPdf(
  invoice: Invoice,
): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  doc.setProperties({
    title: `Facture ${invoice.invoiceNumber}`,
    subject: "Detail d'une facture StockManager",
    author: "StockManager",
  });

  let y = addDocumentHeader(
    doc,
    "DETAIL DE FACTURE",
    invoice.invoiceNumber,
  );

  const party = invoice.supplier ?? invoice.customer;
  const pageWidth = doc.internal.pageSize.getWidth();

  // =====================================================
  // GENERAL INFORMATION
  // =====================================================

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.primary);
  doc.text("INFORMATIONS GENERALES", 12, y + 2);

  y += 8;

  const generalInfo = [
    ["Numero", invoice.invoiceNumber],
    ["Type", getInvoiceTypeLabel(invoice.type)],
    ["Origine", getInvoiceSourceLabel(invoice.source)],
    ["Statut", getInvoiceStatusLabel(invoice.status)],
    ["Date de facture", formatDate(invoice.invoiceDate)],
    ["Date d'echeance", formatDate(invoice.dueDate)],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    body: generalInfo,
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 2,
      textColor: COLORS.primary,
    },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: "bold" },
      1: { cellWidth: 120 },
    },
  });

  y = getTableEndY(doc, y) + 7;

  // =====================================================
  // SUPPLIER / CUSTOMER
  // =====================================================

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.primary);
  doc.text(
    invoice.type === "PURCHASE"
      ? "FOURNISSEUR"
      : "CLIENT",
    12,
    y,
  );

  y += 5;

  const partyInfo = [
    ["Nom", party?.name ?? "—"],
    ["Adresse", party?.address ?? "—"],
    ["Telephone", party?.phone ?? "—"],
    ["Email", party?.email ?? "—"],
  ];

  if (party?.taxNumber) {
    partyInfo.push(["Matricule fiscal", party.taxNumber]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    body: partyInfo,
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 2,
      textColor: COLORS.primary,
    },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: "bold" },
      1: { cellWidth: 120 },
    },
  });

  y = getTableEndY(doc, y) + 8;

  // =====================================================
  // INVOICE ITEMS
  // =====================================================

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.primary);
  doc.text("LIGNES DE FACTURE", 12, y);

  y += 4;

  const items = invoice.items ?? [];

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },

    head: [[
      "REFERENCE",
      "PRODUIT",
      "QUANTITE",
      "PRIX UNITAIRE",
      "SOUS-TOTAL",
    ]],

    body: items.length > 0
      ? items.map((item) => [
          item.product?.reference ?? "—",
          item.product?.name ?? "—",
          String(item.quantity),
          formatPrice(item.unitPrice),
          formatPrice(item.subtotal),
        ])
      : [["—", "Aucune ligne de facture", "—", "—", "—"]],

    theme: "grid",

    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 2.5,
      textColor: COLORS.primary,
      lineColor: COLORS.border,
      lineWidth: 0.15,
      overflow: "linebreak",
      valign: "middle",
    },

    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
    },

    alternateRowStyles: {
      fillColor: COLORS.light,
    },

    columnStyles: {
      0: { cellWidth: 31 },
      1: { cellWidth: 55 },
      2: { cellWidth: 22, halign: "center" },
      3: { cellWidth: 35, halign: "right" },
      4: { cellWidth: 35, halign: "right" },
    },

    showHead: "everyPage",
  });

  y = getTableEndY(doc, y) + 8;

  // =====================================================
  // TOTALS
  // =====================================================

  const remaining = Math.max(
    0,
    invoice.totalAmount - invoice.paidAmount,
  );

  autoTable(doc, {
    startY: y,
    margin: { left: pageWidth - 95, right: 12 },
    body: [
      ["Montant total", formatPrice(invoice.totalAmount)],
      ["Montant paye", formatPrice(invoice.paidAmount)],
      ["Reste a payer", formatPrice(remaining)],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 3,
      textColor: COLORS.primary,
      lineColor: COLORS.border,
      lineWidth: 0.15,
    },
    columnStyles: {
      0: { cellWidth: 48, fontStyle: "bold" },
      1: { cellWidth: 35, halign: "right" },
    },
  });

  y = getTableEndY(doc, y) + 8;

  // =====================================================
  // PAYMENTS
  // =====================================================

  const payments = invoice.debt?.payments ?? [];

  if (payments.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.primary);
    doc.text("HISTORIQUE DES PAIEMENTS", 12, y);

    y += 4;

    autoTable(doc, {
      startY: y,
      margin: { left: 12, right: 12, bottom: 16 },

      head: [[
        "DATE",
        "MONTANT",
        "MODE",
        "REFERENCE",
        "NOTES",
      ]],

      body: payments.map((payment) => [
        formatDate(payment.paymentDate),
        formatPrice(payment.amount),
        payment.method ?? "—",
        payment.reference ?? "—",
        payment.notes ?? "—",
      ]),

      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 2,
        textColor: COLORS.primary,
        lineColor: COLORS.border,
        lineWidth: 0.15,
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: COLORS.secondary,
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: COLORS.light,
      },
      showHead: "everyPage",
    });

    y = getTableEndY(doc, y) + 8;
  }

  // =====================================================
  // STOCK MOVEMENTS
  // =====================================================

  const movements = invoice.stockMovements ?? [];

  if (movements.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.primary);

    doc.text("MOUVEMENTS DE STOCK ASSOCIES", 12, y);

    y += 4;

    autoTable(doc, {
      startY: y,
      margin: { left: 12, right: 12, bottom: 16 },

      head: [[
        "DATE",
        "PRODUIT",
        "TYPE",
        "QUANTITE",
        "REFERENCE",
      ]],

      body: movements.map((movement) => [
        formatDateTime(movement.createdAt),
        movement.product?.name ?? "—",
        getMovementTypeLabel(movement.type),
        String(movement.quantity),
        movement.reference ?? "—",
      ]),

      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 2,
        textColor: COLORS.primary,
        lineColor: COLORS.border,
        lineWidth: 0.15,
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: COLORS.secondary,
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: COLORS.light,
      },
      showHead: "everyPage",
    });

    y = getTableEndY(doc, y) + 8;
  }

  // =====================================================
  // NOTES AND DOCUMENTS
  // =====================================================

  if (invoice.notes) {
    const pageHeight = doc.internal.pageSize.getHeight();

    if (y > pageHeight - 25) {
      doc.addPage();
      y = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.primary);
    doc.text("NOTES", 12, y);

    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);

    const noteLines = doc.splitTextToSize(
      invoice.notes,
      pageWidth - 24,
    );

    doc.text(noteLines, 12, y);
    y += noteLines.length * 4 + 5;
  }

  const documents = invoice.documents ?? [];

  if (documents.length > 0) {
    const pageHeight = doc.internal.pageSize.getHeight();

    if (y > pageHeight - 25) {
      doc.addPage();
      y = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.primary);

    doc.text(
      `Documents associes : ${documents.length}`,
      12,
      y,
    );

    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);

    for (const document of documents) {
      doc.text(
        `- ${document.originalName} (${formatDate(document.createdAt)})`,
        12,
        y,
      );

      y += 4;
    }
  }

  savePdf(
    doc,
    `facture-${invoice.invoiceNumber}.pdf`,
  );
}
