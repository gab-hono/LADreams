export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <p className="text-slate-600">Chargement des réservations…</p>
      <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
    </div>
  );
}
