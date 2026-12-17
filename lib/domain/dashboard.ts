import type { ReservationStatus } from "./payment-outcome";

type PaymentForSummary = { status: string; amountReceivedCents: number | null };
type ReservationForSummary = { amountCents: number; status: ReservationStatus; payments: PaymentForSummary[] };

// Montant réellement encaissé pour une réservation : somme des paiements réussis
export function collectedFor(reservation: { payments: PaymentForSummary[] }): number {
  return reservation.payments
    .filter((payment) => payment.status === "SUCCEEDED")
    .reduce((sum, payment) => sum + (payment.amountReceivedCents ?? 0), 0);
}

// Indicateurs du tableau de bord. Le « restant » est calculé réservation par réservation :
// un trop-perçu sur une réservation ne doit pas masquer ce qui reste dû sur une autre.
export function summarize(reservations: ReservationForSummary[]) {
  let totalCents = 0;
  let collectedCents = 0;
  let remainingCents = 0;
  let anomalies = 0;

  for (const reservation of reservations) {
    const collected = collectedFor(reservation);
    totalCents += reservation.amountCents;
    collectedCents += collected;
    remainingCents += Math.max(reservation.amountCents - collected, 0);
    if (reservation.status === "ANOMALY") anomalies += 1;
  }

  return { totalCents, collectedCents, remainingCents, anomalies };
}
