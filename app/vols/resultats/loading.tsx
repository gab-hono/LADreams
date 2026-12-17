export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <p className="text-slate-600">Recherche des meilleures offres auprès de nos fournisseurs…</p>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
      ))}
    </div>
  );
}