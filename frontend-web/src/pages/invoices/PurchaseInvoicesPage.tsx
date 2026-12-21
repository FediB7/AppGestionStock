import { useEffect, useMemo, useState } from "react";

import {
  Search,
  ScanLine,
  FileText,
  MoreHorizontal,
  Download,
} from "lucide-react";

import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

import {
  getAllInvoices,
  getInvoiceById,
  applyStockToInvoice,
  type Invoice,
  type InvoiceFilters,
} from "../../services/invoiceService";

// =====================================================
// FORMATTERS
// =====================================================

function getInvoiceParty(invoice: Invoice): string {
  return invoice.supplier?.name ?? invoice.customer?.name ?? "—";
}

function getInvoiceTypeLabel(type: Invoice["type"]): string {
  return type === "PURCHASE" ? "Facture fournisseur" : "Facture client";
}

function getInvoiceSourceLabel(source: Invoice["source"]): string {
  const labels: Record<Invoice["source"], string> = {
    MANUAL: "Ajout manuel",
    SCAN: "Scannée",
    IMPORT: "Importée",
  };

  return labels[source];
}

function getInvoiceStatusLabel(status: Invoice["status"]): string {
  const labels: Record<Invoice["status"], string> = {
    DRAFT: "Brouillon",
    UNPAID: "En attente",
    PARTIALLY_PAID: "Partiellement payée",
    PAID: "Payée",
    CANCELLED: "Annulée",
  };

  return labels[status];
}

function formatInvoiceAmount(amount: number): string {
  return `${new Intl.NumberFormat("fr-TN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(amount)} DT`;
}

function formatInvoiceDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("fr-TN", {
    dateStyle: "medium",
    timeZone: "Africa/Tunis",
  }).format(date);
}

// =====================================================
// API ERROR HELPER
// =====================================================

function getApiErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const apiError = error as {
      response?: {
        data?: {
          message?: string;
        };
      };
    };

    if (apiError.response?.data?.message) {
      return apiError.response.data.message;
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Une erreur inattendue est survenue.";
}

// =====================================================
// PAGE
// =====================================================

export default function PurchaseInvoicesPage() {
  // Data
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  // Loading and error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [type, setType] = useState("Toutes");
  const [source, setSource] = useState("Toutes");
  const [status, setStatus] = useState("Tous");

  // PDF export state
  const [exportingInvoiceId, setExportingInvoiceId] = useState<string | null>(null);

  // Stock application state
  const [applyingInvoiceId, setApplyingInvoiceId] = useState<string | null>(null);
  const [stockActionMessage, setStockActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // =====================================================
  // LOAD INVOICES FROM BACKEND
  // =====================================================

  useEffect(() => {
    let cancelled = false;

    getAllInvoices()
      .then((data) => {
        if (!cancelled) {
          setInvoices(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // =====================================================
  // STATISTICS
  // =====================================================

  const scannedInvoices = invoices.filter(
    (invoice) => invoice.source === "SCAN"
  ).length;

  const manualInvoices = invoices.filter(
    (invoice) => invoice.source === "MANUAL"
  ).length;

  // =====================================================
  // SEARCH AND FILTERS
  // =====================================================

  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const party = getInvoiceParty(invoice);

      const matchesSearch = `${invoice.invoiceNumber} ${party}`
        .toLowerCase()
        .includes(search.trim().toLowerCase());

      const matchesType =
        type === "Toutes" ||
        (type === "Facture fournisseur" && invoice.type === "PURCHASE") ||
        (type === "Facture client" && invoice.type === "SALE");

      const matchesSource =
        source === "Toutes" ||
        (source === "Scannée" && invoice.source === "SCAN") ||
        (source === "Ajout manuel" && invoice.source === "MANUAL") ||
        (source === "Importée" && invoice.source === "IMPORT");

      const matchesStatus =
        status === "Tous" ||
        (status === "Payée" && invoice.status === "PAID") ||
        (status === "Partiellement payée" && invoice.status === "PARTIALLY_PAID") ||
        (status === "En attente" && invoice.status === "UNPAID") ||
        (status === "Brouillon" && invoice.status === "DRAFT") ||
        (status === "Annulée" && invoice.status === "CANCELLED");

      return matchesSearch && matchesType && matchesSource && matchesStatus;
    });
  }, [invoices, search, type, source, status]);

  // =====================================================
  // RESET FILTERS
  // =====================================================

  const resetFilters = () => {
    setSearch("");
    setType("Toutes");
    setSource("Toutes");
    setStatus("Tous");
  };

  // =====================================================
  // GET ACTIVE API FILTERS
  // =====================================================

  const getActiveInvoiceFilters = (): InvoiceFilters => {
    const filters: InvoiceFilters = {};

    if (type === "Facture fournisseur") {
      filters.type = "PURCHASE";
    } else if (type === "Facture client") {
      filters.type = "SALE";
    }

    if (source === "Scannée") {
      filters.source = "SCAN";
    } else if (source === "Ajout manuel") {
      filters.source = "MANUAL";
    } else if (source === "Importée") {
      filters.source = "IMPORT";
    }

    if (status === "Payée") {
      filters.status = "PAID";
    } else if (status === "Partiellement payée") {
      filters.status = "PARTIALLY_PAID";
    } else if (status === "En attente") {
      filters.status = "UNPAID";
    } else if (status === "Brouillon") {
      filters.status = "DRAFT";
    } else if (status === "Annulée") {
      filters.status = "CANCELLED";
    }

    return filters;
  };

  // =====================================================
  // EXPORT INVOICE LIST PDF
  // =====================================================

  const handleExportInvoicesPdf = async () => {
    try {
      const { exportInvoicesToPdf } = await import(
        "../../services/documentPdfExport"
      );

      exportInvoicesToPdf(filteredInvoices, {
        ...getActiveInvoiceFilters(),
        search: search.trim(),
      });
    } catch (err) {
      console.error("Erreur export liste factures :", err);
      window.alert("Impossible de générer le PDF des factures.");
    }
  };

  // =====================================================
  // EXPORT SINGLE INVOICE DETAIL PDF
  // =====================================================

  const handleExportInvoiceDetailsPdf = async (invoiceId: string) => {
    setExportingInvoiceId(invoiceId);

    try {
      const invoice = await getInvoiceById(invoiceId);

      const { exportInvoiceDetailsToPdf } = await import(
        "../../services/documentPdfExport"
      );

      exportInvoiceDetailsToPdf(invoice);
    } catch (err) {
      console.error("Erreur export détail facture :", err);
      window.alert("Impossible de générer le PDF de cette facture.");
    } finally {
      setExportingInvoiceId(null);
    }
  };

  // =====================================================
  // APPLY STOCK TO PURCHASE OR SALE INVOICE
  // =====================================================

  const handleApplyStock = async (invoice: Invoice) => {
    const hasExistingMovements =
      (invoice._count?.stockMovements ?? 0) > 0;

    // Frontend guard. The backend remains the authoritative protection.
    if (
      invoice.stockMode !== "STOCK_LINKED" ||
      invoice.stockAppliedAt !== null ||
      hasExistingMovements ||
      invoice.status === "DRAFT" ||
      invoice.status === "CANCELLED" ||
      invoice.archivedAt !== null
    ) {
      return;
    }

    const operationLabel =
      invoice.type === "PURCHASE" ? "l'approvisionnement" : "la vente";

    const stockEffect =
      invoice.type === "PURCHASE"
        ? "Cette opération augmentera le stock des produits de la facture."
        : "Cette opération diminuera le stock des produits de la facture. Si le stock est insuffisant, la vente sera refusée.";

    const confirmed = window.confirm(
      `Voulez-vous confirmer ${operationLabel} de la facture ${invoice.invoiceNumber} ?\n\n${stockEffect}`
    );

    if (!confirmed) {
      return;
    }

    setApplyingInvoiceId(invoice.id);
    setStockActionMessage(null);

    try {
      await applyStockToInvoice(invoice.id);

      const successText =
        invoice.type === "PURCHASE"
          ? `L'approvisionnement de la facture ${invoice.invoiceNumber} a été appliqué avec succès.`
          : `La vente ${invoice.invoiceNumber} a été validée et le stock a été diminué.`;

      setStockActionMessage({
        type: "success",
        text: successText,
      });

      try {
        const refreshedInvoices = await getAllInvoices();
        setInvoices(refreshedInvoices);
      } catch (refreshError) {
        console.error(
          "Erreur lors du rafraîchissement des factures :",
          refreshError
        );

        setStockActionMessage({
          type: "success",
          text: `${successText} Actualisez la page pour rafraîchir la liste des factures.`,
        });
      }
    } catch (err: unknown) {
      setStockActionMessage({
        type: "error",
        text: getApiErrorMessage(err),
      });
    } finally {
      setApplyingInvoiceId(null);
    }
  };

  // =====================================================
  // STOCK STATUS DISPLAY
  // =====================================================

  const renderStockStatus = (invoice: Invoice) => {
    if (invoice.stockMode === "ARCHIVE_ONLY") {
      return (
        <p className="text-xs text-gray-500">
          Facture d'archive — aucun impact sur le stock.
        </p>
      );
    }

    const hasExistingMovements =
      (invoice._count?.stockMovements ?? 0) > 0;

    if (invoice.stockAppliedAt || hasExistingMovements) {
      return (
        <p className="text-xs font-medium text-emerald-600">
          ✓ {invoice.type === "PURCHASE"
            ? "Approvisionnement déjà appliqué au stock"
            : "Vente validée — stock déjà déduit"}
        </p>
      );
    }

    if (
      invoice.status === "DRAFT" ||
      invoice.status === "CANCELLED" ||
      invoice.archivedAt
    ) {
      return (
        <p className="text-xs text-gray-500">
          Validation du stock indisponible pour cette facture.
        </p>
      );
    }

    return (
      <button
        type="button"
        onClick={() => handleApplyStock(invoice)}
        disabled={applyingInvoiceId === invoice.id}
        className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          invoice.type === "PURCHASE"
            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            : "bg-blue-50 text-blue-700 hover:bg-blue-100"
        }`}
      >
        {applyingInvoiceId === invoice.id
          ? "Validation en cours..."
          : invoice.type === "PURCHASE"
            ? "Valider l'approvisionnement"
            : "Valider la vente"}
      </button>
    );
  };

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <PageHeader
        title="Factures"
        description="Consultez les documents et leur état de traitement."
        actions={
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg bg-brand px-4 py-3 text-xs font-medium text-white transition-colors hover:bg-secondary"
          >
            <ScanLine size={16} />
            Scanner une facture
          </button>
        }
      />

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          title="Toutes les factures"
          value={String(invoices.length)}
          description="Factures enregistrées"
          accent="text-secondary"
        />
        <StatCard
          title="Scannées"
          value={String(scannedInvoices)}
          description="Importées depuis un document"
        />
        <StatCard
          title="Ajoutées manuellement"
          value={String(manualInvoices)}
          description="Factures saisies directement"
        />
      </div>

      {/* SEARCH AND FILTERS */}
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex min-w-[230px] flex-1 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5">
          <Search size={16} className="text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher par numéro, client ou fournisseur..."
            className="w-full text-sm outline-none"
          />
        </div>

        <select
          value={type}
          onChange={(event) => setType(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand"
        >
          <option value="Toutes">Tous les types</option>
          <option value="Facture fournisseur">Facture fournisseur</option>
          <option value="Facture client">Facture client</option>
        </select>

        <select
          value={source}
          onChange={(event) => setSource(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand"
        >
          <option value="Toutes">Toutes les origines</option>
          <option value="Scannée">Scannée</option>
          <option value="Ajout manuel">Ajout manuel</option>
          <option value="Importée">Importée</option>
        </select>

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand"
        >
          <option value="Tous">Tous les statuts</option>
          <option value="Payée">Payée</option>
          <option value="Partiellement payée">Partiellement payée</option>
          <option value="En attente">En attente</option>
          <option value="Brouillon">Brouillon</option>
          <option value="Annulée">Annulée</option>
        </select>

        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-medium text-secondary hover:underline"
        >
          Réinitialiser
        </button>
      </section>

      {/* INVOICES LIST */}
      <section>
        {stockActionMessage && (
          <div
            role="status"
            className={`mb-4 rounded-xl border p-4 text-sm ${
              stockActionMessage.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {stockActionMessage.text}
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-brand">Liste des factures</h2>
            <p className="mt-1 text-xs text-gray-500">
              Consultez les documents et leur état de traitement.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-lavender px-3 py-1 text-xs font-medium text-secondary">
              {filteredInvoices.length} factures
            </span>
            <button
              type="button"
              onClick={handleExportInvoicesPdf}
              disabled={loading || Boolean(error)}
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-secondary transition-colors hover:bg-lavender disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={15} />
              Exporter la liste PDF
            </button>
          </div>
        </div>

        {loading && (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
            <p className="text-sm text-gray-500">Chargement des factures...</p>
          </div>
        )}

        {error && !loading && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm font-medium text-red-600">
              Erreur lors du chargement des factures
            </p>
            <p className="mt-2 text-xs text-red-500">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {filteredInvoices.map((invoice) => (
                <article
                  key={invoice.id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-sm"
                >
                  {/* MAIN INFORMATION */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lavender text-secondary">
                        <FileText size={21} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-brand">
                          {invoice.invoiceNumber}
                        </h3>
                        <p className="mt-1 truncate text-xs text-gray-500">
                          {getInvoiceParty(invoice)}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={getInvoiceStatusLabel(invoice.status)} />
                  </div>

                  {/* TYPE AND SOURCE */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-medium text-blue-700">
                      {getInvoiceTypeLabel(invoice.type)}
                    </span>
                    <span className="rounded-full bg-lavender px-3 py-1 text-[10px] font-medium text-secondary">
                      {getInvoiceSourceLabel(invoice.source)}
                    </span>
                  </div>

                  <div className="my-4 border-t border-gray-100" />

                  {/* AMOUNT AND DATE */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-medium text-gray-400">
                        MONTANT TOTAL
                      </p>
                      <p className="mt-1 text-base font-bold text-brand">
                        {formatInvoiceAmount(invoice.totalAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium text-gray-400">
                        DATE DE FACTURE
                      </p>
                      <p className="mt-1 text-sm font-medium text-brand">
                        {formatInvoiceDate(invoice.invoiceDate)}
                      </p>
                    </div>
                  </div>

                  {/* STOCK STATUS AND ACTION */}
                  {invoice.stockMode && (
                    <div className="mt-4">{renderStockStatus(invoice)}</div>
                  )}

                  <div className="my-4 border-t border-gray-100" />

                  {/* ACTIONS */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[10px] font-medium text-emerald-600">
                      Facture enregistrée
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportInvoiceDetailsPdf(invoice.id)}
                        disabled={exportingInvoiceId === invoice.id}
                        className="flex items-center gap-2 rounded-lg bg-lavender px-3 py-2 text-xs font-medium text-secondary hover:bg-[#e4e0ff] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Download size={14} />
                        {exportingInvoiceId === invoice.id
                          ? "Génération..."
                          : "PDF détail"}
                      </button>

                      <button
                        type="button"
                        className="cursor-pointer rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-brand transition-all duration-200 hover:border-secondary hover:bg-lavender hover:text-secondary active:scale-95"
                      >
                        Modifier
                      </button>

                      <button
                        type="button"
                        aria-label="Plus d'actions"
                        className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
                      >
                        <MoreHorizontal size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {filteredInvoices.length === 0 && (
              <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
                <FileText size={32} className="mx-auto text-gray-300" />
                <p className="mt-3 text-sm font-medium text-brand">
                  Aucune facture trouvée
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Essayez de modifier vos critères de recherche.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 text-xs font-medium text-secondary hover:underline"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
