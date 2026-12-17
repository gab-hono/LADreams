type Status = "PENDING" | "PAID" | "FAILED" | "ANOMALY";

const STATUS_STYLES: Record<Status, { label: string; className: string }> = {
  PENDING: { label: "En attente", className: "bg-amber-100 text-amber-800" },
  PAID: { label: "Payée", className: "bg-emerald-100 text-emerald-800" },
  FAILED: { label: "Échec du paiement", className: "bg-red-100 text-red-800" },
  ANOMALY: { label: "Anomalie", className: "bg-purple-100 text-purple-800" },
};

export function StatusBadge({ status }: { status: Status }) {
  const { label, className } = STATUS_STYLES[status];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{label}</span>;
}
