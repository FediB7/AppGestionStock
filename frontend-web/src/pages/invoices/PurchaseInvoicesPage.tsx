import { useMemo, useState } from "react";

import {
  Search,
  ScanLine,
  FileText,
  MoreHorizontal,
} from "lucide-react";

import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

import { invoices } from "../../data/mockData";

export default function PurchaseInvoicesPage() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("Toutes");
  const [source, setSource] = useState("Toutes");
  const [status, setStatus] = useState("Tous");

  // Recherche et filtres
  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const matchesSearch =
        `${invoice.reference} ${invoice.party}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesType =
        type === "Toutes" || invoice.type === type;

      const matchesSource =
        source === "Toutes" || invoice.source === source;

      const matchesStatus =
        status === "Tous" || invoice.status === status;

      return (
        matchesSearch &&
        matchesType &&
        matchesSource &&
        matchesStatus
      );
    });
  }, [search, type, source, status]);

  // Réinitialiser les filtres
  const resetFilters = () => {
    setSearch("");
    setType("Toutes");
    setSource("Toutes");
    setStatus("Tous");
  };

  return (
    <div className="space-y-6">

      {/* EN-TÊTE */}
      <PageHeader
        title="Factures"
        description="Consultez les documents et leur état de traitement."
        actions={
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg
                       bg-brand px-4 py-3 text-xs font-medium
                       text-white transition-colors hover:bg-secondary"
          >
            <ScanLine size={16} />
            Scanner une facture
          </button>
        }
      />

      {/* STATISTIQUES */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

        <StatCard
          title="Toutes les factures"
          value="128"
          description="Factures enregistrées"
          accent="text-secondary"
        />

        <StatCard
          title="Scannées"
          value="86"
          description="Importées depuis un document"
        />

        <StatCard
          title="Ajoutées manuellement"
          value="42"
          description="Saisie directe"
        />

      </div>

      {/* RECHERCHE ET FILTRES */}
      <section
        className="flex flex-wrap items-center gap-3
                   rounded-2xl border border-gray-200
                   bg-white p-4"
      >

        {/* Recherche */}
        <div
          className="flex min-w-[230px] flex-1 items-center gap-2
                     rounded-lg border border-gray-200 px-3 py-2.5"
        >
          <Search size={16} className="text-gray-400" />

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par numéro, client ou fournisseur..."
            className="w-full text-sm outline-none"
          />
        </div>

        {/* Type */}
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-lg border border-gray-200
                     bg-white px-3 py-2.5 text-sm text-brand"
        >
          <option value="Toutes">Tous les types</option>
          <option value="Facture fournisseur">
            Facture fournisseur
          </option>
          <option value="Facture client">
            Facture client
          </option>
        </select>

        {/* Origine */}
        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="rounded-lg border border-gray-200
                     bg-white px-3 py-2.5 text-sm text-brand"
        >
          <option value="Toutes">Toutes les origines</option>
          <option value="Scannée">Scannée</option>
          <option value="Ajout manuel">Ajout manuel</option>
        </select>

        {/* Statut */}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-gray-200
                     bg-white px-3 py-2.5 text-sm text-brand"
        >
          <option value="Tous">Tous les statuts</option>
          <option value="Payée">Payée</option>
          <option value="Partiellement payée">
            Partiellement payée
          </option>
          <option value="En attente">En attente</option>
        </select>

        {/* Réinitialisation */}
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-medium text-secondary
                     hover:underline"
        >
          Réinitialiser
        </button>

      </section>

      {/* LISTE DES FACTURES */}
      <section>

        <div className="mb-4 flex flex-wrap items-center
                        justify-between gap-3">

          <div>
            <h2 className="font-bold text-brand">
              Liste des factures
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Consultez les documents et leur état de traitement.
            </p>
          </div>

          <span className="rounded-full bg-lavender px-3 py-1
                           text-xs font-medium text-secondary">
            {filteredInvoices.length} factures
          </span>

        </div>

        {/* GRILLE DES CARTES */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">

          {filteredInvoices.map((invoice) => (

            <article
              key={invoice.id}
              className="rounded-2xl border border-gray-200
                         bg-white p-5 transition-shadow
                         hover:shadow-sm"
            >

              {/* INFORMATIONS PRINCIPALES */}
              <div className="flex items-start justify-between gap-3">

                <div className="flex min-w-0 items-center gap-3">

                  <div
                    className="flex h-11 w-11 shrink-0 items-center
                               justify-center rounded-xl bg-lavender
                               text-secondary"
                  >
                    <FileText size={21} />
                  </div>

                  <div className="min-w-0">

                    <h3 className="truncate text-sm font-bold text-brand">
                      {invoice.reference}
                    </h3>

                    <p className="mt-1 truncate text-xs text-gray-500">
                      {invoice.party}
                    </p>

                  </div>

                </div>

                <StatusBadge status={invoice.status} />

              </div>

              {/* TYPE ET ORIGINE */}
              <div className="mt-4 flex flex-wrap gap-2">

                <span
                  className="rounded-full bg-blue-50 px-3 py-1
                             text-[10px] font-medium text-blue-700"
                >
                  {invoice.type}
                </span>

                <span
                  className="rounded-full bg-lavender px-3 py-1
                             text-[10px] font-medium text-secondary"
                >
                  {invoice.source}
                </span>

              </div>

              <div className="my-4 border-t border-gray-100" />

              {/* MONTANT ET DATE */}
              <div className="grid grid-cols-2 gap-4">

                <div>
                  <p className="text-[10px] font-medium text-gray-400">
                    MONTANT TOTAL
                  </p>

                  <p className="mt-1 text-base font-bold text-brand">
                    {invoice.amount}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-medium text-gray-400">
                    DATE DE FACTURE
                  </p>

                  <p className="mt-1 text-sm font-medium text-brand">
                    {invoice.date}
                  </p>
                </div>

              </div>

              <div className="my-4 border-t border-gray-100" />

              {/* ACTIONS */}
              <div className="flex flex-wrap items-center
                              justify-between gap-3">

                <p className="text-[10px] font-medium text-emerald-600">
                  Document enregistré
                </p>

                <div className="flex items-center gap-2">

                  <button
                    type="button"
                    className="rounded-lg bg-lavender px-3 py-2
                               text-xs font-medium text-secondary
                               hover:bg-[#e4e0ff]"
                  >
                    Consulter
                  </button>
                  
                  <button
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-brand
                              transition-all duration-200
                              hover:border-secondary hover:bg-lavender hover:text-secondary
                              active:scale-95 cursor-pointer"
                  >
                    Modifier
                  </button>

                  <button
                    type="button"
                    aria-label="Plus d'actions"
                    className="rounded-lg p-2 text-gray-400
                               hover:bg-gray-100"
                  >
                    <MoreHorizontal size={17} />
                  </button>

                </div>

              </div>

            </article>

          ))}

        </div>

        {/* AUCUN RÉSULTAT */}
        {filteredInvoices.length === 0 && (
          <div
            className="rounded-2xl border border-gray-200
                       bg-white p-10 text-center"
          >
            <FileText
              size={32}
              className="mx-auto text-gray-300"
            />

            <p className="mt-3 text-sm font-medium text-brand">
              Aucune facture trouvée
            </p>

            <p className="mt-1 text-xs text-gray-500">
              Essayez de modifier vos critères de recherche.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 text-xs font-medium text-secondary
                         hover:underline"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}

      </section>

    </div>
  );
}