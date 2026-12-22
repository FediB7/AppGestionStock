import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet } from "react-router";
import Header from "./Header";
import Navbar from "./Navbar";
import CartPage from "../pages/products/CartPage";
import {
  getCartItems,
  subscribeToCart,
  type CartItem,
} from "../services/cartService";

export default function MainLayout() {
  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => subscribeToCart(setCartItems), []);

  const cartCount = useMemo(
    () => cartItems.reduce((total, item) => total + item.quantity, 0),
    [cartItems],
  );

  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);

  return (
    <div className="min-h-screen bg-page">
      <Header />
      <Navbar cartCount={cartCount} onCartClick={openCart} />

      <main className="w-full px-5 py-7 md:px-8 md:py-8">
        <Outlet />
      </main>

      {cartOpen && <CartPage onClose={closeCart} />}
    </div>
  );
}
