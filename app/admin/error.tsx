"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
      <p className="font-medium">Une erreur est survenue (base de données ou Stripe indisponible).</p>
      <p className="text-sm">Aucun statut de réservation n’a été modifié. Vous pouvez réessayer.</p>
      <button onClick={reset} className="rounded-lg bg-red-700 px-4 py-2 text-sm text-white">Réessayer</button>
    </div>
  );
}
