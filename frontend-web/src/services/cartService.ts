export interface CartItem {
  productId: string;
  quantity: number;
}

const STORAGE_KEY = "app-gestion-stock.cart.v1";
const CART_CHANGED_EVENT = "app-gestion-stock:cart-changed";

export function getCartItems(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is CartItem =>
      Boolean(
        item &&
        typeof item === "object" &&
        typeof (item as CartItem).productId === "string" &&
        (item as CartItem).productId.trim() &&
        Number.isSafeInteger((item as CartItem).quantity) &&
        (item as CartItem).quantity > 0
      )
    );
  } catch {
    return [];
  }
}

function saveCartItems(items: CartItem[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(CART_CHANGED_EVENT));
}

export function getCartCount(items: CartItem[] = getCartItems()): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function addProductToCart(
  productId: string,
  availableStock: number
): { success: boolean; quantity: number; message: string } {
  if (!productId.trim() || !Number.isSafeInteger(availableStock) || availableStock < 0) {
    return { success: false, quantity: 0, message: "Produit ou stock invalide." };
  }

  const items = getCartItems();
  const existing = items.find((item) => item.productId === productId);
  const nextQuantity = (existing?.quantity ?? 0) + 1;

  if (nextQuantity > availableStock) {
    return {
      success: false,
      quantity: existing?.quantity ?? 0,
      message: `Stock insuffisant pour ajouter une unité supplémentaire. Stock disponible : ${availableStock}.`
    };
  }

  if (existing) {
    saveCartItems(items.map((item) =>
      item.productId === productId ? { ...item, quantity: nextQuantity } : item
    ));
  } else {
    saveCartItems([...items, { productId, quantity: 1 }]);
  }

  return {
    success: true,
    quantity: nextQuantity,
    message: "Produit ajouté au panier."
  };
}

export function updateCartItemQuantity(productId: string, quantity: number): void {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new Error("La quantité doit être un entier strictement positif.");
  }

  const items = getCartItems();
  const exists = items.some((item) => item.productId === productId);
  if (!exists) return;

  saveCartItems(items.map((item) =>
    item.productId === productId ? { ...item, quantity } : item
  ));
}

export function removeCartItem(productId: string): void {
  saveCartItems(getCartItems().filter((item) => item.productId !== productId));
}

export function clearCart(): void {
  saveCartItems([]);
}

export function subscribeToCart(listener: (items: CartItem[]) => void): () => void {
  const refresh = () => listener(getCartItems());
  window.addEventListener(CART_CHANGED_EVENT, refresh);
  window.addEventListener("storage", refresh);

  return () => {
    window.removeEventListener(CART_CHANGED_EVENT, refresh);
    window.removeEventListener("storage", refresh);
  };
}
