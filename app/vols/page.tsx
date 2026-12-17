import Link from "next/link";

export default function PageVols() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 p-8">
      <h1 className="text-3xl font-semibold">Rechercher un vol</h1>
      <p className="text-gray-600">Prototype réalisé dans le cadre du test technique.</p>
      <nav className="flex flex-col gap-3 sm:flex-row">
        <Link href="/vols" className="rounded-lg bg-teal-700 px-4 py-3 text-white">
          Rechercher un vol
        </Link>
        <Link href="/admin" className="rounded-lg border px-4 py-3">
          Espace agent
        </Link>
      </nav>
    </main>
  );
}