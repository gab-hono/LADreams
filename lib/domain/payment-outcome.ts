export type ReservationStatus = "PENDING" | "PAID" | "FAILED" | "ANOMALY";

export type CompletedPaymentOutcome =
  | { kind: "confirmed" }
  | { kind: "amount_mismatch"; expectedCents: number; receivedCents: number }
  | { kind: "already_paid" };

// Décide de l'effet d'un paiement confirmé par Stripe sur une réservation.
// Toute différence de montant, dans un sens comme dans l'autre, est une anomalie à vérifier par un agent.
export function resolveCompletedPayment(input: {
  reservationStatus: ReservationStatus;
  expectedCents: number;
  receivedCents: number;
}): CompletedPaymentOutcome {
  if (input.reservationStatus === "PAID") return { kind: "already_paid" };
  if (input.receivedCents !== input.expectedCents) {
    return { kind: "amount_mismatch", expectedCents: input.expectedCents, receivedCents: input.receivedCents };
  }
  return { kind: "confirmed" };
}
