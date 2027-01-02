import DebtManagementPage from "../../components/features/DebtManagementPage";
import { supplierDebts } from "../../data/mockData";

export default function SupplierDebtsPage() {
  return (
    <DebtManagementPage
      kind="supplier"
      records={supplierDebts}
      summary={{
        total: 0,
        paid: 0,
        remaining: 0,
        count: 0,
      }}
    />
  );
}