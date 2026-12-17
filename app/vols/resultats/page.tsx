import Link from "next/link";
import { connection } from "next/server";
import { getConfig } from "@/lib/config";
import { searchFlights } from "@/lib/domain/search";
import { searchSchema } from "@/lib/domain/search-schema";
import { flightProviders } from "@/lib/providers";
import { OfferCard } from "./offer-card";

function Notice({ tone, title, children }: { tone: "error" | "warning"; title: string; children?: React.ReactNode }) {
  const styles = tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-900";
  return (
    <div role="alert" className={`rounded-xl border p-4 ${styles}`}>
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm">{children}</div>}
    </div>
  );
}

export default async function ResultsPage({ searchParams }: PageProps<"/vols/resultats">) {
  // La validation compare les dates à la date du jour : la page dépend de chaque requête
  await connection();
  const params = await searchParams;
  const parsed = searchSchema.safeParse({
    origin: params.origin,
    destination: params.destination,
    departureDate: params.departureDate,
    returnDate: params.returnDate || undefined,
    passengers: params.passengers,
  });

  if (!parsed.success) {
    return (
      <div className="space-y-4">
        <Notice tone="error" title="Votre recherche est incomplète">
          <ul className="list-disc pl-5">
            {parsed.error.issues.map((issue, i) => <li key={i}>{issue.message}</li>)}
          </ul>
        </Notice>
        <Link href="/vols" className="text-brand underline">Modifier la recherche</Link>
      </div>
    );
  }

  const criteria = parsed.data;
  const { commissionRate, providerTimeoutMs } = getConfig();
  const { offers, providers } = await searchFlights(criteria, {
    providers: flightProviders,
    commissionRate,
    timeoutMs: providerTimeoutMs,
  });
  const allFailed = providers.every((p) => p.status !== "ok");
  const someFailed = !allFailed && providers.some((p) => p.status !== "ok");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {criteria.origin} → {criteria.destination}
          </h1>
          <p className="text-slate-600">
            {criteria.returnDate ? "Aller-retour" : "Aller simple"} · {criteria.passengers} voyageur{criteria.passengers > 1 ? "s" : ""}
          </p>
        </div>
        <Link href="/vols" className="text-brand underline">Modifier la recherche</Link>
      </div>

      {allFailed && (
        <Notice tone="error" title="Nos fournisseurs ne répondent pas pour le moment">
          Veuillez réessayer dans quelques instants.
        </Notice>
      )}
      {someFailed && (
        <Notice tone="warning" title="Résultats partiels">
          Un fournisseur n&apos;a pas répondu à temps : certaines offres peuvent manquer.
        </Notice>
      )}
      {!allFailed && offers.length === 0 && (
        <Notice tone="warning" title="Aucun vol trouvé">Essayez d&apos;autres dates ou d&apos;autres aéroports.</Notice>
      )}

      {offers.length > 0 && (
        <>
          <p className="text-sm text-slate-600">{offers.length} offres, du moins cher au plus cher</p>
          <div className="space-y-4">
            {offers.map((offer) => (
              <OfferCard key={`${offer.provider}-${offer.id}`} offer={offer} passengers={criteria.passengers} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}