import { describe, expect, it } from "vitest";
import { verifyPrice } from "./booking";

describe("verifyPrice", () => {
  it("détecte la hausse de 430 € à 495 € du sujet", () => {
    expect(verifyPrice(43_000, { available: true, providerPriceCents: 45_000 }, 10))
      .toEqual({ status: "changed", previousPriceCents: 43_000, finalPriceCents: 49_500 });
  });

  it("confirme un tarif inchangé", () => {
    expect(verifyPrice(43_000, { available: true, providerPriceCents: 39_091 }, 10))
      .toEqual({ status: "unchanged", finalPriceCents: 43_000 });
  });

  it("signale une offre qui n'est plus disponible", () => {
    expect(verifyPrice(43_000, { available: false }, 10)).toEqual({ status: "unavailable" });
  });
});