import DebtManagementPage from "../../components/features/DebtManagementPage";
import { supplierDebts } from "../../data/mockData";

export default function SupplierDebtsPage() {
  return (
    <DebtManagementPage
      kind="supplier"
      records={supplierDebts}
      summary={{
        total: 32800,
        paid: 21400,
        remaining: 11400,
        count: 18,
      }}
    />
  );
}