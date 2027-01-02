import DebtManagementPage from "../../components/features/DebtManagementPage";

export default function DebtsPage() {
  return (
    <DebtManagementPage
      kind="client"
      records={[]}
      summary={{
        total: 0,
        paid: 0,
        remaining: 0,
        count: 0,
      }}
    />
  );
}