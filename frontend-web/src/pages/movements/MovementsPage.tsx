import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Download,
  Filter,
  Package,
  RefreshCw
} from "lucide-react";

import {
  getAllMovements,
  type MovementType,
  type StockMovement
} from "../../services/movementService";
import { getAllProducts, type Product } from "../../services/productService";

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || error.message || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

function getSourceLabel(source: string): string {
  switch (source) {
    case "PRODUCT": return "Ajout du produit";
    case "INVOICE": return "Facture fournisseur / client";
    case "SALE": return "Vente en magasin";
    case "MANUAL": return "Ancien mouvement manuel";
    default: return source || "—";
  }
}

export default function MovementsPage() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [typeFilter, setTypeFilter] = useState<MovementType | "ALL">("ALL");
  const [productFilter, setProductFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [productsError, setProductsError] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      setProductsLoading(true);
      setProductsError("");
      setProducts(await getAllProducts());
    } catch (err) {
      console.error("Erreur lors du chargement des produits :", err);
      setProductsError(getApiErrorMessage(err, "Impossible de charger les produits."));
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const loadMovements = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getAllMovements({
        type: typeFilter === "ALL" ? undefined : typeFilter,
        productId: productFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined
      });
      setMovements(data);
    } catch (err) {
      console.error("Erreur lors du chargement des mouvements :", err);
      setError(getApiErrorMessage(err, "Impossible de charger les mouvements."));
    } finally {
      setLoading(false);
    }
  }, [typeFilter, productFilter, startDate, endDate]);

  useEffect(() => { void loadProducts(); }, [loadProducts]);
  useEffect(() => { void loadMovements(); }, [loadMovements]);

  const statistics = useMemo(() => ({
    totalMovements: movements.length,
    totalEntries: movements.filter((movement) => movement.type === "IN").reduce((sum, movement) => sum + movement.quantity, 0),
    totalExits: movements.filter((movement) => movement.type === "OUT").reduce((sum, movement) => sum + movement.quantity, 0)
  }), [movements]);

  function formatDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("fr-FR", {
      day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
    });
  }

  function resetFilters() {
    setTypeFilter("ALL");
    setProductFilter("");
    setStartDate("");
    setEndDate("");
  }

  async function handleExportPdf() {
    try {
      setExporting(true);
      const { exportMovementsToPdf } = await import("../../services/documentPdfExport");
      exportMovementsToPdf(movements, {
        type: typeFilter === "ALL" ? undefined : typeFilter,
        productId: productFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined
      });
    } catch (err) {
      console.error("Erreur lors de l'export PDF :", err);
      setError(getApiErrorMessage(err, "Impossible de générer le fichier PDF."));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#475465]">Historique des mouvements</h1>
          <p className="mt-1 text-sm text-gray-500">Les entrées et sorties sont générées automatiquement par les ajouts de produits, les factures et les ventes.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { void loadMovements(); }} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-[#556C96] hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualiser
          </button>
          <button type="button" onClick={handleExportPdf} disabled={exporting || loading} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#556C96] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#475465] disabled:cursor-not-allowed disabled:opacity-60">
            {exporting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {exporting ? "Génération..." : "Exporter PDF"}
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Cette page est un historique en lecture seule. Pour modifier le stock, ajoutez un produit, validez une facture fournisseur ou utilisez le bouton « Vendre » dans le catalogue des produits.
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><p className="text-sm text-gray-500">Mouvements</p><p className="mt-2 text-2xl font-bold text-[#475465]">{statistics.totalMovements}</p></div><div className="rounded-lg bg-[#EEEDFF] p-3"><Activity className="h-6 w-6 text-[#556C96]" /></div></div></div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><p className="text-sm text-gray-500">Quantités entrées</p><p className="mt-2 text-2xl font-bold text-green-600">{statistics.totalEntries}</p></div><div className="rounded-lg bg-green-50 p-3"><ArrowDownLeft className="h-6 w-6 text-green-600" /></div></div></div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><p className="text-sm text-gray-500">Quantités sorties</p><p className="mt-2 text-2xl font-bold text-red-600">{statistics.totalExits}</p></div><div className="rounded-lg bg-red-50 p-3"><ArrowUpRight className="h-6 w-6 text-red-600" /></div></div></div>
      </div>

      <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-2"><Filter className="h-5 w-5 text-[#556C96]" /><h2 className="font-semibold text-[#475465]">Filtrer les mouvements</h2></div><button type="button" onClick={resetFilters} className="inline-flex items-center gap-2 text-sm font-medium text-[#556C96] hover:text-[#475465]">Réinitialiser</button></div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div><label htmlFor="movement-type" className="mb-2 block text-sm font-medium text-gray-600">Type de mouvement</label><select id="movement-type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as MovementType | "ALL")} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700"><option value="ALL">Tous les mouvements</option><option value="IN">Entrées</option><option value="OUT">Sorties</option></select></div>
          <div><label htmlFor="movement-product" className="mb-2 block text-sm font-medium text-gray-600">Produit</label><select id="movement-product" value={productFilter} onChange={(event) => setProductFilter(event.target.value)} disabled={productsLoading} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 disabled:bg-gray-100"><option value="">{productsLoading ? "Chargement..." : "Tous les produits"}</option>{products.map((product) => <option key={product.id} value={product.id}>{product.reference} - {product.name}</option>)}</select>{productsError && <p className="mt-1 text-xs text-red-600">{productsError}</p>}</div>
          <div><label htmlFor="movement-start-date" className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-600"><CalendarDays className="h-4 w-4" />Date de début</label><input id="movement-start-date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700" /></div>
          <div><label htmlFor="movement-end-date" className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-600"><CalendarDays className="h-4 w-4" />Date de fin</label><input id="movement-end-date" type="date" min={startDate || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700" /></div>
        </div>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-semibold text-[#475465]">Historique des opérations</h2><p className="mt-1 text-xs text-gray-500">{loading ? "Chargement des mouvements..." : `${movements.length} mouvement(s) trouvé(s)`}</p></div>{loading && <RefreshCw className="h-5 w-5 animate-spin text-[#556C96]" />}</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-5 py-4 font-semibold">Date</th><th className="px-5 py-4 font-semibold">Produit</th><th className="px-5 py-4 font-semibold">Type</th><th className="px-5 py-4 font-semibold">Quantité</th><th className="px-5 py-4 font-semibold">Origine</th><th className="px-5 py-4 font-semibold">Motif</th><th className="px-5 py-4 font-semibold">Facture / référence</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? <tr><td colSpan={7} className="px-5 py-12 text-center text-gray-500">Chargement des mouvements...</td></tr> : error ? <tr><td colSpan={7} className="px-5 py-12 text-center text-red-500">Une erreur est survenue lors du chargement.</td></tr> : movements.length === 0 ? <tr><td colSpan={7} className="px-5 py-12 text-center"><div className="flex flex-col items-center gap-3"><div className="rounded-full bg-gray-100 p-4"><Package className="h-7 w-7 text-gray-400" /></div><p className="font-medium text-gray-600">Aucun mouvement trouvé</p><p className="text-sm text-gray-400">Les mouvements apparaîtront ici après une création de produit, une facture ou une vente.</p></div></td></tr> : movements.map((movement) => (
                <tr key={movement.id} className="transition hover:bg-gray-50">
                  <td className="whitespace-nowrap px-5 py-4 text-gray-600">{formatDate(movement.createdAt)}</td>
                  <td className="px-5 py-4"><p className="font-medium text-[#475465]">{movement.product?.name || "Produit inconnu"}</p><p className="mt-1 text-xs text-gray-400">Réf. : {movement.product?.reference || "—"}</p></td>
                  <td className="px-5 py-4">{movement.type === "IN" ? <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700"><ArrowDownLeft className="h-3.5 w-3.5" />Entrée</span> : <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700"><ArrowUpRight className="h-3.5 w-3.5" />Sortie</span>}</td>
                  <td className="px-5 py-4 font-semibold text-[#475465]">{movement.type === "IN" ? "+" : "-"}{movement.quantity}</td>
                  <td className="px-5 py-4 text-gray-600">{getSourceLabel(movement.source)}</td>
                  <td className="max-w-[240px] px-5 py-4 text-gray-600"><span className="line-clamp-2">{movement.reason || "—"}</span></td>
                  <td className="px-5 py-4 text-gray-600">{movement.invoice?.invoiceNumber || movement.reference || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
