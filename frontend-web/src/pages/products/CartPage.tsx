import { useCallback, useEffect, useMemo, useState, type MouseEvent as ReactMouseEvent } from "react";
import {
  CheckCircle2,
  Minus,
  Plus,
  RefreshCw,
  ShoppingCart,
  Trash2,
  X,
  XCircle
} from "lucide-react";

import {
  clearCart,
  getCartItems,
  removeCartItem,
  subscribeToCart,
  updateCartItemQuantity,
  type CartItem
} from "../../services/cartService";
import {
  getAllProducts,
  sellCart,
  type Product
} from "../../services/productService";

interface CartLineView extends CartItem {
  product: Product | null;
}

interface CartPageProps {
  onClose: () => void;
  onSaleCompleted?: () => void | Promise<void>;
}

function formatPrice(value: number): string {
  return `${value.toFixed(3)} DT`;
}

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "response" in error
  ) {
    const response = (error as {
      response?: { data?: { message?: string } };
    }).response;
    if (response?.data?.message) return response.data.message;
  }

  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

export default function CartPage({
  onClose,
  onSaleCompleted
}: CartPageProps) {
  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selling, setSelling] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setProducts(await getAllProducts());
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
    return subscribeToCart(setCartItems);
  }, [loadProducts]);

  // Bloquer le défilement de la page arrière et permettre la fermeture avec Échap.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !selling) onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, selling]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products]
  );

  const lines = useMemo<CartLineView[]>(
    () => cartItems.map((item) => ({
      ...item,
      product: productById.get(item.productId) ?? null
    })),
    [cartItems, productById]
  );

  const totalUnits = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );
  const totalAmount = lines.reduce(
    (total, line) => total + (
      line.product ? line.product.salePrice * line.quantity : 0
    ),
    0
  );
  const hasUnavailableProduct = lines.some((line) => !line.product);
  const hasInsufficientStock = lines.some(
    (line) => line.product && line.quantity > line.product.stock
  );

  function handleQuantityChange(line: CartLineView, delta: number) {
    if (!line.product) return;

    const nextQuantity = line.quantity + delta;
    if (nextQuantity <= 0) return;

    if (nextQuantity > line.product.stock) {
      setError(
        `Stock insuffisant pour ${line.product.name}. Stock disponible : ${line.product.stock}.`
      );
      return;
    }

    setError("");
    updateCartItemQuantity(line.productId, nextQuantity);
  }

  async function handleCheckout() {
    setError("");
    setSuccess("");

    if (lines.length === 0) {
      setError("Le panier est vide.");
      return;
    }
    if (hasUnavailableProduct) {
      setError(
        "Un produit du panier n'existe plus dans le catalogue. Supprimez cette ligne avant de continuer."
      );
      return;
    }
    if (hasInsufficientStock) {
      setError(
        "Certaines quantités dépassent le stock disponible. Corrigez le panier avant de valider."
      );
      return;
    }

    try {
      setSelling(true);
      const result = await sellCart(
        cartItems.map(({ productId, quantity }) => ({ productId, quantity }))
      );
      clearCart();
      setCartItems([]);
      setSuccess(
        `Vente enregistrée avec succès. Référence : ${result.saleReference}. ${result.totalItems} produit(s), ${result.totalUnits} unité(s). ${result.items.length} mouvement(s) OUT créé(s).`
      );
      if (onSaleCompleted) {
        await onSaleCompleted();
      } else {
        await loadProducts();
      }
    } catch (err) {
      setError(getErrorMessage(err));
      await loadProducts();
    } finally {
      setSelling(false);
    }
  }

  function handleBackdropMouseDown(
    event: ReactMouseEvent<HTMLDivElement>
  ) {
    if (event.target === event.currentTarget && !selling) onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={handleBackdropMouseDown}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-modal-title"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/60 bg-white shadow-2xl shadow-slate-950/25"
      >
        <header className="flex items-center justify-between gap-4 border-b border-gray-100 px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lavender text-secondary">
              <ShoppingCart size={21} />
            </div>
            <div className="min-w-0">
              <h2 id="cart-modal-title" className="text-lg font-bold text-brand">
                Panier de vente
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                {cartItems.length} référence(s) · {totalUnits} unité(s)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={selling}
            aria-label="Fermer le panier"
            className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-brand disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X size={20} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {success && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700"
            >
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              <p>{success}</p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <XCircle size={18} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <section className="overflow-hidden rounded-xl border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-5">
              <div>
                <h3 className="font-semibold text-brand">Articles sélectionnés</h3>
                <p className="mt-1 text-xs text-gray-500">
                  Vérifiez les quantités et le stock disponible avant la vente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearCart();
                  setCartItems([]);
                  setError("");
                  setSuccess("");
                }}
                disabled={cartItems.length === 0 || selling}
                className="inline-flex items-center gap-2 rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={14} /> Vider le panier
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-3 p-12 text-sm text-gray-500">
                <RefreshCw size={18} className="animate-spin" />
                Actualisation du stock...
              </div>
            ) : lines.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
                <div className="rounded-full bg-lavender p-4">
                  <ShoppingCart size={28} className="text-secondary" />
                </div>
                <p className="font-semibold text-brand">
                  {success ? "Vente terminée" : "Votre panier est vide"}
                </p>
                <p className="max-w-md text-sm text-gray-500">
                  {success
                    ? "La vente a été enregistrée. Vous pouvez fermer cette fenêtre et continuer."
                    : "Ajoutez des produits depuis le catalogue pour préparer une vente groupée."}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-1 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-secondary"
                >
                  {success ? "Fermer" : "Continuer les achats"}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[690px] text-left">
                  <thead className="bg-gray-50 text-[10px] font-semibold text-gray-500">
                    <tr>
                      <th className="px-4 py-3 sm:px-5">PRODUIT</th>
                      <th className="px-4 py-3">PRIX UNIT.</th>
                      <th className="px-4 py-3">STOCK</th>
                      <th className="px-4 py-3">QUANTITÉ</th>
                      <th className="px-4 py-3">SOUS-TOTAL</th>
                      <th className="px-4 py-3">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {lines.map((line) => (
                      <tr key={line.productId} className="text-xs sm:text-sm">
                        <td className="px-4 py-4 sm:px-5">
                          {line.product ? (
                            <>
                              <p className="font-semibold text-brand">
                                {line.product.name}
                              </p>
                              <p className="mt-1 text-[10px] text-gray-400">
                                {line.product.reference}
                              </p>
                            </>
                          ) : (
                            <p className="font-medium text-red-600">
                              Produit introuvable
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-brand">
                          {line.product ? formatPrice(line.product.salePrice) : "—"}
                        </td>
                        <td className="px-4 py-4">
                          {line.product ? (
                            <span className={line.quantity > line.product.stock ? "font-semibold text-red-600" : "text-brand"}>
                              {line.product.stock} unité(s)
                            </span>
                          ) : (
                            <span className="text-red-600">Indisponible</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <div className="inline-flex items-center gap-1 rounded-lg border border-gray-200 p-1">
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(line, -1)}
                              disabled={selling || line.quantity <= 1}
                              aria-label="Diminuer la quantité"
                              className="rounded-md p-1.5 text-gray-500 transition hover:bg-gray-100 disabled:opacity-30"
                            >
                              <Minus size={13} />
                            </button>
                            <span className="min-w-6 text-center font-semibold text-brand">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(line, 1)}
                              disabled={selling || !line.product || line.quantity >= line.product.stock}
                              aria-label="Augmenter la quantité"
                              className="rounded-md p-1.5 text-gray-500 transition hover:bg-gray-100 disabled:opacity-30"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-4 font-semibold text-brand">
                          {line.product
                            ? formatPrice(line.product.salePrice * line.quantity)
                            : "—"}
                        </td>
                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => removeCartItem(line.productId)}
                            disabled={selling}
                            aria-label="Retirer du panier"
                            className="rounded-md p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-40"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {lines.length > 0 && (
            <section className="mt-4 ml-auto w-full max-w-md rounded-xl border border-gray-200 bg-gray-50/70 p-4 sm:p-5">
              <h3 className="font-bold text-brand">Récapitulatif de la vente</h3>
              <div className="mt-3 flex justify-between text-sm text-gray-500">
                <span>Nombre de références</span>
                <span>{cartItems.length}</span>
              </div>
              <div className="mt-2 flex justify-between text-sm text-gray-500">
                <span>Quantité totale</span>
                <span>{totalUnits}</span>
              </div>
              <div className="mt-3 flex justify-between border-t border-gray-200 pt-3 text-base font-bold text-brand">
                <span>Total à payer</span>
                <span>{formatPrice(totalAmount)}</span>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                La validation diminue le stock de chaque produit et enregistre un mouvement OUT par référence.
              </p>
            </section>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <button
              type="button"
              onClick={onClose}
              disabled={selling}
              className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
            >
              Continuer les achats
            </button>
            <button
              type="button"
              onClick={() => void handleCheckout()}
              disabled={loading || selling || cartItems.length === 0 || hasUnavailableProduct || hasInsufficientStock}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {selling && <RefreshCw size={16} className="animate-spin" />}
              {selling ? "Enregistrement de la vente..." : "Confirmer la vente"}
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
