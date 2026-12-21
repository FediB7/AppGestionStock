
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  FileUp,
  Plus,
  Search,
  RefreshCw,
  Package,
} from "lucide-react";

import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

import {
  getAllProducts,
  type Product,
} from "../../services/productService";

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Toutes");
  const [availability, setAvailability] = useState("Tous les stocks");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Chargement des produits depuis l'API.
  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAllProducts();
      setProducts(data);
    } catch (err) {
      console.error("Erreur lors du chargement des produits :", err);

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les produits."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchProducts() {
      try {
        setLoading(true);
        setError("");

        const data = await getAllProducts();

        if (!cancelled) {
          setProducts(data);
        }
      } catch (err) {
        console.error("Erreur lors du chargement des produits :", err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger les produits."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  // Catégories réellement présentes dans la base.
  const categories = useMemo(() => {
    return Array.from(
      new Set(products.map((product) => product.category))
    ).sort((a, b) => a.localeCompare(b, "fr"));
  }, [products]);

  // Recherche et filtrage.
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const searchValue = search.trim().toLowerCase();

      const matchesSearch =
        !searchValue ||
        `${product.name} ${product.reference} ${product.detail} ${product.category}`
          .toLowerCase()
          .includes(searchValue);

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
  }, [products, search, category, availability]);

  // Statistiques calculées sur tous les produits enregistrés.
  const statistics = useMemo(() => {
    return {
      total: products.length,
      available: products.filter((product) => product.stock > 0).length,
      lowStock: products.filter((product) => product.status === "Faible").length,
      outOfStock: products.filter((product) => product.status === "Rupture").length,
    };
  }, [products]);

  function formatPrice(value: number): string {
    return `${value.toFixed(3)} DT`;
  }

  function resetFilters() {
    setSearch("");
    setCategory("Toutes");
    setAvailability("Tous les stocks");
  }

  async function handleExportPdf() {
    try {
      const { exportProductsToPdf } = await import(
        "../../services/productPdfExport"
      );

      exportProductsToPdf(filteredProducts, {
        search,
        category,
        availability,
      });
    } catch (err) {
      console.error("Erreur lors de l'export PDF :", err);
      window.alert("Impossible de générer le fichier PDF.");
    }
  }

  return (
    <div className="space-y-6">
      {/* EN-TÊTE */}
      <PageHeader
        title="Gestion des produits"
        description="Consultez et gérez les produits enregistrés dans votre magasin."
        actions={
          <>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={loading || Boolean(error)}
              className="flex items-center gap-2 rounded-lg
                         border border-gray-200 bg-white
                         px-3 py-2.5 text-xs font-medium
                         text-secondary cursor-pointer
                         transition-all duration-200
                         hover:bg-lavender
                         hover:border-secondary
                         hover:text-brand
                         active:scale-95
                         disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={15} />
              Exporter PDF
            </button>

            {/* Fonctionnalité prévue dans SCRUM-37 */}
            <button
              type="button"
              disabled
              title="Fonctionnalité prévue dans le module Scanner de factures"
              className="flex items-center gap-2 rounded-lg
                         border border-gray-200 bg-white
                         px-3 py-2.5 text-xs font-medium
                         text-secondary cursor-not-allowed opacity-60"
            >
              <FileUp size={15} />
              Importer une facture
            </button>

            {/* Fonctionnalité prévue dans SCRUM-17 */}
            <button
              type="button"
              disabled
              title="Fonctionnalité prévue dans SCRUM-17"
              className="flex items-center gap-2 rounded-lg
                         bg-brand px-4 py-2.5 text-xs font-medium
                         text-white cursor-not-allowed opacity-60"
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
          value={loading ? "…" : statistics.total.toLocaleString("fr-FR")}
          description="Produits enregistrés"
          accent="text-secondary"
        />

        <StatCard
          title="En stock"
          value={loading ? "…" : statistics.available.toLocaleString("fr-FR")}
          description="Produits avec stock disponible"
        />

        <StatCard
          title="Stock faible"
          value={loading ? "…" : statistics.lowStock.toLocaleString("fr-FR")}
          description="À réapprovisionner"
          accent="text-amber-600"
        />

        <StatCard
          title="En rupture"
          value={loading ? "…" : statistics.outOfStock.toLocaleString("fr-FR")}
          description="Aucun stock disponible"
          accent="text-red-500"
        />
      </div>

      {/* RECHERCHE ET FILTRES */}
      <section
        className="flex flex-wrap items-center gap-3
                   rounded-2xl border border-gray-200
                   bg-white p-4"
      >
        <div
          className="flex min-w-[220px] flex-1 items-center gap-2
                     rounded-lg border border-gray-200 px-3 py-2.5"
        >
          <Search size={16} className="text-gray-400" />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher par nom, référence ou code-barres..."
            className="w-full text-sm outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white
                     px-3 py-2.5 text-sm text-brand"
        >
          <option value="Toutes">Toutes les catégories</option>

          {categories.map((categoryName) => (
            <option key={categoryName} value={categoryName}>
              {categoryName}
            </option>
          ))}
        </select>

        <select
          value={availability}
          onChange={(event) => setAvailability(event.target.value)}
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
          onClick={resetFilters}
          className="text-xs font-medium text-secondary hover:underline"
        >
          Réinitialiser
        </button>
      </section>

      {/* CATALOGUE */}
      <section
        className="overflow-hidden rounded-2xl
                   border border-gray-200 bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-bold text-brand">
              Catalogue des produits
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Produits enregistrés dans votre base de données
            </p>
          </div>

          <span className="rounded-full bg-lavender px-3 py-1 text-xs text-secondary">
            {loading
              ? "Chargement..."
              : `${filteredProducts.length} produit(s) affiché(s)`}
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
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center">
                    <div className="flex flex-col items-center gap-3 text-sm text-gray-500">
                      <RefreshCw className="h-6 w-6 animate-spin text-secondary" />
                      Chargement des produits...
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <p className="text-sm font-medium text-red-600">
                        Impossible de charger les produits.
                      </p>

                      <p className="max-w-xl text-xs text-gray-500">
                        {error}
                      </p>

                      <button
                        type="button"
                        onClick={loadProducts}
                        className="inline-flex items-center gap-2 rounded-lg
                                   bg-brand px-4 py-2 text-xs font-medium
                                   text-white transition hover:bg-secondary"
                      >
                        <RefreshCw size={14} />
                        Réessayer
                      </button>
                    </div>
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="rounded-full bg-lavender p-4">
                        <Package size={28} className="text-secondary" />
                      </div>

                      <p className="text-sm font-semibold text-brand">
                        {products.length === 0
                          ? "Aucun produit enregistré"
                          : "Aucun produit trouvé"}
                      </p>

                      <p className="max-w-md text-xs text-gray-500">
                        {products.length === 0
                          ? "Les produits enregistrés dans votre magasin apparaîtront ici."
                          : "Aucun produit ne correspond aux critères sélectionnés."}
                      </p>

                      {(search || category !== "Toutes" ||
                        availability !== "Tous les stocks") && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-xs font-medium text-secondary hover:underline"
                        >
                          Réinitialiser les filtres
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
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
                      {formatPrice(product.purchasePrice)}
                    </td>

                    <td className="px-4 py-4 text-brand">
                      {formatPrice(product.salePrice)}
                    </td>

                    <td className="px-4 py-4 text-brand">
                      {product.stock} unité(s)
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={product.status} />
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled
                          title="Fonctionnalité prévue dans SCRUM-17"
                          className="rounded-md border border-[#DDE3F0]
                                     bg-lavender px-2 py-1.5
                                     text-secondary cursor-not-allowed opacity-60"
                        >
                          Modifier
                        </button>

                        <button
                          type="button"
                          disabled
                          title="Fonctionnalité prévue dans SCRUM-17"
                          className="rounded-md border border-red-100
                                     bg-red-50 px-2 py-1.5 text-red-600
                                     cursor-not-allowed opacity-60"
                        >
                          Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-100 px-5 py-4">
          <p className="text-xs text-gray-500">
            {loading
              ? "Récupération des données..."
              : error
                ? "Les données n'ont pas pu être récupérées."
                : `Affichage de ${filteredProducts.length} produit(s) sur ${products.length} produit(s) enregistrés.`}
          </p>
        </div>
      </section>
    </div>
  );
}
