import Link from "next/link";
import { formatDate, formatDuration, formatTime } from "@/lib/domain/format";
import { formatPrice } from "@/lib/domain/price";
import type { PricedOffer } from "@/lib/domain/search";

const PROVIDER_LABELS = { duffel: "Duffel", mock: "Simulation" } as const;

export function OfferCard({ offer, passengers }: { offer: PricedOffer; passengers: number }) {
  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 md:flex-row md:items-center md:justify-between">
      <div className="space-y-4">
        {offer.itineraries.map((itinerary, index) => (
          <div key={index} className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {index === 0 ? "Aller" : "Retour"} · {formatDate(itinerary.departure.dateTime)} · {itinerary.airlines.join(", ")}
            </p>
            <div className="flex items-center gap-6">
              <div>
                <p className="text-lg font-semibold">{formatTime(itinerary.departure.dateTime)}</p>
                <p className="text-xs text-slate-500">{itinerary.departure.airport}</p>
              </div>
              <div className="text-center text-xs text-slate-500">
                <p>{formatDuration(itinerary.durationMinutes)}</p>
                <p>{itinerary.stops === 0 ? "Direct" : `${itinerary.stops} escale${itinerary.stops > 1 ? "s" : ""}`}</p>
              </div>
              <div>
                <p className="text-lg font-semibold">{formatTime(itinerary.arrival.dateTime)}</p>
                <p className="text-xs text-slate-500">{itinerary.arrival.airport}</p>
              </div>
            </div>
          </div>
        ))}
        <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
          Source : {PROVIDER_LABELS[offer.provider]}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 md:flex-col md:items-end">
        <div className="md:text-right">
          <p className="text-2xl font-bold text-brand">{formatPrice(offer.finalPriceCents)}</p>
          <p className="text-xs text-slate-500">Prix total pour {passengers} voyageur{passengers > 1 ? "s" : ""}</p>
        </div>
        <Link
          href={`/vols/reservation?offre=${encodeURIComponent(offer.id)}&fournisseur=${offer.provider}`}
          className="rounded-lg bg-brand px-5 py-2.5 font-medium text-white hover:bg-brand-dark"
        >
          Choisir
        </Link>
      </div>
    </article>
  );
}