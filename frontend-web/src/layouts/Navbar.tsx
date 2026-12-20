
import { NavLink } from "react-router";

const menuItems = [
  { name: "Vue générale", path: "/" },
  { name: "Produits", path: "/produits" },
  { name: "Factures", path: "/factures" },
  { name: "Mouvements", path: "/mouvements" },
  { name: "Dettes clients", path: "/dettes-clients" },
  { name: "Dettes fournisseurs", path: "/dettes-fournisseurs" },
];

export default function Navbar() {
  return (
    <nav className="w-full border-b border-[#E5E1F5] bg-lavender">
      <div
        className="flex min-h-[64px] items-stretch gap-1
                   overflow-x-auto px-5 md:px-8"
      >
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            className={({ isActive }) =>
              `flex shrink-0 items-center px-4 text-sm font-medium
               border-b-[3px] transition-colors
               ${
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
    </nav>
  );
}
