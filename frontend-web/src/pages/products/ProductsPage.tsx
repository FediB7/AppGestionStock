import { useMemo, useState } from "react";
import {
  Download,
  FileUp,
  Plus,
  Search,
} from "lucide-react";

import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

import { products } from "../../data/mockData";

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Toutes");
  const [availability, setAvailability] = useState("Tous les stocks");

  // Recherche et filtrage
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        `${product.name} ${product.reference} ${product.detail}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesCategory =
        category === "Toutes" || product.category === category;

      const matchesAvailability =
        availability === "Tous les stocks" ||
        (availability === "Disponible" &&
          product.status === "Disponible") ||
        (availability === "Stock faible" &&
          product.status === "Faible") ||
        (availability === "En rupture" &&
          product.status === "Rupture");

      return (
        matchesSearch &&
        matchesCategory &&
        matchesAvailability
      );
    });
  }, [search, category, availability]);

  return (
    <div className="space-y-6">

      {/* EN-TÊTE */}
      <PageHeader
        title="Gestion des produits"
        description="Consultez, recherchez et gérez les produits de votre magasin."
        actions={
        <>
          {/* Bouton Exporter PDF */}
          <button
            type="button"
            onClick={async () => {
              try {
                const { exportProductsToPdf } = await import(
                  "../../services/productPdfExport"
                );

                exportProductsToPdf(filteredProducts, {
                  search,
                  category,
                  availability,
                });
              } catch (error) {
                console.error("Erreur lors de l'export PDF :", error);
                window.alert("Impossible de générer le fichier PDF.");
              }
            }}
            className="flex items-center gap-2 rounded-lg
                      border border-gray-200 bg-white
                      px-3 py-2.5 text-xs font-medium
                      text-secondary cursor-pointer
                      transition-all duration-200
                      hover:bg-lavender
                      hover:border-secondary
                      hover:text-brand
                      active:scale-95"
          >
            <Download size={15} />
            Exporter PDF
          </button>

          {/* Bouton Importer une facture */}
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg
                      border border-gray-200 bg-white
                      px-3 py-2.5 text-xs font-medium
                      text-secondary cursor-pointer
                      transition-all duration-200
                      hover:bg-[#B6CDE8]/30
                      hover:border-secondary
                      hover:text-brand
                      active:scale-95"
          >
            <FileUp size={15} />
            Importer une facture
          </button>

          {/* Bouton Ajouter un produit */}
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg
                      bg-brand px-4 py-2.5 text-xs font-medium
                      text-white cursor-pointer
                      transition-all duration-200
                      hover:bg-secondary
                      active:scale-95"
          >
            <Plus size={16} />
            Ajouter un produit
          </button>
        </>
      }
      />

      {/* STATISTIQUES */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Total produits"
          value="1 248"
          description="Tous les produits enregistrés"
          accent="text-secondary"
        />

        <StatCard
          title="En stock"
          value="1 224"
          description="Produits disponibles"
        />

        <StatCard
          title="Stock faible"
          value="18"
          description="À réapprovisionner"
          accent="text-amber-600"
        />

        <StatCard
          title="En rupture"
          value="06"
          description="Action requise"
          accent="text-red-500"
        />

      </div>

      {/* RECHERCHE ET FILTRES */}
      <section className="flex flex-wrap items-center gap-3
                          rounded-2xl border border-gray-200
                          bg-white p-4">

        <div className="flex min-w-[220px] flex-1 items-center gap-2
                        rounded-lg border border-gray-200 px-3 py-2.5">

          <Search size={16} className="text-gray-400" />

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, référence ou code-barres..."
            className="w-full text-sm outline-none"
          />

        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white
                     px-3 py-2.5 text-sm text-brand"
        >
          <option value="Toutes">Toutes les catégories</option>
          <option value="Informatique">Informatique</option>
          <option value="Fournitures">Fournitures</option>
          <option value="Impression">Impression</option>
        </select>

        <select
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white
                     px-3 py-2.5 text-sm text-brand"
        >
          <option value="Tous les stocks">Tous les stocks</option>
          <option value="Disponible">Disponible</option>
          <option value="Stock faible">Stock faible</option>
          <option value="En rupture">En rupture</option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("");
            setCategory("Toutes");
            setAvailability("Tous les stocks");
          }}
          className="text-xs font-medium text-secondary hover:underline"
        >
          Réinitialiser
        </button>

      </section>

      {/* CATALOGUE */}
      <section className="overflow-hidden rounded-2xl
                          border border-gray-200 bg-white">

        <div className="flex flex-wrap items-center justify-between gap-3 p-5">

          <div>
            <h2 className="font-bold text-brand">
              Catalogue des produits
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Tous les produits enregistrés dans votre magasin
            </p>
          </div>

          <span className="rounded-full bg-lavender px-3 py-1
                           text-xs text-secondary">
            {filteredProducts.length} produits de démonstration
          </span>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1000px] text-left">

            <thead className="bg-gray-50 text-[10px] text-gray-500">
              <tr>
                <th className="px-4 py-4">PRODUIT</th>
                <th className="px-4 py-4">RÉFÉRENCE</th>
                <th className="px-4 py-4">CATÉGORIE</th>
                <th className="px-4 py-4">PRIX D'ACHAT</th>
                <th className="px-4 py-4">PRIX DE VENTE</th>
                <th className="px-4 py-4">STOCK</th>
                <th className="px-4 py-4">STATUT</th>
                <th className="px-4 py-4">ACTIONS</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">

              {filteredProducts.map((product) => (
                <tr
                  key={product.id}
                  className="text-xs transition-colors hover:bg-gray-50"
                >

                  <td className="px-4 py-4">
                    <p className="font-semibold text-brand">
                      {product.name}
                    </p>

                    <p className="mt-1 text-[10px] text-gray-400">
                      {product.detail}
                    </p>
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {product.reference}
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {product.category}
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {product.purchasePrice.toFixed(3)} DT
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {product.salePrice.toFixed(3)} DT
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {product.stock} unités
                  </td>

                  <td className="px-4 py-4">
                    <StatusBadge status={product.status} />
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex gap-2">

                      <button
                        type="button"
                        className="rounded-md border border-[#DDE3F0]
                                   bg-lavender px-2 py-1.5
                                   text-secondary hover:bg-[#e4e0ff]"
                      >
                        Modifier
                      </button>

                      <button
                        type="button"
                        className="rounded-md border border-red-100
                                   bg-red-50 px-2 py-1.5 text-red-600
                                   hover:bg-red-100"
                      >
                        Supprimer
                      </button>

                    </div>
                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>

        {filteredProducts.length === 0 && (
          <p className="p-8 text-center text-sm text-gray-500">
            Aucun produit trouvé.
          </p>
        )}

        <div className="border-t border-gray-100 px-5 py-4">
          <p className="text-xs text-gray-500">
            Affichage de {filteredProducts.length} produits de démonstration
          </p>
        </div>

      </section>

    </div>
  );
}