"use client";

import { useState } from "react";

const AIRPORTS = [
  ["CDG", "Paris Charles-de-Gaulle"], ["ORY", "Paris Orly"], ["MAD", "Madrid"], ["BCN", "Barcelone"],
  ["LIS", "Lisbonne"], ["FCO", "Rome Fiumicino"], ["LHR", "Londres Heathrow"], ["JFK", "New York JFK"],
  ["DXB", "Dubaï"], ["CMN", "Casablanca"], ["DSS", "Dakar"], ["ABJ", "Abidjan"],
];

const inputClass =
  "rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";

export function SearchForm() {
  const [roundTrip, setRoundTrip] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action="/vols/resultats" method="get" className="grid gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 md:grid-cols-2">
      <fieldset className="flex gap-6 md:col-span-2">
        <legend className="sr-only">Type de voyage</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="tripType" checked={!roundTrip} onChange={() => setRoundTrip(false)} />
          Aller simple
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="tripType" checked={roundTrip} onChange={() => setRoundTrip(true)} />
          Aller-retour
        </label>
      </fieldset>

      <label className="grid gap-1 text-sm font-medium text-slate-700">
        Départ
        <input name="origin" list="airports" required maxLength={3} placeholder="CDG" className={`${inputClass} uppercase`} />
      </label>
      <label className="grid gap-1 text-sm font-medium text-slate-700">
        Destination
        <input name="destination" list="airports" required maxLength={3} placeholder="MAD" className={`${inputClass} uppercase`} />
      </label>

      <label className="grid gap-1 text-sm font-medium text-slate-700">
        Date de départ
        <input type="date" name="departureDate" required min={today} className={inputClass} />
      </label>
      {roundTrip && (
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Date de retour
          <input type="date" name="returnDate" required min={today} className={inputClass} />
        </label>
      )}

      <label className="grid gap-1 text-sm font-medium text-slate-700">
        Voyageurs
        <input type="number" name="passengers" min={1} max={9} defaultValue={1} required className={inputClass} />
      </label>

      <button type="submit" className="self-end rounded-lg bg-brand px-5 py-2.5 font-medium text-white hover:bg-brand-dark md:col-span-2 md:justify-self-end">
        Rechercher des vols
      </button>

      <datalist id="airports">
        {AIRPORTS.map(([code, name]) => (
          <option key={code} value={code}>{name}</option>
        ))}
      </datalist>
    </form>
  );
}