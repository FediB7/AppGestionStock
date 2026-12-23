import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  CalendarDays,
  ArrowRight,
  Package,
  Wallet,
  AlertTriangle,
  XCircle,
} from "lucide-react";

import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

import {
  dashboardStats,
  stockActivity,
} from "../../data/mockData";

import {
  getLowStockProducts,
  type LowStockProduct,
} from "../../services/stockService";

import {
  getDashboardStats,
  type DashboardStats,
} from "../../services/dashboardService";

import {
  getAllMovements,
  type StockMovement,
} from "../../services/movementService";

const statIcons = [
  <Wallet key="stock-value" size={18} />,
  <Package key="products-count" size={18} />,
  <AlertTriangle key="low-stock" size={18} />,
  <XCircle key="out-of-stock" size={18} />,
];

function getAlertLabel(status: LowStockProduct["status"]): string {
  switch (status) {
    case "OUT_OF_STOCK":
      return "Rupture";
    case "AT_THRESHOLD":
      return "Seuil atteint";
    case "LOW_STOCK":
      return "Faible";
  }
}

function formatDT(millimes: number): string {
  return new Intl.NumberFormat("fr-TN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(millimes / 1000) + " DT";
}


function formatMovementDate(date: string): string {
  return new Intl.DateTimeFormat("fr-TN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Africa/Tunis",
  }).format(new Date(date));
}

function formatMovementSource(source: string): string {
  return source.replaceAll("_", " ").toLowerCase();
}
export default function DashboardPage() {
  const [lowStockProducts, setLowStockProducts] = useState<LowStockProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<DashboardStats | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(true);
  const [movementsError, setMovementsError] = useState<string | null>(null);

  const loadLowStock = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const products = await getLowStockProducts();
      setLowStockProducts(products);
    } catch (err) {
      console.error("Erreur lors du chargement des alertes :", err);
      setError("Impossible de charger les alertes de stock.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      setDashboardLoading(true);
      setDashboardError(null);
      const stats = await getDashboardStats();
      setDashboard(stats);
    } catch (err) {
      console.error("Erreur lors du chargement du dashboard :", err);
      setDashboardError("Impossible de charger les statistiques.");
    } finally {
      setDashboardLoading(false);
    }
  }, []);


  const loadMovements = useCallback(async () => {
    try {
      setMovementsLoading(true);
      setMovementsError(null);

      const data = await getAllMovements();
      setMovements(data.slice(0, 5));
    } catch (err) {
      console.error("Erreur lors du chargement des mouvements :", err);
      setMovementsError("Impossible de charger les derniers mouvements.");
    } finally {
      setMovementsLoading(false);
    }
  }, []);
  useEffect(() => {
    void loadLowStock();
    void loadDashboard();
    void loadMovements();
  }, [loadLowStock, loadDashboard, loadMovements]);

  const lowStockCount = lowStockProducts.filter(
    (product) => product.status !== "OUT_OF_STOCK"
  ).length;

  const outOfStockCount = lowStockProducts.filter(
    (product) => product.status === "OUT_OF_STOCK"
  ).length;

  const stockDescription = dashboard?.stock.comparisonAvailable
    ? dashboard.stock.changePercent === null
      ? "Aucune valeur précédente positive pour calculer le pourcentage"
      : `${dashboard.stock.changePercent > 0 ? "+" : ""}${dashboard.stock.changePercent}% par rapport au mois précédent`
    : "Comparaison historique indisponible";

  const productDescription = dashboard
    ? `${dashboard.products.createdThisMonth} ce mois · ${dashboard.products.createdPreviousMonth} le mois précédent`
    : "Chargement des statistiques...";

  const displayedStats = dashboardStats.map((stat, index) => {
    if (index === 0) {
      return {
        ...stat,
        title: "Valeur du stock",
        value: dashboardLoading
          ? "..."
          : dashboardError
            ? "Indisponible"
            : dashboard
              ? formatDT(dashboard.stock.valueMillimes)
              : "—",
        description: dashboardError
          ? dashboardError
          : stockDescription,
      };
    }

    if (index === 1) {
      return {
        ...stat,
        title: "Produits enregistr\u00e9s",
        value: dashboardLoading
          ? "..."
          : dashboardError
            ? "Indisponible"
            : String(dashboard?.products.createdThisMonth ?? "—"),
        description: dashboardError
          ? dashboardError
          : productDescription,
      };
    }

    if (index === 2) {
      return {
        ...stat,
        value: isLoading ? "..." : String(lowStockCount),
        description: "Produits à réapprovisionner",
      };
    }

    if (index === 3) {
      return {
        ...stat,
        value: isLoading ? "..." : String(outOfStockCount),
        description: "Produits en rupture",
      };
    }

    return stat;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vue générale"
        description="Voici un aperçu de l'activité de votre magasin."
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
            <CalendarDays size={16} className="text-secondary" />
            {new Intl.DateTimeFormat("fr-TN", {
              dateStyle: "long",
              timeZone: "Africa/Tunis",
            }).format(new Date())}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {displayedStats.map((stat, index) => (
          <StatCard
            key={stat.title}
            {...stat}
            icon={statIcons[index]}
            accent={
              index === 3
                ? "text-red-500"
                : index === 2
                  ? "text-amber-600"
                  : "text-emerald-600"
            }
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="rounded-2xl border border-gray-200 bg-white p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-brand">Activité du stock</h2>
              <p className="mt-1 text-xs text-gray-500">
                Entrées et sorties sur les 12 derniers mois
              </p>
            </div>
            <span className="rounded-full bg-lavender px-3 py-1 text-xs text-secondary">
              2026
            </span>
          </div>

          <div className="mt-5 flex gap-5 text-xs text-gray-500">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-soft-blue" />
              Entrées
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-coral" />
              Sorties
            </span>
          </div>

          <div className="mt-6 flex h-52 items-end justify-between gap-2">
            {stockActivity.map((item) => (
              <div
                key={item.month}
                className="flex h-full flex-1 flex-col items-center justify-end gap-2"
              >
                <div
                  className={`w-full max-w-8 rounded-t-md ${
                    item.month === "Oct" ? "bg-coral" : "bg-soft-blue"
                  }`}
                  style={{ height: `${item.value}%` }}
                />
                <span className="text-[10px] text-gray-400">{item.month}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-brand">Alertes de stock</h2>
            <span className="rounded-full bg-red-50 px-3 py-1 text-xs text-red-500">
              {isLoading ? "..." : `${lowStockProducts.length} alertes`}
            </span>
          </div>

          <div className="mt-6 space-y-5">
            {isLoading && (
              <p className="text-sm text-gray-500">Chargement des alertes...</p>
            )}

            {!isLoading && error && (
              <div className="rounded-lg bg-red-50 p-3">
                <p className="text-sm text-red-600">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadLowStock()}
                  className="mt-2 text-xs font-semibold text-red-700 hover:underline"
                >
                  Réessayer
                </button>
              </div>
            )}

            {!isLoading && !error && lowStockProducts.length === 0 && (
              <div className="rounded-lg bg-emerald-50 p-4 text-center">
                <Package className="mx-auto text-emerald-600" size={24} />
                <p className="mt-2 text-sm font-medium text-emerald-700">
                  Aucun stock faible
                </p>
                <p className="mt-1 text-xs text-emerald-600">
                  Tous les produits respectent leur seuil minimal.
                </p>
              </div>
            )}

            {!isLoading && !error && lowStockProducts.map((product) => (
              <div key={product.id} className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                      product.status === "OUT_OF_STOCK" ? "bg-coral" : "bg-amber-500"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-brand">
                      {product.name}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      Stock : {product.quantity} · Seuil : {product.minQuantity}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      {product.category.name}
                    </p>
                  </div>
                </div>
                <StatusBadge status={getAlertLabel(product.status)} />
              </div>
            ))}
          </div>

          {!isLoading && !error && lowStockProducts.length > 0 && (
            <Link
              to="/produits"
              className="mt-6 flex items-center gap-2 text-xs font-medium text-secondary hover:underline"
            >
              Voir les produits à réapprovisionner
              <ArrowRight size={14} />
            </Link>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between p-5">
          <div>
            <h2 className="font-bold text-brand">Derniers mouvements</h2>
            <p className="mt-1 text-xs text-gray-500">
              Historique récent des opérations de stock
            </p>
          </div>

          <Link
            to="/mouvements"
            className="flex items-center gap-1 text-xs font-medium text-secondary hover:underline"
          >
            Voir tout
            <ArrowRight size={14} />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left">
            <thead className="bg-gray-50 text-[10px] text-gray-500">
              <tr>
                <th className="px-5 py-3">PRODUIT</th>
                <th className="px-5 py-3">TYPE</th>
                <th className="px-5 py-3">QUANTITÉ</th>
                <th className="px-5 py-3">DATE</th>
                <th className="px-5 py-3">SOURCE</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">

              {movementsLoading && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-gray-500">
                    Chargement des mouvements...
                  </td>
                </tr>
              )}

              {!movementsLoading && movementsError && (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center">
                    <p className="text-sm text-red-600">{movementsError}</p>

                    <button
                      type="button"
                      onClick={() => void loadMovements()}
                      className="mt-2 text-xs font-semibold text-secondary hover:underline"
                    >
                      RÃ©essayer
                    </button>
                  </td>
                </tr>
              )}

              {!movementsLoading && !movementsError && movements.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-gray-500">
                    Aucun mouvement de stock enregistré.
                  </td>
                </tr>
              )}

              {!movementsLoading && !movementsError && movements.map((movement) => (
                <tr key={movement.id} className="text-sm">

                  <td className="px-5 py-4">
                    <p className="font-medium text-brand">
                      {movement.product.name}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      {movement.product.reference}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge
                      status={movement.type === "IN" ? "Entrée" : "Sortie"}
                    />
                  </td>

                  <td className="px-5 py-4 font-medium text-brand">
                    {movement.type === "IN" ? "+" : "-"}{movement.quantity}
                  </td>

                  <td className="px-5 py-4 text-gray-500">
                    {formatMovementDate(movement.createdAt)}
                  </td>

                  <td className="px-5 py-4 text-gray-500">
                    <span className="capitalize">
                      {formatMovementSource(movement.source)}
                    </span>

                    {movement.reason && (
                      <p className="mt-1 text-xs text-gray-400">
                        {movement.reason}
                      </p>
                    )}
                  </td>

                </tr>
              ))}

            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
