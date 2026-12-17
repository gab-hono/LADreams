import { describe, expect, it } from "vitest";
import { mapOffer, parseDuration, toCents, type DuffelOffer } from "./duffel";

describe("adaptateur Duffel", () => {
  it("convertit un montant texte en centimes sans erreur d'arrondi", () => {
    expect(toCents("65.82")).toBe(6_582);
    expect(toCents("120.5")).toBe(12_050);
    expect(toCents("99")).toBe(9_900);
  });

  it("convertit une durée ISO 8601 en minutes", () => {
    expect(parseDuration("PT1H59M")).toBe(119);
    expect(parseDuration("P1DT2H")).toBe(1_560);
    expect(parseDuration(null)).toBe(0);
  });

  it("transforme une offre Duffel avec escale au format commun", () => {
    const offer: DuffelOffer = {
      id: "off_123",
      total_amount: "65.82",
      total_currency: "EUR",
      slices: [
        {
          origin: { iata_code: "CDG" },
          destination: { iata_code: "MAD" },
          duration: "PT3H10M",
          segments: [
            { departing_at: "2027-01-15T07:15:00", arriving_at: "2027-01-15T08:20:00", marketing_carrier: { name: "Iberia" } },
            { departing_at: "2027-01-15T09:00:00", arriving_at: "2027-01-15T10:25:00", marketing_carrier: { name: "Iberia" } },
          ],
        },
      ],
    };

    expect(mapOffer(offer)).toEqual({
      id: "off_123",
      provider: "duffel",
      providerPriceCents: 6_582,
      currency: "EUR",
      itineraries: [
        {
          departure: { airport: "CDG", dateTime: "2027-01-15T07:15:00" },
          arrival: { airport: "MAD", dateTime: "2027-01-15T10:25:00" },
          durationMinutes: 190,
          stops: 1,
          airlines: ["Iberia"],
        },
      ],
    });
  });
});