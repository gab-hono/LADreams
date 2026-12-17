import Link from "next/link";

export default function VolsLayout({ children }: LayoutProps<"/vols">) {
  return (
    <div className="flex-1 bg-slate-50">
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/vols" className="text-lg font-semibold">L.A Dream Travel</Link>
          <span className="text-sm opacity-80">Réservation de vols</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}