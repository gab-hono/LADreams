import { describe, expect, it } from "vitest";
import { searchFlights } from "./search";
import type { FlightOffer, FlightProvider } from "@/lib/providers/types";

const criteria = { origin: "CDG", destination: "MAD", departureDate: "2027-01-15", passengers: 1 };

function offer(id: string, priceCents: number): FlightOffer {
  return { id, provider: "mock", itineraries: [], providerPriceCents: priceCents, currency: "EUR" };
}

function provider(name: "mock" | "duffel", search: FlightProvider["search"]): FlightProvider {
  return { name, search, checkPrice: async () => ({ available: false }) };
}

const neverResponds = provider("duffel", (_criteria, signal) =>
  new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
);

describe("searchFlights", () => {
  it("applique la marge et trie par prix final croissant", async () => {
    const result = await searchFlights(criteria, {
      providers: [provider("mock", async () => [offer("cher", 50_000), offer("bon", 30_000)])],
      commissionRate: 10,
      timeoutMs: 1_000,
    });
    expect(result.offers.map((o) => o.id)).toEqual(["bon", "cher"]);
    expect(result.offers[0].finalPriceCents).toBe(33_000);
  });

  it("renvoie les offres disponibles si un fournisseur dépasse le délai", async () => {
    const result = await searchFlights(criteria, {
      providers: [provider("mock", async () => [offer("a", 30_000)]), neverResponds],
      commissionRate: 10,
      timeoutMs: 50,
    });
    expect(result.offers).toHaveLength(1);
    expect(result.providers).toEqual([
      { name: "mock", status: "ok" },
      { name: "duffel", status: "timeout" },
    ]);
  });

  it("signale l'erreur d'un fournisseur sans bloquer les autres", async () => {
    const result = await searchFlights(criteria, {
      providers: [provider("mock", async () => [offer("a", 30_000)]), provider("duffel", async () => { throw new Error("500"); })],
      commissionRate: 10,
      timeoutMs: 1_000,
    });
    expect(result.offers).toHaveLength(1);
    expect(result.providers[1].status).toBe("error");
  });
});