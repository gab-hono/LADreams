import { z } from "zod";
import type { FlightOffer, FlightProvider, Itinerary, PriceCheck, SearchCriteria } from "./types";

const API_URL = "https://api.duffel.com/air";
const MAX_OFFERS = 10;
const CHECK_TIMEOUT_MS = 8_000;

// Seuls les champs utilisés sont validés : une réponse inattendue est rejetée proprement
const segmentSchema = z.object({
  departing_at: z.string(),
  arriving_at: z.string(),
  marketing_carrier: z.object({ name: z.string() }),
});

const sliceSchema = z.object({
  origin: z.object({ iata_code: z.string() }),
  destination: z.object({ iata_code: z.string() }),
  duration: z.string().nullable(),
  segments: z.array(segmentSchema).min(1),
});

const offerSchema = z.object({
  id: z.string(),
  total_amount: z.string(),
  total_currency: z.string(),
  slices: z.array(sliceSchema).min(1),
});

export type DuffelOffer = z.infer<typeof offerSchema>;

const searchResponseSchema = z.object({ data: z.object({ offers: z.array(offerSchema) }) });
const offerResponseSchema = z.object({ data: z.object({ total_amount: z.string(), total_currency: z.string() }) });

// "65.82" → 6582, sans passer par un nombre à virgule
export function toCents(amount: string): number {
  const [euros, decimals = ""] = amount.split(".");
  return Number(euros) * 100 + Number(decimals.padEnd(2, "0").slice(0, 2));
}

// Durée au format ISO 8601 ("PT1H59M", "P1DT2H") → minutes
export function parseDuration(duration: string | null): number {
  const match = duration?.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/);
  if (!match) return 0;
  const [, days = "0", hours = "0", minutes = "0"] = match;
  return Number(days) * 1440 + Number(hours) * 60 + Number(minutes);
}

// Transforme une offre Duffel au format commun FlightOffer
export function mapOffer(offer: DuffelOffer): FlightOffer {
  const itineraries: Itinerary[] = offer.slices.map((slice) => {
    const first = slice.segments[0];
    const last = slice.segments[slice.segments.length - 1];
    return {
      departure: { airport: slice.origin.iata_code, dateTime: first.departing_at.slice(0, 19) },
      arrival: { airport: slice.destination.iata_code, dateTime: last.arriving_at.slice(0, 19) },
      durationMinutes: parseDuration(slice.duration),
      stops: slice.segments.length - 1,
      airlines: [...new Set(slice.segments.map((segment) => segment.marketing_carrier.name))],
    };
  });

  return {
    id: offer.id,
    provider: "duffel",
    itineraries,
    providerPriceCents: toCents(offer.total_amount),
    currency: offer.total_currency,
  };
}

async function duffelFetch(path: string, init: RequestInit): Promise<Response> {
  const token = process.env.DUFFEL_API_TOKEN;
  if (!token) throw new Error("DUFFEL_API_TOKEN n'est pas configuré.");
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "Duffel-Version": "v2",
      Authorization: `Bearer ${token}`,
    },
  });
}

export const duffelProvider: FlightProvider = {
  name: "duffel",

  async search(criteria: SearchCriteria, signal: AbortSignal): Promise<FlightOffer[]> {
    const slices = [{ origin: criteria.origin, destination: criteria.destination, departure_date: criteria.departureDate }];
    if (criteria.returnDate) {
      slices.push({ origin: criteria.destination, destination: criteria.origin, departure_date: criteria.returnDate });
    }

    const response = await duffelFetch("/offer_requests?return_offers=true", {
      method: "POST",
      signal,
      body: JSON.stringify({
        data: {
          slices,
          passengers: Array.from({ length: criteria.passengers }, () => ({ type: "adult" })),
          cabin_class: "economy",
        },
      }),
    });
    if (!response.ok) throw new Error(`Duffel a répondu ${response.status}`);

    const { data } = searchResponseSchema.parse(await response.json());
    return data.offers
      .filter((offer) => offer.total_currency === "EUR")
      .map(mapOffer)
      .sort((a, b) => a.providerPriceCents - b.providerPriceCents)
      .slice(0, MAX_OFFERS);
  },

  async checkPrice(offerId: string): Promise<PriceCheck> {
    const response = await duffelFetch(`/offers/${encodeURIComponent(offerId)}`, {
      method: "GET",
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    if (response.status === 404 || response.status === 422) return { available: false };
    if (!response.ok) throw new Error(`Duffel a répondu ${response.status}`);

    const { data } = offerResponseSchema.parse(await response.json());
    if (data.total_currency !== "EUR") return { available: false };
    return { available: true, providerPriceCents: toCents(data.total_amount) };
  },
};