import { useMemo, useState } from "react";

import {
  Search,
  Download,
  Plus,
} from "lucide-react";

import PageHeader from "../ui/PageHeader";
import StatCard from "../ui/StatCard";
import StatusBadge from "../ui/StatusBadge";

import type { DebtRecord } from "../../data/mockData";

interface DebtManagementPageProps {
  kind: "client" | "supplier";

  records: DebtRecord[];

  summary: {
    total: number;
    paid: number;
    remaining: number;
    count: number;
  };
}

export default function DebtManagementPage({
  kind,
  records,
  summary,
}: DebtManagementPageProps) {

  const isClient = kind === "client";

  const title = isClient
    ? "Dettes clients"
    : "Dettes fournisseurs";

  const partyTitle = isClient
    ? "CLIENT"
    : "FOURNISSEUR";

  // Recherche
  const [search, setSearch] = useState("");

  // Filtre de statut
  const [status, setStatus] = useState("Tous");

  // Filtrage temporaire
  const filteredRecords = useMemo(() => {

    return records.filter((record) => {

      const matchesSearch =
        `${record.party} ${record.reference} ${record.code}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        status === "Tous" || record.status === status;

      return matchesSearch && matchesStatus;

    });

  }, [records, search, status]);

  // Formatage des montants
  const formatAmount = (amount: number) =>
    `${amount.toLocaleString("fr-TN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    })} DT`;

  return (
    <div className="space-y-6">

      {/* EN-TETE */}
      <PageHeader
        title={title}
        description={
          isClient
            ? "Suivez les créances clients, les paiements reçus et les montants restant à encaisser."
            : "Suivez les factures fournisseurs, les paiements effectués et les montants restant à régler."
        }
        actions={
          <>
            <button
              className="inline-flex items-center justify-center gap-2 rounded-lg
                        border border-gray-200 bg-white px-4 py-3
                        text-sm font-medium text-brand
                        transition-all duration-200
                        hover:border-secondary hover:bg-lavender hover:text-secondary
                        active:scale-95 cursor-pointer"
            >
              <Download size={18} />
              <span>Exporter PDF</span>
            </button>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-lg
                        bg-secondary px-4 py-2.5 text-sm font-medium text-white
                        transition-all duration-200
                        hover:bg-brand hover:shadow-md
                        active:scale-95 cursor-pointer"
            >
              <Plus size={15} />
              Enregistrer un paiement
            </button>
          </>
        }
      />

      {/* STATISTIQUES */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

        <StatCard
          title={isClient ? "Total des créances" : "Total des dettes"}
          value={formatAmount(summary.total)}
          description={
            isClient
              ? "Montant total dû par les clients"
              : "Montant total dû aux fournisseurs"
          }
          accent="text-secondary"
        />

        <StatCard
          title={isClient ? "Montant encaissé" : "Montant payé"}
          value={formatAmount(summary.paid)}
          description="Paiements déjà enregistrés"
        />

        <StatCard
          title={isClient ? "Reste à encaisser" : "Reste à payer"}
          value={formatAmount(summary.remaining)}
          description="Montant restant"
          accent="text-amber-600"
        />

      </div>

      {/* RECHERCHE ET FILTRES */}
      <section
        className="flex flex-wrap items-center gap-3
                   rounded-2xl border border-gray-200
                   bg-white p-4"
      >

        <div
          className="flex min-w-[230px] flex-1 items-center gap-2
                     rounded-lg border border-gray-200 px-3 py-2.5"
        >
          <Search size={16} className="text-gray-400" />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isClient
                ? "Rechercher un client..."
                : "Rechercher un fournisseur..."
            }
            className="w-full text-sm outline-none"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-gray-200
                     bg-white px-3 py-2.5 text-sm"
        >
          <option value="Tous">Tous les statuts</option>
          <option>Payée</option>
          <option>Partiellement payée</option>
          <option>En attente</option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("");
            setStatus("Tous");
          }}
          className="text-xs font-medium text-secondary"
        >
          Réinitialiser
        </button>

      </section>

      {/* TABLEAU DES DETTES */}
      <section
        className="overflow-hidden rounded-2xl
                   border border-gray-200 bg-white"
      >

        <div className="flex items-center justify-between p-5">

          <div>
            <h2 className="font-bold text-brand">
              Liste des dettes {isClient ? "clients" : "fournisseurs"}
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Suivi des règlements et des soldes.
            </p>
          </div>

          <span className="rounded-full bg-lavender px-3 py-1
                           text-xs text-secondary">
            {summary.count} dettes
          </span>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1050px] text-left">

            <thead className="bg-gray-50 text-[10px] text-gray-500">

              <tr>
                <th className="px-4 py-4">{partyTitle}</th>
                <th className="px-4 py-4">RÉFÉRENCE</th>
                <th className="px-4 py-4">DATE</th>
                <th className="px-4 py-4">ÉCHÉANCE</th>
                <th className="px-4 py-4">MONTANT TOTAL</th>
                <th className="px-4 py-4">MONTANT PAYÉ</th>
                <th className="px-4 py-4">RESTE À PAYER</th>
                <th className="px-4 py-4">STATUT</th>
                <th className="px-4 py-4">ACTIONS</th>
              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100">

              {filteredRecords.map((record) => (

                <tr key={record.id} className="text-xs">

                  <td className="px-4 py-4">
                    <p className="font-semibold text-brand">
                      {record.party}
                    </p>

                    <p className="mt-1 text-[10px] text-gray-400">
                      {record.code}
                    </p>
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {record.reference}
                  </td>

                  <td className="px-4 py-4 text-gray-500">
                    {record.date}
                  </td>

                  <td className="px-4 py-4 text-gray-500">
                    {record.dueDate}
                  </td>

                  <td className="px-4 py-4 font-medium text-brand">
                    {formatAmount(record.total)}
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {formatAmount(record.paid)}
                  </td>

                  <td className="px-4 py-4 font-semibold text-brand">
                    {formatAmount(record.remaining)}
                  </td>

                  <td className="px-4 py-4">
                    <StatusBadge status={record.status} />
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex gap-2">

                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-2 rounded-lg
                        border border-gray-200 bg-white px-3 py-2
                        text-sm font-medium text-brand
                        transition-all duration-200
                        hover:border-secondary hover:bg-lavender hover:text-secondary
                        active:scale-95 cursor-pointer"
                      >
                        Détails
                      </button>

                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-2 rounded-lg
                        border border-secondary bg-white px-3 py-2
                        text-sm font-medium text-secondary
                        transition-all duration-200
                        hover:bg-soft-blue hover:text-brand
                        active:scale-95 cursor-pointer"
                      >
                        Paiement
                      </button>

                    </div>
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {filteredRecords.length === 0 && (
          <p className="p-8 text-center text-sm text-gray-500">
            Aucune dette trouvée.
          </p>
        )}

      </section>

    </div>
  );
}