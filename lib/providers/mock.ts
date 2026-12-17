import type { FlightOffer, FlightProvider, Itinerary, PriceCheck, SearchCriteria } from "./types";

// Offre dont le tarif augmente lors de la vérification (cas 430 € → 495 € du sujet)
export const PRICE_INCREASE_OFFER = "mock-ib";

// Tarifs par passager et par trajet, en centimes, marge non comprise
const CATALOG = [
  { code: "mock-af", airline: "Air France", time: "07:15", durationMinutes: 135, stops: 0, priceCents: 41_200 },
  { code: PRICE_INCREASE_OFFER, airline: "Iberia", time: "10:40", durationMinutes: 210, stops: 1, priceCents: 39_091 },
  { code: "mock-tp", airline: "TAP Air Portugal", time: "18:05", durationMinutes: 265, stops: 1, priceCents: 35_600 },
];

const INCREASED_PRICE_CENTS = 45_000;
const LATENCY_MS = 400;

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

// Ajoute des minutes à une heure locale "AAAA-MM-JJTHH:MM:SS".
// Le calcul se fait en UTC pour ne pas dépendre du fuseau horaire du serveur.
function addMinutes(localDateTime: string, minutes: number): string {
  const date = new Date(`${localDateTime}Z`);
  return new Date(date.getTime() + minutes * 60_000).toISOString().slice(0, 19);
}

function buildItinerary(from: string, to: string, date: string, entry: (typeof CATALOG)[number]): Itinerary {
  const departure = `${date}T${entry.time}:00`;
  return {
    departure: { airport: from, dateTime: departure },
    arrival: { airport: to, dateTime: addMinutes(departure, entry.durationMinutes) },
    durationMinutes: entry.durationMinutes,
    stops: entry.stops,
    airlines: [entry.airline],
  };
}

// Identifiant de la forme "mock-af~2~AR" : code, passagers, aller simple (AS) ou aller-retour (AR)
function parseOfferId(offerId: string) {
  const [code, passengers, tripType] = offerId.split("~");
  const entry = CATALOG.find((item) => item.code === code);
  const count = Number(passengers);
  if (!entry || !Number.isInteger(count) || count < 1 || !["AS", "AR"].includes(tripType)) return null;
  return { entry, passengers: count, legs: tripType === "AR" ? 2 : 1 };
}

export const mockProvider: FlightProvider = {
  name: "mock",

  async search(criteria: SearchCriteria, signal: AbortSignal): Promise<FlightOffer[]> {
    await wait(LATENCY_MS, signal);
    const legs = criteria.returnDate ? 2 : 1;

    return CATALOG.map((entry) => {
      const itineraries = [buildItinerary(criteria.origin, criteria.destination, criteria.departureDate, entry)];
      if (criteria.returnDate) {
        itineraries.push(buildItinerary(criteria.destination, criteria.origin, criteria.returnDate, entry));
      }
      return {
        id: `${entry.code}~${criteria.passengers}~${legs === 2 ? "AR" : "AS"}`,
        provider: "mock",
        itineraries,
        providerPriceCents: entry.priceCents * criteria.passengers * legs,
        currency: "EUR",
      };
    });
  },

  async checkPrice(offerId: string): Promise<PriceCheck> {
    const parsed = parseOfferId(offerId);
    if (!parsed) return { available: false };
    const unitPrice = parsed.entry.code === PRICE_INCREASE_OFFER ? INCREASED_PRICE_CENTS : parsed.entry.priceCents;
    return { available: true, providerPriceCents: unitPrice * parsed.passengers * parsed.legs };
  },
};