
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import type { Product } from "./productService";

export interface ProductPdfFilters {
  search: string;
  category: string;
  availability: string;
}

function formatPrice(value: number): string {
  return `${value.toFixed(3)} DT`;
}

function getActiveFilters(filters: ProductPdfFilters): string[] {
  const activeFilters: string[] = [];

  if (filters.search.trim()) {
    activeFilters.push(`Recherche : ${filters.search.trim()}`);
  }

  if (filters.category !== "Toutes") {
    activeFilters.push(`Catégorie : ${filters.category}`);
  }

  if (filters.availability !== "Tous les stocks") {
    activeFilters.push(`Disponibilité : ${filters.availability}`);
  }

  return activeFilters;
}

/**
 * Génère un catalogue PDF à partir des produits déjà filtrés
 * dans ProductsPage.tsx.
 */
export function exportProductsToPdf(
  products: Product[],
  filters: ProductPdfFilters
): void {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const now = new Date();

  doc.setProperties({
    title: "Catalogue des produits",
    subject: "Export PDF du catalogue StockManager",
    author: "StockManager",
    creator: "StockManager",
  });

  // =====================================================
  // DOCUMENT HEADER
  // =====================================================

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(71, 84, 101);

  doc.text("CATALOGUE DES PRODUITS", margin, 17);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(110, 120, 135);

  doc.text(
    "StockManager - Gestion des produits et du stock",
    margin,
    23
  );

  const formattedDate = new Intl.DateTimeFormat("fr-TN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(now);

  doc.text(
    `Date d'edition : ${formattedDate}`,
    pageWidth - margin,
    17,
    { align: "right" }
  );

  // =====================================================
  // EXPORT SUMMARY AND FILTERS
  // =====================================================

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(71, 84, 101);

  doc.text(
    `Nombre de produits : ${products.length}`,
    margin,
    32
  );

  const activeFilters = getActiveFilters(filters);

  let startY = 39;

  if (activeFilters.length > 0) {
    const filterText = `Filtres appliques : ${activeFilters.join(" | ")}`;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(90, 100, 115);

    const filterLines = doc.splitTextToSize(
      filterText,
      pageWidth - margin * 2
    );

    doc.text(filterLines, margin, 38);

    startY = 38 + filterLines.length * 4 + 4;
  }

  // =====================================================
  // EMPTY RESULT
  // =====================================================

  if (products.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(11);
    doc.setTextColor(130, 130, 130);

    doc.text(
      "Aucun produit ne correspond aux filtres appliques.",
      pageWidth / 2,
      65,
      { align: "center" }
    );
  } else {
    // =====================================================
    // PRODUCTS TABLE
    // =====================================================

    const tableBody = products.map((product) => [
      product.name,
      product.reference,
      product.category,
      formatPrice(product.purchasePrice),
      formatPrice(product.salePrice),
      String(product.stock),
      product.status,
    ]);

    autoTable(doc, {
      startY,
      margin: {
        left: margin,
        right: margin,
        bottom: 15,
      },

      head: [[
        "PRODUIT",
        "REFERENCE",
        "CATEGORIE",
        "PRIX D'ACHAT",
        "PRIX DE VENTE",
        "QUANTITE",
        "STATUT",
      ]],

      body: tableBody,

      theme: "grid",

      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 2.5,
        textColor: [55, 65, 81],
        lineColor: [220, 225, 232],
        lineWidth: 0.15,
        valign: "middle",
        overflow: "linebreak",
      },

      headStyles: {
        fillColor: [71, 84, 101],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
        halign: "center",
      },

      alternateRowStyles: {
        fillColor: [246, 248, 251],
      },

      columnStyles: {
        0: { cellWidth: 48, halign: "left" },
        1: { cellWidth: 36, halign: "center" },
        2: { cellWidth: 35, halign: "left" },
        3: { cellWidth: 34, halign: "right" },
        4: { cellWidth: 34, halign: "right" },
        5: { cellWidth: 25, halign: "center" },
        6: { cellWidth: 25, halign: "center" },
      },

      showHead: "everyPage",
    });
  }

  // =====================================================
  // FOOTER AND PAGE NUMBERS
  // =====================================================

  const totalPages = doc.getNumberOfPages();

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    doc.setDrawColor(220, 225, 232);
    doc.setLineWidth(0.2);

    doc.line(
      margin,
      pageHeight - 12,
      pageWidth - margin,
      pageHeight - 12
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 145);

    doc.text(
      "StockManager - Catalogue des produits",
      margin,
      pageHeight - 7
    );

    doc.text(
      `Page ${page} / ${totalPages}`,
      pageWidth - margin,
      pageHeight - 7,
      { align: "right" }
    );
  }

  // =====================================================
  // DOWNLOAD PDF
  // =====================================================

  const dateSuffix = now.toISOString().slice(0, 10);

  doc.save(`catalogue-produits-${dateSuffix}.pdf`);
}
