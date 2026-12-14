import DebtManagementPage from "../../components/features/DebtManagementPage";
import { clientDebts } from "../../data/mockData";

export default function DebtsPage() {
  return (
    <DebtManagementPage
      kind="client"
      records={clientDebts}
      summary={{
        total: 18450,
        paid: 12300,
        remaining: 6150,
        count: 24,
      }}
    />
  );
}