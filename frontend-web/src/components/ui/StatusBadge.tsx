interface StatusBadgeProps {
  status: string;
}

const statusStyles: Record<string, string> = {
  Disponible: "bg-emerald-50 text-emerald-700",
  Faible: "bg-amber-50 text-amber-700",
  "Seuil atteint": "bg-amber-50 text-amber-700",
  Rupture: "bg-red-50 text-red-600",

  Payée: "bg-emerald-50 text-emerald-700",
  "Partiellement payée": "bg-amber-50 text-amber-700",
  "En attente": "bg-red-50 text-red-600",
  Payé: "bg-emerald-50 text-emerald-700",
  "Non payé": "bg-red-50 text-red-600",
  "En cours de paiement": "bg-amber-50 text-amber-700",

  Entrée: "bg-blue-50 text-blue-700",
  Sortie: "bg-red-50 text-red-600",
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  const style =
    statusStyles[status] ?? "bg-gray-100 text-gray-600";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1
                  text-xs font-medium ${style}`}
    >
      {status}
    </span>
  );
}