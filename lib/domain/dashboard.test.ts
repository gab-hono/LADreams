import { describe, expect, it } from "vitest";
import { summarize } from "./dashboard";

describe("summarize", () => {
  it("reproduit les données initiales du sujet (rien d'encaissé)", () => {
    const reservations = [45_000, 78_000, 32_000].map((amountCents) => ({
      amountCents,
      status: "PENDING" as const,
      payments: [],
    }));
    expect(summarize(reservations)).toEqual({
      totalCents: 155_000,
      collectedCents: 0,
      remainingCents: 155_000,
      anomalies: 0,
    });
  });

  it("ne compte que les paiements réussis", () => {
    const result = summarize([
      {
        amountCents: 45_000,
        status: "PAID",
        payments: [
          { status: "FAILED", amountReceivedCents: null },
          { status: "SUCCEEDED", amountReceivedCents: 45_000 },
        ],
      },
    ]);
    expect(result.collectedCents).toBe(45_000);
    expect(result.remainingCents).toBe(0);
  });

  it("garde le reste dû d'une réservation malgré un trop-perçu sur une autre", () => {
    const result = summarize([
      { amountCents: 10_000, status: "ANOMALY", payments: [{ status: "SUCCEEDED", amountReceivedCents: 15_000 }] },
      { amountCents: 20_000, status: "PENDING", payments: [] },
    ]);
    expect(result.collectedCents).toBe(15_000);
    expect(result.remainingCents).toBe(20_000);
    expect(result.anomalies).toBe(1);
  });
});
