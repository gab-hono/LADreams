import { SearchForm } from "./search-form";

export default function SearchPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Où souhaitez-vous partir ?</h1>
        <p className="mt-1 text-slate-600">Comparez les offres de plusieurs fournisseurs et réservez sans créer de compte.</p>
      </div>
      <SearchForm />
    </div>
  );
}