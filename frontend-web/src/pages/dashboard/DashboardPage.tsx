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
  stockAlerts,
  recentMovements,
} from "../../data/mockData";

const statIcons = [
  <Package size={18} />,
  <Wallet size={18} />,
  <AlertTriangle size={18} />,
  <XCircle size={18} />,
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">

      {/* En-tête */}
      <PageHeader
        title="Vue générale"
        description="Voici un aperçu de l'activité de votre magasin."
        actions={
          <div className="flex items-center gap-2 rounded-xl
                          border border-gray-200 bg-white px-4 py-3 text-sm">
            <CalendarDays size={16} className="text-secondary" />
            6 décembre 2026
          </div>
        }
      />

      {/* Statistiques */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboardStats.map((stat, index) => (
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

      {/* Graphique et alertes */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">

        {/* Activité du stock */}
        <section className="rounded-2xl border border-gray-200
                            bg-white p-5 xl:col-span-2">

          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-brand">
                Activité du stock
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Entrées et sorties sur les 12 derniers mois
              </p>
            </div>

            <span className="rounded-full bg-lavender px-3 py-1
                             text-xs text-secondary">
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
                className="flex h-full flex-1 flex-col items-center
                           justify-end gap-2"
              >
                <div
                  className={`w-full max-w-8 rounded-t-md ${
                    item.month === "Oct"
                      ? "bg-coral"
                      : "bg-soft-blue"
                  }`}
                  style={{ height: `${item.value}%` }}
                />

                <span className="text-[10px] text-gray-400">
                  {item.month}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Alertes */}
        <section className="rounded-2xl border border-gray-200
                            bg-white p-5">

          <div className="flex items-center justify-between">
            <h2 className="font-bold text-brand">
              Alertes de stock
            </h2>

            <span className="rounded-full bg-red-50 px-3 py-1
                             text-xs text-red-500">
              {stockAlerts.length} alertes
            </span>
          </div>

          <div className="mt-6 space-y-5">
            {stockAlerts.map((alert) => (
              <div
                key={alert.name}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                      alert.status === "Rupture"
                        ? "bg-coral"
                        : "bg-amber-500"
                    }`}
                  />

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-brand">
                      {alert.name}
                    </p>

                    <p className="mt-1 text-xs text-gray-400">
                      Stock restant : {alert.quantity} unité(s)
                    </p>
                  </div>
                </div>

                <StatusBadge status={alert.status} />
              </div>
            ))}
          </div>

          <button
            type="button"
            className="mt-6 flex items-center gap-2 text-xs
                       font-medium text-secondary hover:underline"
          >
            Voir les produits à réapprovisionner
            <ArrowRight size={14} />
          </button>
        </section>
      </div>

      {/* Derniers mouvements */}
      <section className="overflow-hidden rounded-2xl border
                          border-gray-200 bg-white">

        <div className="flex items-center justify-between p-5">
          <div>
            <h2 className="font-bold text-brand">
              Derniers mouvements
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Historique récent des opérations de stock
            </p>
          </div>

          <button
            type="button"
            className="text-xs font-medium text-secondary"
          >
            Voir tout →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left">

            <thead className="bg-gray-50 text-[10px] text-gray-500">
              <tr>
                <th className="px-5 py-3">PRODUIT</th>
                <th className="px-5 py-3">TYPE</th>
                <th className="px-5 py-3">QUANTITÉ</th>
                <th className="px-5 py-3">DATE</th>
                <th className="px-5 py-3">UTILISATEUR</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {recentMovements.map((movement) => (
                <tr key={movement.id} className="text-sm">
                  <td className="px-5 py-4 font-medium text-brand">
                    {movement.product}
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={movement.type} />
                  </td>

                  <td className="px-5 py-4 text-brand">
                    {movement.quantity}
                  </td>

                  <td className="px-5 py-4 text-gray-500">
                    {movement.date}
                  </td>

                  <td className="px-5 py-4 text-gray-500">
                    {movement.user}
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