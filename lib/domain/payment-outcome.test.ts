import { describe, expect, it } from "vitest";
import { resolveCompletedPayment } from "./payment-outcome";

describe("resolveCompletedPayment", () => {
  it("confirme le paiement quand le montant reçu est celui attendu", () => {
    expect(resolveCompletedPayment({ reservationStatus: "PENDING", expectedCents: 45_000, receivedCents: 45_000 }))
      .toEqual({ kind: "confirmed" });
  });

  it("autorise un nouvel essai après un échec", () => {
    expect(resolveCompletedPayment({ reservationStatus: "FAILED", expectedCents: 45_000, receivedCents: 45_000 }))
      .toEqual({ kind: "confirmed" });
  });

  it("signale une anomalie si le montant reçu est inférieur", () => {
    expect(resolveCompletedPayment({ reservationStatus: "PENDING", expectedCents: 45_000, receivedCents: 3_000 }))
      .toEqual({ kind: "amount_mismatch", expectedCents: 45_000, receivedCents: 3_000 });
  });

  it("signale une anomalie si le montant reçu est supérieur", () => {
    expect(resolveCompletedPayment({ reservationStatus: "PENDING", expectedCents: 45_000, receivedCents: 50_000 }).kind)
      .toBe("amount_mismatch");
  });

  it("détecte un second paiement pour une réservation déjà payée", () => {
    expect(resolveCompletedPayment({ reservationStatus: "PAID", expectedCents: 45_000, receivedCents: 45_000 }))
      .toEqual({ kind: "already_paid" });
  });
});
