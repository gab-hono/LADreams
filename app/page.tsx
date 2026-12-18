import Link from "next/link";
import { SearchForm } from "./vols/search-form";

// Arguments affichés sous le formulaire : chacun correspond à une fonctionnalité réelle du prototype.
const FEATURES = [
  {
    title: "Plusieurs fournisseurs comparés",
    text: "Les offres de nos partenaires sont interrogées en parallèle, puis classées du moins cher au plus cher.",
    icon: "M4 6h16M4 12h10M4 18h6",
  },
  {
    title: "Prix vérifié avant paiement",
    text: "Le tarif est confirmé auprès du fournisseur juste avant le paiement. S'il change, vous êtes prévenu et vous décidez.",
    icon: "M9 12l2 2 4-4M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z",
  },
  {
    title: "Sans création de compte",
    text: "Réservez en invité, en cinq étapes, du choix du vol jusqu'à la confirmation.",
    icon: "M5 12h14M13 6l6 6-6 6",
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col bg-slate-50">
      <section className="relative overflow-hidden bg-linear-to-br from-brand via-brand to-accent pb-40 text-white">
        <FlightPath />

        <header className="relative mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
          <span className="font-display text-lg font-semibold">L.A Dream Travel</span>
          {/* Pas de préchargement : /admin répond 401 et le navigateur afficherait la fenêtre de connexion dès l'accueil. */}
          <Link href="/admin" prefetch={false} className="text-sm text-white/80 underline-offset-4 hover:text-white hover:underline">
            Espace agent
          </Link>
        </header>

        <div className="relative mx-auto max-w-5xl px-4 pt-10 md:pt-16">
          <p className="text-xs font-medium uppercase tracking-[0.35em] text-accent-light">Voyagez en toute confiance</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-tight md:text-5xl">
            Votre prochain vol, au meilleur prix
          </h1>
          <p className="mt-4 max-w-xl text-lg text-white/85">
            Nous comparons les offres de plusieurs fournisseurs et vérifions le tarif avant tout paiement.
          </p>
        </div>
      </section>

      <div className="relative mx-auto -mt-28 w-full max-w-5xl px-4">
        <div className="rounded-2xl shadow-xl shadow-brand/10">
          <SearchForm />
        </div>
      </div>

      <section className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-14 md:grid-cols-3">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="flex gap-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
                <path d={feature.icon} />
              </svg>
            </span>
            <div>
              <h2 className="font-semibold text-brand">{feature.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{feature.text}</p>
            </div>
          </div>
        ))}
      </section>

      <footer className="mt-auto border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        Prototype réalisé pour le test technique L.A Dream Travel · Paiements en mode test, aucun débit réel.
      </footer>
    </div>
  );
}

// Trajectoire d'avion décorative en arrière-plan du bandeau (ignorée par les lecteurs d'écran).
function FlightPath() {
  return (
    <svg viewBox="0 0 1200 400" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
      <path d="M-20 340 C 300 120, 700 420, 1220 60" fill="none" stroke="white" strokeOpacity={0.18} strokeWidth={2} strokeDasharray="8 10" />
      <circle cx="1100" cy="105" r="5" fill="white" fillOpacity={0.35} />
    </svg>
  );
}
