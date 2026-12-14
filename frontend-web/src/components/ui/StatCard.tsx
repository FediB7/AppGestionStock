import type { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: string;
  description: string;
  icon?: ReactNode;
  accent?: string;
}

export default function StatCard({
  title,
  value,
  description,
  icon,
  accent = "text-emerald-600",
}: StatCardProps) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5">

      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {title}
        </p>

        <span className="text-secondary">
          {icon}
        </span>
      </div>

      <h2 className="mt-3 text-2xl font-bold text-brand">
        {value}
      </h2>

      <p className={`mt-2 text-xs font-medium ${accent}`}>
        {description}
      </p>

    </div>
  );
}