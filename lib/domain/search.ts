import { applyCommission } from "./pricing";
import type { FlightOffer, FlightProvider, ProviderName, SearchCriteria } from "@/lib/providers/types";

export type PricedOffer = FlightOffer & { finalPriceCents: number };

export type ProviderStatus = {
  name: ProviderName;
  status: "ok" | "timeout" | "error";
};

export type SearchResult = {
  offers: PricedOffer[]; // triées par prix final croissant
  providers: ProviderStatus[];
};

type SearchOptions = {
  providers: FlightProvider[];
  commissionRate: number;
  timeoutMs: number;
};

export async function searchFlights(criteria: SearchCriteria, options: SearchOptions): Promise<SearchResult> {
  const results = await Promise.allSettled(
    options.providers.map((provider) => provider.search(criteria, AbortSignal.timeout(options.timeoutMs))),
  );

  const offers: PricedOffer[] = [];
  const providers: ProviderStatus[] = [];

  results.forEach((result, index) => {
    const name = options.providers[index].name;

    if (result.status === "fulfilled") {
      providers.push({ name, status: "ok" });
      for (const offer of result.value) {
        offers.push({ ...offer, finalPriceCents: applyCommission(offer.providerPriceCents, options.commissionRate) });
      }
      return;
    }

    const isTimeout = result.reason instanceof Error && result.reason.name === "TimeoutError";
    providers.push({ name, status: isTimeout ? "timeout" : "error" });
    console.error(`Fournisseur ${name} : ${isTimeout ? "délai dépassé" : "erreur"}`, result.reason);
  });

  offers.sort((a, b) => a.finalPriceCents - b.finalPriceCents);
  return { offers, providers };
}