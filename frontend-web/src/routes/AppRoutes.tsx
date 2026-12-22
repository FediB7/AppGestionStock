import { Routes, Route, Navigate } from "react-router";

import MainLayout from "../layouts/MainLayout";

import DashboardPage from "../pages/dashboard/DashboardPage";
import ProductsPage from "../pages/products/ProductsPage";
import ProductFormPage from "../pages/products/ProductFormPage";
import PurchaseInvoicesPage from "../pages/invoices/PurchaseInvoicesPage";
import MovementsPage from "../pages/movements/MovementsPage";
import DebtsPage from "../pages/debts/DebtsPage";
import SupplierDebtsPage from "../pages/suppliers/SupplierDebtsPage";

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<DashboardPage />} />

        <Route path="produits" element={<ProductsPage />} />
        <Route path="produits/nouveau" element={<ProductFormPage />} />
        <Route path="produits/:id/modifier" element={<ProductFormPage />} />
        {/* Le panier est maintenant une fenêtre modale depuis le catalogue. */}
        <Route path="panier" element={<Navigate to="/produits" replace />} />

        <Route path="factures" element={<PurchaseInvoicesPage />} />
        <Route path="mouvements" element={<MovementsPage />} />
        <Route path="dettes-clients" element={<DebtsPage />} />
        <Route path="dettes-fournisseurs" element={<SupplierDebtsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
