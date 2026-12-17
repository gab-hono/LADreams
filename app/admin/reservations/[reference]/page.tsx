import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { collectedFor } from "@/lib/domain/dashboard";
import { formatDateTime } from "@/lib/domain/format";
import { formatPrice } from "@/lib/domain/price";
import { startCheckoutAction } from "../../actions";
import { AutoRefresh } from "../../auto-refresh";
import { operationLabel } from "../../operation-labels";
import { StatusBadge } from "../../status-badge";

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "En cours",
  SUCCEEDED: "Réussi",
  FAILED: "Échoué",
  EXPIRED: "Expiré",
};

export default async function ReservationDetailPage({ params }: PageProps<"/admin/reservations/[reference]">) {
  await connection();
  const { reference } = await params;

  const reservation = await prisma.reservation.findUnique({
    where: { reference },
    include: {
      payments: { orderBy: { createdAt: "desc" } },
      logs: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!reservation) notFound();

  const collected = collectedFor(reservation);
  const details = reservation.flightDetails as { summary?: string; email?: string } | null;

  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-sm text-brand underline">← Tableau de bord</Link>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="space-y-1">
          <h1 className="font-mono text-2xl font-semibold text-slate-900">{reservation.reference}</h1>
          <p className="text-slate-700">{reservation.customerName} · {reservation.source === "AOS" ? "Import AOS" : "Réservation en ligne"}</p>
          {details?.summary && <p className="text-sm text-slate-600">{details.summary}</p>}
          {details?.email && <p className="text-sm text-slate-600">{details.email}</p>}
        </div>
        <div className="space-y-2 text-right">
          <StatusBadge status={reservation.status} />
          <p className="text-sm text-slate-600">
            Attendu : <strong>{formatPrice(reservation.amountCents)}</strong> · Encaissé : <strong>{formatPrice(collected)}</strong>
          </p>
          {(reservation.status === "PENDING" || reservation.status === "FAILED") && (
            <form action={startCheckoutAction.bind(null, reservation.id)}>
              <button type="submit" className="whitespace-nowrap rounded-lg bg-brand px-3 py-1.5 text-sm text-white hover:bg-brand-dark">
                Payer avec Stripe
              </button>
            </form>
          )}
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Paiements</h2>
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Prestataire</th>
                <th className="px-4 py-3 text-right font-medium">Attendu</th>
                <th className="px-4 py-3 text-right font-medium">Reçu</th>
                <th className="px-4 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {reservation.payments.map((payment) => (
                <tr key={payment.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(payment.createdAt)}</td>
                  <td className="px-4 py-3">{payment.provider === "stripe" ? "Stripe" : "Simulation"}</td>
                  <td className="px-4 py-3 text-right">{formatPrice(payment.amountExpectedCents)}</td>
                  <td className="px-4 py-3 text-right">
                    {payment.amountReceivedCents === null ? "—" : formatPrice(payment.amountReceivedCents)}
                  </td>
                  <td className="px-4 py-3">{PAYMENT_STATUS_LABELS[payment.status] ?? payment.status}</td>
                </tr>
              ))}
              {reservation.payments.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">Aucun paiement.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Historique</h2>
          <AutoRefresh />
        </div>
        <ol className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          {reservation.logs.map((log) => {
            const { label, tone } = operationLabel(log.type);
            return (
              <li key={log.id} className="space-y-0.5 px-4 py-3 text-sm">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="text-slate-500">{formatDateTime(log.createdAt)}</span>
                  <span className={`font-medium ${tone}`}>{label}</span>
                </p>
                <p className="text-slate-700">{log.message}</p>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
