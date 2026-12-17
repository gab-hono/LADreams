import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { collectedFor, summarize } from "@/lib/domain/dashboard";
import { formatDateTime } from "@/lib/domain/format";
import { formatPrice } from "@/lib/domain/price";
import { startCheckoutAction } from "./actions";
import { AutoRefresh } from "./auto-refresh";
import { operationLabel } from "./operation-labels";
import { StatusBadge } from "./status-badge";

function Kpi({ label, value, hint, tone = "text-slate-900" }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  await connection();
  const { erreur } = await searchParams;

  const [reservations, logs] = await Promise.all([
    prisma.reservation.findMany({
      orderBy: [{ source: "asc" }, { createdAt: "asc" }],
      include: { payments: true },
    }),
    prisma.operationLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { reservation: { select: { reference: true } } },
    }),
  ]);
  const summary = summarize(reservations);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-semibold text-slate-900">Tableau de bord</h1>
        <AutoRefresh />
      </div>

      {typeof erreur === "string" && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{erreur}</p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Montant total des réservations" value={formatPrice(summary.totalCents)} hint={`${reservations.length} réservations`} />
        <Kpi label="Montant encaissé" value={formatPrice(summary.collectedCents)} tone="text-emerald-700" />
        <Kpi label="Restant à encaisser" value={formatPrice(summary.remainingCents)} tone="text-amber-700" />
        <Kpi
          label="Anomalies à traiter"
          value={String(summary.anomalies)}
          tone={summary.anomalies > 0 ? "text-purple-700" : "text-slate-900"}
          hint={summary.anomalies > 0 ? "Vérification manuelle requise" : "Aucune"}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Réservations</h2>
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Référence</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Origine</th>
                <th className="px-4 py-3 text-right font-medium">Montant</th>
                <th className="px-4 py-3 text-right font-medium">Encaissé</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((reservation) => (
                <tr key={reservation.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-mono">
                    <Link href={`/admin/reservations/${reservation.reference}`} className="text-brand underline">
                      {reservation.reference}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{reservation.customerName}</td>
                  <td className="px-4 py-3 text-slate-600">{reservation.source === "AOS" ? "AOS" : "Site"}</td>
                  <td className="px-4 py-3 text-right">{formatPrice(reservation.amountCents)}</td>
                  <td className="px-4 py-3 text-right">{formatPrice(collectedFor(reservation))}</td>
                  <td className="px-4 py-3"><StatusBadge status={reservation.status} /></td>
                  <td className="px-4 py-3">
                    {(reservation.status === "PENDING" || reservation.status === "FAILED") && (
                      <form action={startCheckoutAction.bind(null, reservation.id)}>
                        <button type="submit" className="whitespace-nowrap rounded-lg bg-brand px-3 py-1.5 text-white hover:bg-brand-dark">
                          Payer avec Stripe
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {reservations.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    Aucune réservation. Lancez <code>npm run db:seed</code> pour charger les données de démonstration.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Historique des opérations</h2>
        <ol className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          {logs.map((log) => {
            const { label, tone } = operationLabel(log.type);
            return (
              <li key={log.id} className="space-y-0.5 px-4 py-3 text-sm">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="text-slate-500">{formatDateTime(log.createdAt)}</span>
                  <span className="font-mono">{log.reservation?.reference ?? "—"}</span>
                  <span className={`font-medium ${tone}`}>{label}</span>
                </p>
                <p className="text-slate-700">{log.message}</p>
              </li>
            );
          })}
          {logs.length === 0 && <li className="px-4 py-6 text-center text-slate-500">Aucune opération enregistrée.</li>}
        </ol>
      </section>
    </div>
  );
}
