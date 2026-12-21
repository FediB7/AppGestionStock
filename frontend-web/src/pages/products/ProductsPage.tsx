
import { useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { useLocation, useNavigate } from "react-router";
import {
  Download,
  FileUp,
  Plus,
  Search,
  RefreshCw,
  Package,
  Tags,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

import {
  deleteProduct,
  getAllProducts,
  type Product,
} from "../../services/productService";

import CategoryManagement from "./CategoryManagement";

interface NavigationState {
  successMessage?: string;
}

type SortOption =
  | "name-asc"
  | "name-desc"
  | "reference-asc"
  | "reference-desc"
  | "purchase-asc"
  | "purchase-desc"
  | "sale-asc"
  | "sale-desc"
  | "stock-asc"
  | "stock-desc";

function getErrorMessage(error: unknown): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return (
      error.response?.data?.message ||
      "Une erreur est survenue lors de la communication avec le serveur."
    );
  }

  return error instanceof Error
    ? error.message
    : "Une erreur inattendue est survenue.";
}

export default function ProductsPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const navigationState = location.state as NavigationState | null;
  const navigationSuccess = navigationState?.successMessage;

  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Toutes");
  const [availability, setAvailability] = useState("Tous les stocks");

  const [sortOption, setSortOption] = useState<SortOption>("name-asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");

  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Chargement des produits depuis l'API.
  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAllProducts();
      setProducts(data);
    } catch (err) {
      console.error("Erreur lors du chargement des produits :", err);
      setError(getErrorMessage(err));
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
          setError(getErrorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  // Catégories présentes dans les produits enregistrés.
  const categories = useMemo(() => {
    return Array.from(
      new Set(products.map((product) => product.category))
    ).sort((a, b) => a.localeCompare(b, "fr"));
  }, [products]);

  // Recherche et filtres combinés.
  const filteredProducts = useMemo(() => {
    const searchValue = search.trim().toLocaleLowerCase("fr");

    return products.filter((product) => {
      const matchesSearch =
        !searchValue ||
        product.name.toLocaleLowerCase("fr").includes(searchValue) ||
        product.reference.toLocaleLowerCase("fr").includes(searchValue);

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

      return matchesSearch && matchesCategory && matchesAvailability;
    });
  }, [products, search, category, availability]);

  // Tri des résultats filtrés.
  const sortedProducts = useMemo(() => {
    const result = [...filteredProducts];

    result.sort((a, b) => {
      const compareText = (left: string, right: string) =>
        left.localeCompare(right, "fr", {
          numeric: true,
          sensitivity: "base",
        });

      switch (sortOption) {
        case "name-asc":
          return compareText(a.name, b.name);
        case "name-desc":
          return compareText(b.name, a.name);
        case "reference-asc":
          return compareText(a.reference, b.reference);
        case "reference-desc":
          return compareText(b.reference, a.reference);
        case "purchase-asc":
          return a.purchasePrice - b.purchasePrice;
        case "purchase-desc":
          return b.purchasePrice - a.purchasePrice;
        case "sale-asc":
          return a.salePrice - b.salePrice;
        case "sale-desc":
          return b.salePrice - a.salePrice;
        case "stock-asc":
          return a.stock - b.stock;
        case "stock-desc":
          return b.stock - a.stock;
        default:
          return 0;
      }
    });

    return result;
  }, [filteredProducts, sortOption]);

  // Statistiques calculées sur tous les produits.
  const statistics = useMemo(() => {
    return {
      total: products.length,
      available: products.filter((product) => product.stock > 0).length,
      lowStock: products.filter((product) => product.status === "Faible").length,
      outOfStock: products.filter((product) => product.status === "Rupture").length,
    };
  }, [products]);

  // Pagination calculée sur les résultats triés.
  const totalPages = Math.max(
    1,
    Math.ceil(sortedProducts.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedProducts.slice(startIndex, startIndex + pageSize);
  }, [sortedProducts, currentPage, pageSize]);

  const firstDisplayedProduct =
    sortedProducts.length === 0
      ? 0
      : (currentPage - 1) * pageSize + 1;

  const lastDisplayedProduct = Math.min(
    currentPage * pageSize,
    sortedProducts.length
  );

  function formatPrice(value: number): string {
    return `${value.toFixed(3)} DT`;
  }

  function resetFilters() {
    setSearch("");
    setCategory("Toutes");
    setAvailability("Tous les stocks");
    setSortOption("name-asc");
    setPage(1);
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleCategoryChange(value: string) {
    setCategory(value);
    setPage(1);
  }

  function handleAvailabilityChange(value: string) {
    setAvailability(value);
    setPage(1);
  }

  function handleSortChange(value: SortOption) {
    setSortOption(value);
    setPage(1);
  }

  function handlePageSizeChange(value: number) {
    setPageSize(value);
    setPage(1);
  }

  async function handleExportPdf() {
    try {
      const { exportProductsToPdf } = await import(
        "../../services/productPdfExport"
      );

      // Export de tous les produits filtrés et triés,
      // et non uniquement de la page actuellement affichée.
      exportProductsToPdf(sortedProducts, {
        search,
        category,
        availability,
      });
    } catch (err) {
      console.error("Erreur lors de l'export PDF :", err);
      setActionError("Impossible de générer le fichier PDF.");
    }
  }

  function handleAddProduct() {
    navigate("/produits/nouveau");
  }

  function handleEditProduct(product: Product) {
    navigate(`/produits/${product.id}/modifier`);
  }

  async function handleDeleteProduct(product: Product) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer le produit "${product.name}" (${product.reference}) ?\n\n` +
        "Cette action est définitive. Un produit associé à une facture ou à un mouvement de stock ne peut pas être supprimé."
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(product.id);
    setActionError("");
    setActionNotice("");

    try {
      await deleteProduct(product.id);
      setActionNotice(
        `Le produit "${product.name}" a été supprimé avec succès.`
      );
      await loadProducts();
    } catch (err) {
      console.error("Erreur lors de la suppression du produit :", err);
      setActionError(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCategoriesChanged() {
    await loadProducts();
  }

  function dismissNavigationSuccess() {
    navigate(location.pathname, {
      replace: true,
      state: null,
    });
  }

  const hasActiveFilters =
    Boolean(search.trim()) ||
    category !== "Toutes" ||
    availability !== "Tous les stocks";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion des produits"
        description="Consultez et gérez les produits enregistrés dans votre magasin."
        actions={
          <>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={loading || Boolean(error)}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium text-secondary transition-all duration-200 hover:border-secondary hover:bg-lavender hover:text-brand active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={15} />
              Exporter PDF
            </button>

            <button
              type="button"
              disabled
              title="Fonctionnalité prévue dans SCRUM-37"
              className="flex cursor-not-allowed items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium text-secondary opacity-60"
            >
              <FileUp size={15} />
              Importer une facture
            </button>

            <button
              type="button"
              onClick={() => setCategoryManagerOpen(true)}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium text-secondary transition hover:border-secondary hover:bg-lavender hover:text-brand"
            >
              <Tags size={15} />
              Gérer les catégories
            </button>

            <button
              type="button"
              onClick={handleAddProduct}
              className="flex cursor-pointer items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-medium text-white transition hover:bg-secondary active:scale-95"
            >
              <Plus size={16} />
              Ajouter un produit
            </button>
          </>
        }
      />

      {(navigationSuccess || actionNotice) && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="shrink-0" />
            <p>{actionNotice || navigationSuccess}</p>
          </div>

          {navigationSuccess && (
            <button
              type="button"
              onClick={dismissNavigationSuccess}
              aria-label="Fermer le message"
              className="text-xs font-medium hover:underline"
            >
              Fermer
            </button>
          )}

          {actionNotice && (
            <button
              type="button"
              onClick={() => setActionNotice("")}
              aria-label="Fermer le message"
              className="text-xs font-medium hover:underline"
            >
              Fermer
            </button>
          )}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{actionError}</p>
          <button
            type="button"
            onClick={() => setActionError("")}
            className="ml-auto text-xs font-medium hover:underline"
          >
            Fermer
          </button>
        </div>
      )}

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

      {/* RECHERCHE, FILTRES ET TRI */}
      <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5">
            <Search size={16} className="text-gray-400" />

            <input
              type="search"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Rechercher par nom ou référence..."
              aria-label="Rechercher par nom ou référence"
              className="w-full text-sm outline-none"
            />
          </div>

          <select
            value={category}
            onChange={(event) => handleCategoryChange(event.target.value)}
            aria-label="Filtrer par catégorie"
            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand"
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
            onChange={(event) => handleAvailabilityChange(event.target.value)}
            aria-label="Filtrer par disponibilité du stock"
            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand"
          >
            <option value="Tous les stocks">Tous les stocks</option>
            <option value="Disponible">Disponible</option>
            <option value="Stock faible">Stock faible</option>
            <option value="En rupture">En rupture</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasActiveFilters && sortOption === "name-asc"}
            className="text-xs font-medium text-secondary hover:underline disabled:cursor-not-allowed disabled:opacity-40"
          >
            Réinitialiser
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
          <div className="flex items-center gap-2 text-xs font-medium text-gray-500">
            <ArrowUpDown size={15} />
            Trier par
          </div>

          <select
            value={sortOption}
            onChange={(event) =>
              handleSortChange(event.target.value as SortOption)
            }
            aria-label="Trier les produits"
            className="min-w-[230px] rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand"
          >
            <option value="name-asc">Nom : A à Z</option>
            <option value="name-desc">Nom : Z à A</option>
            <option value="reference-asc">Référence : A à Z</option>
            <option value="reference-desc">Référence : Z à A</option>
            <option value="purchase-asc">Prix d'achat : croissant</option>
            <option value="purchase-desc">Prix d'achat : décroissant</option>
            <option value="sale-asc">Prix de vente : croissant</option>
            <option value="sale-desc">Prix de vente : décroissant</option>
            <option value="stock-asc">Quantité : croissante</option>
            <option value="stock-desc">Quantité : décroissante</option>
          </select>

          <span className="ml-auto text-xs text-gray-500">
            {loading
              ? "Chargement..."
              : `${sortedProducts.length} résultat(s)`}
          </span>
        </div>
      </section>

      {/* CATALOGUE */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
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
              : `${sortedProducts.length} produit(s) correspondant(s)`}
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
                        className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-xs font-medium text-white transition hover:bg-secondary"
                      >
                        <RefreshCw size={14} />
                        Réessayer
                      </button>
                    </div>
                  </td>
                </tr>
              ) : paginatedProducts.length === 0 ? (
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

                      {products.length === 0 ? (
                        <button
                          type="button"
                          onClick={handleAddProduct}
                          className="mt-1 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-secondary"
                        >
                          <Plus size={14} />
                          Ajouter le premier produit
                        </button>
                      ) : (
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
                paginatedProducts.map((product) => (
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
                          onClick={() => handleEditProduct(product)}
                          title="Modifier le produit"
                          className="rounded-md border border-[#DDE3F0] bg-lavender px-2 py-1.5 text-secondary transition hover:bg-[#E3E8F6]"
                        >
                          <Pencil size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct(product)}
                          disabled={deletingId === product.id}
                          title="Supprimer le produit"
                          className="rounded-md border border-red-100 bg-red-50 px-2 py-1.5 text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deletingId === product.id ? (
                            <RefreshCw size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        {!loading && !error && sortedProducts.length > 0 && (
          <div className="flex flex-col gap-4 border-t border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs text-gray-500">
                Affichage de{" "}
                <span className="font-semibold text-brand">
                  {firstDisplayedProduct}–{lastDisplayedProduct}
                </span>{" "}
                sur{" "}
                <span className="font-semibold text-brand">
                  {sortedProducts.length}
                </span>{" "}
                produit(s)
              </p>

              <label className="flex items-center gap-2 text-xs text-gray-500">
                Produits par page

                <select
                  value={pageSize}
                  onChange={(event) =>
                    handlePageSizeChange(Number(event.target.value))
                  }
                  className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-brand"
                  aria-label="Nombre de produits par page"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => setPage(1)}
                disabled={currentPage === 1}
                aria-label="Première page"
                className="rounded-lg border border-gray-200 p-2 text-secondary transition hover:bg-lavender disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={15} />
              </button>

              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={currentPage === 1}
                className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-secondary transition hover:bg-lavender disabled:cursor-not-allowed disabled:opacity-40"
              >
                Précédent
              </button>

              <span className="min-w-[90px] text-center text-xs text-gray-600">
                Page <strong className="text-brand">{currentPage}</strong> /{" "}
                <strong className="text-brand">{totalPages}</strong>
              </span>

              <button
                type="button"
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                disabled={currentPage >= totalPages}
                className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-secondary transition hover:bg-lavender disabled:cursor-not-allowed disabled:opacity-40"
              >
                Suivant
              </button>

              <button
                type="button"
                onClick={() => setPage(totalPages)}
                disabled={currentPage >= totalPages}
                aria-label="Dernière page"
                className="rounded-lg border border-gray-200 p-2 text-secondary transition hover:bg-lavender disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}

        {sortedProducts.length === 0 && !loading && !error && (
          <div className="border-t border-gray-100 px-5 py-4">
            <p className="text-xs text-gray-500">
              Aucun résultat à afficher.
            </p>
          </div>
        )}
      </section>

      {categoryManagerOpen && (
        <CategoryManagement
          onClose={() => setCategoryManagerOpen(false)}
          onCategoriesChanged={handleCategoriesChanged}
        />
      )}
    </div>
  );
}
