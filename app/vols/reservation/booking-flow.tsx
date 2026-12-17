"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { PriceVerification } from "@/lib/domain/booking";
import { formatDate, formatTime } from "@/lib/domain/format";
import { formatPrice } from "@/lib/domain/price";
import type { PricedOffer } from "@/lib/domain/search";
import { confirmBookingAction, verifyOfferAction } from "./actions";
import { SELECTION_KEY, TRAVELERS_KEY } from "./storage-keys";

type Selection = { offer: PricedOffer; passengers: number; searchUrl: string };
type Traveler = { firstName: string; lastName: string };
type Step = 2 | 3 | 4 | 5;

const STEPS = ["Offre", "Voyageurs", "Vérification", "Paiement", "Confirmation"];
const inputClass =
  "rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";
const primaryButton =
  "inline-block rounded-lg bg-brand px-5 py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-60";
const secondaryButton =
  "inline-block rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60";

function readJson<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function Stepper({ current }: { current: Step }) {
  return (
    <ol className="flex flex-wrap gap-2 text-sm">
      {STEPS.map((label, index) => {
        const number = index + 1;
        const style =
          number === current ? "bg-brand text-white" : number < current ? "bg-brand/10 text-brand" : "bg-slate-100 text-slate-500";
        return (
          <li key={label} aria-current={number === current ? "step" : undefined} className={`rounded-full px-3 py-1 ${style}`}>
            <span className="font-semibold">{number}</span> {label}
          </li>
        );
      })}
    </ol>
  );
}

export function BookingFlow() {
  const [selection] = useState(() => readJson<Selection>(SELECTION_KEY));
  const [travelers, setTravelers] = useState<Traveler[]>(() => {
    const count = selection?.passengers ?? 0;
    const saved = readJson<{ travelers: Traveler[] }>(TRAVELERS_KEY);
    if (saved?.travelers.length === count) return saved.travelers;
    return Array.from({ length: count }, () => ({ firstName: "", lastName: "" }));
  });
  const [email, setEmail] = useState(() => readJson<{ email: string }>(TRAVELERS_KEY)?.email ?? "");
  const [step, setStep] = useState<Step>(2);
  const [acceptedPrice, setAcceptedPrice] = useState(selection?.offer.finalPriceCents ?? 0);
  const [verification, setVerification] = useState<PriceVerification | null>(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (!selection) {
    return (
      <div className="space-y-3 rounded-2xl bg-white p-6 ring-1 ring-slate-200">
        <p className="font-medium">Aucune offre sélectionnée.</p>
        <Link href="/vols" className="text-brand underline">Lancer une recherche</Link>
      </div>
    );
  }

  const { offer } = selection;
  const first = offer.itineraries[0];
  const summary = `${first.departure.airport} → ${first.arrival.airport} · ${first.airlines.join(", ")} · ${formatDate(first.departure.dateTime)}${offer.itineraries.length > 1 ? " (aller-retour)" : ""}`;

  function updateTraveler(index: number, field: keyof Traveler, value: string) {
    setTravelers((current) => current.map((t, i) => (i === index ? { ...t, [field]: value } : t)));
  }

  function verify(priceCents: number) {
    setVerification(null);
    setError("");
    startTransition(async () => {
      try {
        setVerification(await verifyOfferAction({ offerId: offer.id, provider: offer.provider, acceptedPriceCents: priceCents }));
      } catch {
        setError("La vérification du tarif a échoué. Veuillez réessayer.");
      }
    });
  }

  function submitTravelers(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sessionStorage.setItem(TRAVELERS_KEY, JSON.stringify({ travelers, email }));
    setStep(3);
    verify(acceptedPrice);
  }

  function acceptNewPrice(newPriceCents: number) {
    setAcceptedPrice(newPriceCents);
    verify(newPriceCents);
  }

  function pay() {
    setError("");
    startTransition(async () => {
      try {
        const result = await confirmBookingAction({
          offerId: offer.id,
          provider: offer.provider,
          acceptedPriceCents: acceptedPrice,
          travelers,
          email,
          summary,
        });
        if (result.status === "confirmed") {
          sessionStorage.removeItem(SELECTION_KEY);
          sessionStorage.removeItem(TRAVELERS_KEY);
          setReference(result.reference);
          setStep(5);
        } else if (result.status === "invalid") {
          setError(result.message);
        } else {
          setVerification(result);
          setStep(3);
        }
      } catch {
        setError("Le paiement n’a pas pu aboutir. Aucun montant n’a été débité. Veuillez réessayer.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <Stepper current={step} />
      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          {step === 2 && (
            <form onSubmit={submitTravelers} className="space-y-5">
              <h2 className="text-xl font-semibold">Informations des voyageurs</h2>
              {travelers.map((traveler, index) => (
                <fieldset key={index} className="grid gap-3 md:grid-cols-2">
                  <legend className="mb-2 text-sm font-medium text-slate-700">Voyageur {index + 1}</legend>
                  <label className="grid gap-1 text-sm">
                    Prénom
                    <input required value={traveler.firstName} autoComplete="given-name" className={inputClass}
                      onChange={(e) => updateTraveler(index, "firstName", e.target.value)} />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Nom (tel qu’indiqué sur le passeport)
                    <input required value={traveler.lastName} autoComplete="family-name" className={inputClass}
                      onChange={(e) => updateTraveler(index, "lastName", e.target.value)} />
                  </label>
                </fieldset>
              ))}
              <label className="grid gap-1 text-sm">
                E-mail de contact
                <input type="email" required value={email} autoComplete="email" className={inputClass}
                  onChange={(e) => setEmail(e.target.value)} />
              </label>
              <p className="text-xs text-slate-500">Réservation en tant qu’invité : aucun compte n’est nécessaire.</p>
              <button type="submit" className={primaryButton}>Continuer</button>
            </form>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Vérification du tarif et de la disponibilité</h2>
              {pending && <p aria-live="polite" className="text-slate-600">Nous vérifions le tarif auprès de la compagnie…</p>}

              {verification?.status === "unchanged" && (
                <>
                  <p className="rounded-lg bg-emerald-50 p-3 text-emerald-800">
                    Tarif et disponibilité confirmés : {formatPrice(verification.finalPriceCents)}.
                  </p>
                  <button onClick={() => setStep(4)} className={primaryButton}>Continuer vers le paiement</button>
                </>
              )}

              {verification?.status === "changed" && (
                <div role="alert" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                  <p className="font-medium">Le tarif de cette offre a changé</p>
                  <p>
                    <span className="line-through">{formatPrice(verification.previousPriceCents)}</span>
                    {" → "}
                    <strong>{formatPrice(verification.finalPriceCents)}</strong>
                  </p>
                  <p className="text-sm">
                    La compagnie a modifié son tarif depuis votre recherche. Aucun montant ne sera prélevé sans votre accord,
                    et vos informations sont conservées.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button onClick={() => acceptNewPrice(verification.finalPriceCents)} className={primaryButton}>
                      Accepter le nouveau tarif
                    </button>
                    <Link href={selection.searchUrl} className={secondaryButton}>Choisir un autre vol</Link>
                  </div>
                </div>
              )}

              {verification?.status === "unavailable" && (
                <div role="alert" className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
                  <p className="font-medium">Cette offre n’est plus disponible.</p>
                  <p className="text-sm">Vos informations sont conservées : vous pouvez choisir un autre vol.</p>
                  <Link href={selection.searchUrl} className={secondaryButton}>Voir les autres offres</Link>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Paiement</h2>
              <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                Paiement simulé : aucune donnée bancaire n’est demandée dans ce prototype.
              </p>
              <p>Montant à régler : <strong>{formatPrice(acceptedPrice)}</strong></p>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => setStep(2)} disabled={pending} className={secondaryButton}>Modifier les voyageurs</button>
                <button onClick={pay} disabled={pending} className={primaryButton}>
                  {pending ? "Paiement en cours…" : `Payer ${formatPrice(acceptedPrice)}`}
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <h2 className="text-xl font-semibold text-emerald-700">Réservation confirmée</h2>
              <p>Votre numéro de réservation : <strong className="font-mono">{reference}</strong></p>
              <p className="text-sm text-slate-600">
                Un récapitulatif serait envoyé à {email} (envoi d’e-mail non implémenté dans ce prototype).
              </p>
              <Link href="/vols" className={primaryButton}>Nouvelle recherche</Link>
            </div>
          )}

          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        </section>

        <aside className="h-fit space-y-2 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-slate-200">
          <p className="font-medium text-slate-900">Votre vol</p>
          {offer.itineraries.map((itinerary, index) => (
            <p key={index} className="text-slate-600">
              {index === 0 ? "Aller" : "Retour"} : {itinerary.departure.airport} {formatTime(itinerary.departure.dateTime)} →{" "}
              {itinerary.arrival.airport} {formatTime(itinerary.arrival.dateTime)}, {formatDate(itinerary.departure.dateTime)}
            </p>
          ))}
          <p className="text-slate-600">{selection.passengers} voyageur{selection.passengers > 1 ? "s" : ""}</p>
          <p className="border-t border-slate-200 pt-2 text-lg font-bold text-brand">{formatPrice(acceptedPrice)}</p>
        </aside>
      </div>
    </div>
  );
}