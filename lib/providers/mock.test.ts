import { describe, expect, it } from "vitest";
import { mockProvider, PRICE_INCREASE_OFFER } from "./mock";

const criteria = { origin: "CDG", destination: "MAD", departureDate: "2027-01-15", passengers: 1 };
const signal = new AbortController().signal;

describe("fournisseur simulé", () => {
  it("renvoie trois offres pour un aller simple", async () => {
    const offers = await mockProvider.search(criteria, signal);
    expect(offers).toHaveLength(3);
    expect(offers[0].itineraries).toHaveLength(1);
  });

  it("calcule le prix selon les passagers et l'aller-retour", async () => {
    const offers = await mockProvider.search({ ...criteria, passengers: 2, returnDate: "2027-01-20" }, signal);
    expect(offers[0].itineraries).toHaveLength(2);
    expect(offers[0].providerPriceCents).toBe(41_200 * 2 * 2);
  });

  it("simule une hausse de tarif pour l'offre dédiée", async () => {
    expect(await mockProvider.checkPrice(`${PRICE_INCREASE_OFFER}~1~AS`))
      .toEqual({ available: true, providerPriceCents: 45_000 });
  });

  it("indique qu'une offre inconnue n'est plus disponible", async () => {
    expect(await mockProvider.checkPrice("inconnue~1~AS")).toEqual({ available: false });
  });

  it("interrompt la recherche si elle est annulée", async () => {
    const controller = new AbortController();
    const promise = mockProvider.search(criteria, controller.signal);
    controller.abort(new Error("Délai dépassé"));
    await expect(promise).rejects.toThrow("Délai dépassé");
  });
  
  it("exprime les horaires en heure locale, indépendamment du serveur", async () => {
    const [offer] = await mockProvider.search(criteria, signal);
    expect(offer.itineraries[0].departure.dateTime).toBe("2027-01-15T07:15:00");
    expect(offer.itineraries[0].arrival.dateTime).toBe("2027-01-15T09:30:00");
    });
});