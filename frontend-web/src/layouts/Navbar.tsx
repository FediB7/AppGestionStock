
import { NavLink } from "react-router";
import { ShoppingCart } from "lucide-react";

interface NavbarProps {
  cartCount: number;
  onCartClick: () => void;
}

const menuItems = [
  { name: "Vue générale", path: "/" },
  { name: "Produits", path: "/produits" },
  { name: "Factures", path: "/factures" },
  { name: "Mouvements", path: "/mouvements" },
  { name: "Dettes clients", path: "/dettes-clients" },
  { name: "Dettes fournisseurs", path: "/dettes-fournisseurs" },
];

export default function Navbar({ cartCount, onCartClick }: NavbarProps) {
  return (
    <nav className="w-full border-b border-[#E5E1F5] bg-lavender">
      <div className="flex min-h-[64px] items-stretch justify-between gap-3 px-5 md:px-8">

        {/* Liens de navigation */}
        <div className="flex min-w-0 items-stretch gap-1 overflow-x-auto">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                `flex shrink-0 items-center border-b-[3px] px-4 text-sm font-medium transition-colors ${
                  isActive
                    ? "border-[#7769D8] text-[#7769D8]"
                    : "border-transparent text-brand hover:text-[#7769D8]"
                }`
              }
            >
              {item.name}
            </NavLink>
          ))}
        </div>

        {/* Panier à droite */}
        <button
          type="button"
          onClick={onCartClick}
          className="relative my-auto inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-brand shadow-sm transition hover:bg-[#EEEDFF]"
          aria-label={`Ouvrir le panier, ${cartCount} article(s)`}
        >
          <ShoppingCart size={18} />
          <span>Panier</span>
          <span className="flex min-w-5 h-5 items-center justify-center rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">
            {cartCount}
          </span>
        </button>

      </div>
    </nav>
  );
}
