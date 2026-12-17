import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { formatPrice } from "@/lib/domain/price";
import { startCheckoutAction } from "./actions";
import { StatusBadge } from "./status-badge";

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  await connection();
  const { erreur } = await searchParams;
  const reservations = await prisma.reservation.findMany({
    orderBy: [{ source: "asc" }, { createdAt: "asc" }],
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Réservations</h1>

      {typeof erreur === "string" && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{erreur}</p>
      )}

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Référence</th>
              <th className="px-4 py-3 font-medium">Client</th>
              <th className="px-4 py-3 font-medium">Origine</th>
              <th className="px-4 py-3 text-right font-medium">Montant</th>
              <th className="px-4 py-3 font-medium">Statut</th>
              <th className="px-4 py-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {reservations.map((reservation) => (
              <tr key={reservation.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-mono">{reservation.reference}</td>
                <td className="px-4 py-3">{reservation.customerName}</td>
                <td className="px-4 py-3 text-slate-600">{reservation.source === "AOS" ? "AOS" : "Site"}</td>
                <td className="px-4 py-3 text-right">{formatPrice(reservation.amountCents)}</td>
                <td className="px-4 py-3"><StatusBadge status={reservation.status} /></td>
                <td className="px-4 py-3">
                  {(reservation.status === "PENDING" || reservation.status === "FAILED") && (
                    <form action={startCheckoutAction.bind(null, reservation.id)}>
                      <button type="submit" className="rounded-lg bg-brand px-3 py-1.5 text-white hover:bg-brand-dark">
                        Payer avec Stripe
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {reservations.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                  Aucune réservation. Lancez <code>npm run db:seed</code> pour charger les données de démonstration.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
