export type ProviderName = "duffel" | "mock";

export interface SearchCriteria {
  origin: string;          // code IATA, ex. "CDG"
  destination: string;
  departureDate: string;   // AAAA-MM-JJ
  returnDate?: string;     // absent = aller simple
  passengers: number;
}

export interface Itinerary {
  // Heures locales de l'aéroport, sans fuseau horaire (format "AAAA-MM-JJTHH:MM:SS", comme Duffel)
  departure: { airport: string; dateTime: string };
  arrival: { airport: string; dateTime: string };
  durationMinutes: number;
  stops: number;
  airlines: string[];
}

export interface FlightOffer {
  id: string;                    // identifiant chez le fournisseur
  provider: ProviderName;
  itineraries: Itinerary[];      // 1 = aller simple, 2 = aller-retour
  providerPriceCents: number;    // prix total, marge non comprise
  currency: string;
}

export type PriceCheck =
  | { available: true; providerPriceCents: number }
  | { available: false };

export interface FlightProvider {
  readonly name: ProviderName;
  search(criteria: SearchCriteria, signal: AbortSignal): Promise<FlightOffer[]>;
  checkPrice(offerId: string): Promise<PriceCheck>;
}