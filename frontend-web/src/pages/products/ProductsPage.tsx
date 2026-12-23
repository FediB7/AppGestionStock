import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router";
import {
  Download,
  FileUp,
  Plus,
  Search,
  RefreshCw,
  Package,
  ShoppingCart,
  Pencil,
  Trash2,
  X,
  CheckCircle2
} from "lucide-react";

import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

import {
  createProduct,
  updateProduct,
  deleteProduct,
  getAllProducts,
  getProductCategories,
  sellProduct,
  type Product,
  type ProductCategoryOption,
  type ProductCreatePayload
} from "../../services/productService";
import {
  addProductToCart,
  getCartItems,
  subscribeToCart,
  type CartItem
} from "../../services/cartService";

const emptyProductForm = {
  reference: "",
  name: "",
  description: "",
  brand: "",
  purchasePrice: "0",
  quantity: "0",
  minQuantity: "0",
  categoryId: "",
  location: "",
  image: ""
};

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || error.message || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export default function ProductsPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());
  const [categories, setCategories] = useState<ProductCategoryOption[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Toutes");
  const [availability, setAvailability] = useState("Tous les stocks");

  const [loading, setLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [error, setError] = useState("");
  const [categoriesError, setCategoriesError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [productForm, setProductForm] = useState(emptyProductForm);
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const [sellingProduct, setSellingProduct] = useState<Product | null>(null);
  const [sellQuantity, setSellQuantity] = useState("1");
  const [sellError, setSellError] = useState("");
  const [selling, setSelling] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getAllProducts();
      setProducts(data);
    } catch (err) {
      console.error("Erreur lors du chargement des produits :", err);
      setError(getApiErrorMessage(err, "Impossible de charger les produits."));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      setCategoriesLoading(true);
      setCategoriesError("");
      setCategories(await getProductCategories());
    } catch (err) {
      console.error("Erreur lors du chargement des catégories :", err);
      setCategoriesError(getApiErrorMessage(err, "Impossible de charger les catégories."));
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
    void loadCategories();
  }, [loadProducts, loadCategories]);

  useEffect(() => subscribeToCart(setCartItems), []);

  const cartCount = useMemo(
    () => cartItems.reduce((total, item) => total + item.quantity, 0),
    [cartItems]
  );

  function handleAddToCart(product: Product) {
    const result = addProductToCart(product.id, product.stock);
    if (!result.success) {
      setActionError(result.message);
      return;
    }
    setActionError("");
    setSuccessMessage(`${product.name} ajouté au panier. Quantité dans le panier : ${result.quantity}.`);
  }

  const categoryNames = useMemo(
    () => Array.from(new Set(products.map((product) => product.category))).sort((a, b) => a.localeCompare(b, "fr")),
    [products]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const searchValue = search.trim().toLowerCase();
      const matchesSearch = !searchValue ||
        `${product.name} ${product.reference} ${product.detail} ${product.category}`.toLowerCase().includes(searchValue);
      const matchesCategory = category === "Toutes" || product.category === category;
      const matchesAvailability = availability === "Tous les stocks" ||
        (availability === "Disponible" && product.status === "Disponible") ||
        (availability === "Stock faible" && product.status === "Faible") ||
        (availability === "En rupture" && product.status === "Rupture");
      return matchesSearch && matchesCategory && matchesAvailability;
    });
  }, [products, search, category, availability]);

  const statistics = useMemo(() => ({
    total: products.length,
    available: products.filter((product) => product.stock > 0).length,
    lowStock: products.filter((product) => product.status === "Faible").length,
    outOfStock: products.filter((product) => product.status === "Rupture").length
  }), [products]);

  function formatPrice(value: number): string {
    return `${value.toFixed(3)} DT`;
  }

  function resetFilters() {
    setSearch("");
    setCategory("Toutes");
    setAvailability("Tous les stocks");
  }

  function openCreateForm() {
    setEditingProduct(null);
    setProductForm({ ...emptyProductForm, categoryId: categories[0]?.id ?? "" });
    setCreateError("");
    setActionError("");
    setSuccessMessage("");
    setCreateOpen(true);
  }

  function openEditForm(product: Product) {
    setEditingProduct(product);
    setProductForm({
      reference: product.reference,
      name: product.name,
      description: product.description ?? "",
      brand: product.brand ?? "",
      purchasePrice: String(product.purchasePrice),
      quantity: String(product.stock),
      minQuantity: String(product.minQuantity),
      categoryId: product.categoryId,
      location: product.location ?? "",
      image: product.image ?? ""
    });
    setCreateError("");
    setActionError("");
    setSuccessMessage("");
    setCreateOpen(true);
  }

  function closeCreateForm() {
    if (creating) return;
    setCreateOpen(false);
    setCreateError("");
    setEditingProduct(null);
  }

  async function handleCreateProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError("");

    const purchasePrice = Number(productForm.purchasePrice);
    const quantity = Number(productForm.quantity);
    const minQuantity = Number(productForm.minQuantity);

    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
      setCreateError("Le prix d'achat doit être un nombre positif ou égal à zéro.");
      return;
    }

    // Le prix d'achat saisi est TTC. Les prix HT et de vente sont calculés.
    const purchasePriceHT = purchasePrice / 1.19;
    const sellingPrice = Math.round((purchasePriceHT * 1.6 + Number.EPSILON) * 1000) / 1000;
    if (!Number.isSafeInteger(quantity) || quantity < 0 || !Number.isSafeInteger(minQuantity) || minQuantity < 0) {
      setCreateError("Le stock initial et le seuil minimal doivent être des entiers positifs ou égaux à zéro.");
      return;
    }
    if (!productForm.categoryId) {
      setCreateError("Veuillez sélectionner une catégorie.");
      return;
    }

    const payload: ProductCreatePayload & { location: string; image: string } = {
      reference: productForm.reference.trim(),
      name: productForm.name.trim(),
      description: productForm.description.trim(),
      brand: productForm.brand.trim(),
      purchasePrice,
      sellingPrice,
      quantity,
      minQuantity,
      categoryId: productForm.categoryId,
      location: productForm.location.trim(),
      image: productForm.image.trim()
    };

    try {
      setCreating(true);
      if (editingProduct) {
        const stockDifference = quantity - editingProduct.stock;
        await updateProduct(editingProduct.id, payload);

        let stockMessage = "Le stock est resté inchangé.";
        if (stockDifference > 0) {
          stockMessage = `Une entrée IN de ${stockDifference} unité(s) a été enregistrée.`;
        } else if (stockDifference < 0) {
          stockMessage = `Une sortie OUT de ${Math.abs(stockDifference)} unité(s) a été enregistrée.`;
        }

        setSuccessMessage(
          `Le produit « ${editingProduct.name} » a été modifié avec succès. ${stockMessage}`
        );
      } else {
        await createProduct(payload);
        setSuccessMessage(
          quantity > 0
            ? `Produit créé. Une entrée de stock de ${quantity} unité(s) a été enregistrée automatiquement.`
            : "Produit créé avec un stock initial de 0. Aucun mouvement n'était nécessaire."
        );
      }
      setCreateOpen(false);
      setEditingProduct(null);
      await loadProducts();
    } catch (err) {
      console.error("Erreur lors de la création du produit :", err);
      setCreateError(getApiErrorMessage(err, "Impossible de créer le produit."));
    } finally {
      setCreating(false);
    }
  }

  function openSellForm(product: Product) {
    setSellingProduct(product);
    setSellQuantity("1");
    setSellError("");
    setSuccessMessage("");
  }

  function closeSellForm() {
    if (selling) return;
    setSellingProduct(null);
    setSellError("");
  }

  async function handleDeleteProduct(product: Product) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer le produit « ${product.name} » (${product.reference}) ?\n\n` +
      "Cette action est définitive. Un produit déjà utilisé dans une facture ou un mouvement de stock ne peut pas être supprimé."
    );
    if (!confirmed) return;

    setDeletingId(product.id);
    setActionError("");
    setSuccessMessage("");
    try {
      await deleteProduct(product.id);
      setSuccessMessage(`Le produit « ${product.name} » a été supprimé avec succès.`);
      await loadProducts();
    } catch (err) {
      console.error("Erreur lors de la suppression du produit :", err);
      setActionError(getApiErrorMessage(err, "Impossible de supprimer ce produit."));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSellProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSellError("");
    if (!sellingProduct) return;

    const quantity = Number(sellQuantity);
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      setSellError("La quantité vendue doit être un entier strictement positif.");
      return;
    }
    if (quantity > sellingProduct.stock) {
      setSellError(`Stock insuffisant. Stock disponible : ${sellingProduct.stock}.`);
      return;
    }

    try {
      setSelling(true);
      const result = await sellProduct(sellingProduct.id, quantity);
      setSellingProduct(null);
      setSuccessMessage(
        `Vente enregistrée : ${quantity} unité(s) de ${sellingProduct.name}. Le mouvement OUT ${result.movementId} a été créé automatiquement.`
      );
      await loadProducts();
    } catch (err) {
      console.error("Erreur lors de la vente :", err);
      setSellError(getApiErrorMessage(err, "Impossible d'enregistrer la vente."));
    } finally {
      setSelling(false);
    }
  }

  async function handleExportPdf() {
    try {
      const { exportProductsToPdf } = await import("../../services/productPdfExport");
      exportProductsToPdf(filteredProducts, { search, category, availability });
    } catch (err) {
      console.error("Erreur lors de l'export PDF :", err);
      setError(getApiErrorMessage(err, "Impossible de générer le fichier PDF."));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion des produits"
        description="Gérez votre catalogue et enregistrez les ventes directement depuis les produits."
        actions={
          <>
            <button type="button" onClick={handleExportPdf} disabled={loading || Boolean(error)} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium text-secondary transition-all hover:bg-lavender disabled:cursor-not-allowed disabled:opacity-50">
              <Download size={15} /> Exporter PDF
            </button>
            <button type="button" disabled title="Fonctionnalité prévue dans le module Scanner de factures" className="flex cursor-not-allowed items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium text-secondary opacity-60">
              <FileUp size={15} /> Importer une facture
            </button>

            <button type="button" onClick={openCreateForm} disabled={categoriesLoading || categories.length === 0} title={categories.length === 0 ? "Créez d'abord une catégorie" : "Ajouter un produit"} className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-medium text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50">
              <Plus size={16} /> Ajouter un produit
            </button>
          </>
        }
      />

      {actionError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}

      {successMessage && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total produits" value={loading ? "…" : statistics.total.toLocaleString("fr-FR")} description="Produits enregistrés" accent="text-secondary" />
        <StatCard title="En stock" value={loading ? "…" : statistics.available.toLocaleString("fr-FR")} description="Produits avec stock disponible" />
        <StatCard title="Stock faible" value={loading ? "…" : statistics.lowStock.toLocaleString("fr-FR")} description="À réapprovisionner" accent="text-amber-600" />
        <StatCard title="En rupture" value={loading ? "…" : statistics.outOfStock.toLocaleString("fr-FR")} description="Aucun stock disponible" accent="text-red-500" />
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5">
          <Search size={16} className="text-gray-400" />
          <input type="text" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher par nom, référence ou code-barres..." className="w-full text-sm outline-none" />
        </div>
        <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand">
          <option value="Toutes">Toutes les catégories</option>
          {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <select value={availability} onChange={(event) => setAvailability(event.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand">
          <option value="Tous les stocks">Tous les stocks</option>
          <option value="Disponible">Disponible</option>
          <option value="Stock faible">Stock faible</option>
          <option value="En rupture">En rupture</option>
        </select>
        <button type="button" onClick={resetFilters} className="text-xs font-medium text-secondary hover:underline">Réinitialiser</button>
      </section>

      {categoriesError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{categoriesError}</p>}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-bold text-brand">Catalogue des produits</h2>
            <p className="mt-1 text-xs text-gray-500">Produits enregistrés dans votre base de données</p>
          </div>
          <span className="rounded-full bg-lavender px-3 py-1 text-xs text-secondary">{loading ? "Chargement..." : `${filteredProducts.length} produit(s) affiché(s)`}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left">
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
                <tr><td colSpan={8} className="p-12 text-center"><div className="flex flex-col items-center gap-3 text-sm text-gray-500"><RefreshCw className="h-6 w-6 animate-spin text-secondary" />Chargement des produits...</div></td></tr>
              ) : filteredProducts.length === 0 ? (
                <tr><td colSpan={8} className="p-12 text-center"><div className="flex flex-col items-center gap-3"><div className="rounded-full bg-lavender p-4"><Package size={28} className="text-secondary" /></div><p className="text-sm font-semibold text-brand">{products.length === 0 ? "Aucun produit enregistré" : "Aucun produit trouvé"}</p><p className="max-w-md text-xs text-gray-500">{products.length === 0 ? "Les produits enregistrés dans votre magasin apparaîtront ici." : "Aucun produit ne correspond aux critères sélectionnés."}</p>{(search || category !== "Toutes" || availability !== "Tous les stocks") && <button type="button" onClick={resetFilters} className="text-xs font-medium text-secondary hover:underline">Réinitialiser les filtres</button>}</div></td></tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="text-xs transition-colors hover:bg-gray-50">
                    <td className="px-4 py-4"><p className="font-semibold text-brand">{product.name}</p><p className="mt-1 text-[10px] text-gray-400">{product.detail}</p></td>
                    <td className="px-4 py-4 text-brand">{product.reference}</td>
                    <td className="px-4 py-4 text-brand">{product.category}</td>
                    <td className="px-4 py-4 text-brand">{formatPrice(product.purchasePrice)}</td>
                    <td className="px-4 py-4 text-brand">{formatPrice(product.salePrice)}</td>
                    <td className="px-4 py-4 font-semibold text-brand">{product.stock} unité(s)</td>
                    <td className="px-4 py-4"><StatusBadge status={product.status} /></td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <button type="button" onClick={() => openSellForm(product)} disabled={product.stock <= 0} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-brand px-3 py-1.5 font-medium text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40">
                          <ShoppingCart size={13} /> Vendre
                        </button>
                        <button type="button" onClick={() => handleAddToCart(product)} disabled={product.stock <= (cartItems.find((item) => item.productId === product.id)?.quantity ?? 0)} title="Ajouter une unité au panier" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#DDE3F0] bg-white px-3 py-1.5 font-medium text-secondary transition hover:bg-lavender disabled:cursor-not-allowed disabled:opacity-40">
                          <Plus size={13} /> Ajouter au panier
                        </button>
                        <button type="button" onClick={() => openEditForm(product)} title="Modifier le produit" aria-label={`Modifier ${product.name}`} className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#DDE3F0] bg-lavender px-2.5 py-1.5 text-secondary transition hover:bg-[#E3E8F6]">
                          <Pencil size={13} /> Modifier
                        </button>
                        <button type="button" onClick={() => void handleDeleteProduct(product)} disabled={deletingId === product.id} title="Supprimer le produit" aria-label={`Supprimer ${product.name}`} className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-red-100 bg-red-50 px-2.5 py-1.5 text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50">
                          {deletingId === product.id ? <RefreshCw size={13} className="animate-spin" /> : <Trash2 size={13} />}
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

        <div className="border-t border-gray-100 px-5 py-4"><p className="text-xs text-gray-500">{loading ? "Récupération des données..." : `Affichage de ${filteredProducts.length} produit(s) sur ${products.length} produit(s) enregistrés.`}</p></div>
      </section>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCreateForm(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="create-product-title" className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="create-product-title" className="text-lg font-bold text-brand">{editingProduct ? "Modifier un produit" : "Ajouter un produit"}</h2><p className="mt-1 text-sm text-gray-500">{editingProduct ? "Modifiez les informations du produit. La quantité en stock est gérée séparément." : "La quantité initiale sera enregistrée comme une entrée de stock automatique."}</p></div><button type="button" onClick={closeCreateForm} disabled={creating} aria-label="Fermer" className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 disabled:opacity-50"><X size={18} /></button></div>
            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><label htmlFor="product-reference" className="mb-1.5 block text-sm font-medium text-gray-600">Référence *</label><input id="product-reference" required maxLength={100} value={productForm.reference} onChange={(event) => setProductForm({ ...productForm, reference: event.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" /></div>
                <div><label htmlFor="product-name" className="mb-1.5 block text-sm font-medium text-gray-600">Nom du produit *</label><input id="product-name" required maxLength={150} value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" /></div>
                <div><label htmlFor="product-category" className="mb-1.5 block text-sm font-medium text-gray-600">Catégorie *</label><select id="product-category" required value={productForm.categoryId} onChange={(event) => setProductForm({ ...productForm, categoryId: event.target.value })} disabled={categoriesLoading} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-secondary"><option value="">Sélectionner une catégorie</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
                <div><label htmlFor="product-brand" className="mb-1.5 block text-sm font-medium text-gray-600">Marque</label><input id="product-brand" value={productForm.brand} onChange={(event) => setProductForm({ ...productForm, brand: event.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" /></div>
                <div>
                  <label htmlFor="product-purchase-price" className="mb-1.5 block text-sm font-medium text-gray-600">Prix d'achat TTC (DT) *</label>
                  <input id="product-purchase-price" type="number" min="0" step="0.001" required value={productForm.purchasePrice} onChange={(event) => setProductForm({ ...productForm, purchasePrice: event.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" />
                  <p className="mt-1 text-xs text-gray-400">Saisissez le prix d'achat TTC. Les autres prix seront calculés automatiquement.</p>
                </div>
                <div>
                  <label htmlFor="product-purchase-price-ht" className="mb-1.5 block text-sm font-medium text-gray-600">Prix d'achat HT (DT)</label>
                  <input id="product-purchase-price-ht" type="text" readOnly value={Number.isFinite(Number(productForm.purchasePrice)) ? (Number(productForm.purchasePrice) / 1.19).toFixed(3) : "0.000"} className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-600" />
                  <p className="mt-1 text-xs text-gray-400">Prix d'achat TTC ÷ 1,19</p>
                </div>
                <div>
                  <label htmlFor="product-selling-price" className="mb-1.5 block text-sm font-medium text-gray-600">Prix de vente (DT)</label>
                  <input id="product-selling-price" type="text" readOnly value={Number.isFinite(Number(productForm.purchasePrice)) ? (Math.round(((Number(productForm.purchasePrice) / 1.19) * 1.6 + Number.EPSILON) * 1000) / 1000).toFixed(3) : "0.000"} className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-600" />
                  <p className="mt-1 text-xs text-gray-400">Prix d'achat HT × 1,6</p>
                </div>
                <div>
                  <label htmlFor="product-initial-quantity" className="mb-1.5 block text-sm font-medium text-gray-600">
                    {editingProduct ? "Quantité en stock *" : "Stock initial *"}
                  </label>
                  <input
                    id="product-initial-quantity"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={productForm.quantity}
                    onChange={(event) => setProductForm({ ...productForm, quantity: event.target.value })}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary"
                  />
                  <p className="mt-1 text-xs text-gray-400">
                    {editingProduct
                      ? "Vous pouvez ajuster le stock. Une entrée IN ou une sortie OUT sera automatiquement enregistrée."
                      : "Si la quantité est supérieure à 0, un mouvement IN sera créé."}
                  </p>
                </div>
                <div><label htmlFor="product-min-quantity" className="mb-1.5 block text-sm font-medium text-gray-600">Seuil de stock minimal *</label><input id="product-min-quantity" type="number" min="0" step="1" required value={productForm.minQuantity} onChange={(event) => setProductForm({ ...productForm, minQuantity: event.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" /></div>
                <div className="sm:col-span-2"><label htmlFor="product-description" className="mb-1.5 block text-sm font-medium text-gray-600">Description</label><textarea id="product-description" rows={2} maxLength={1000} value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" /></div>
                <div><label htmlFor="product-location" className="mb-1.5 block text-sm font-medium text-gray-600">Emplacement</label><input id="product-location" value={productForm.location} onChange={(event) => setProductForm({ ...productForm, location: event.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" /></div>
                <div><label htmlFor="product-image" className="mb-1.5 block text-sm font-medium text-gray-600">Image (URL)</label><input id="product-image" type="url" value={productForm.image} onChange={(event) => setProductForm({ ...productForm, image: event.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" /></div>
              </div>
              {createError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{createError}</p>}
              <div className="flex justify-end gap-2 border-t border-gray-100 pt-4"><button type="button" onClick={closeCreateForm} disabled={creating} className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50">Annuler</button><button type="submit" disabled={creating || categories.length === 0} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-secondary disabled:opacity-50">{creating && <RefreshCw size={15} className="animate-spin" />}{creating ? (editingProduct ? "Enregistrement..." : "Création...") : (editingProduct ? "Enregistrer les modifications" : "Créer le produit")}</button></div>
            </form>
          </section>
        </div>
      )}

      {sellingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSellForm(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="sell-product-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="sell-product-title" className="text-lg font-bold text-brand">Vendre un produit</h2><p className="mt-1 text-sm text-gray-500">{sellingProduct.name} · {sellingProduct.reference}</p></div><button type="button" onClick={closeSellForm} disabled={selling} aria-label="Fermer" className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 disabled:opacity-50"><X size={18} /></button></div>
            <div className="mb-4 rounded-xl bg-gray-50 p-4"><div className="flex justify-between text-sm"><span className="text-gray-500">Stock disponible</span><strong className="text-brand">{sellingProduct.stock} unité(s)</strong></div><div className="mt-2 flex justify-between text-sm"><span className="text-gray-500">Prix de vente unitaire</span><strong className="text-brand">{formatPrice(sellingProduct.salePrice)}</strong></div></div>
            <form onSubmit={handleSellProduct} className="space-y-4"><div><label htmlFor="sell-quantity" className="mb-1.5 block text-sm font-medium text-gray-600">Quantité à vendre *</label><input id="sell-quantity" type="number" min="1" max={sellingProduct.stock} step="1" required autoFocus value={sellQuantity} onChange={(event) => setSellQuantity(event.target.value)} disabled={selling} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-secondary" /></div><p className="text-xs text-gray-500">Après confirmation, le stock sera diminué et un mouvement OUT sera ajouté automatiquement à l'historique.</p>{sellError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{sellError}</p>}<div className="flex justify-end gap-2 border-t border-gray-100 pt-4"><button type="button" onClick={closeSellForm} disabled={selling} className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50">Annuler</button><button type="submit" disabled={selling || sellingProduct.stock <= 0} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">{selling && <RefreshCw size={15} className="animate-spin" />}{selling ? "Enregistrement..." : "Confirmer la vente"}</button></div></form>
          </section>
        </div>
      )}
    </div>
  );
}
