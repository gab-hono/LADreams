"use client";

import { useRouter } from "next/navigation";
import type { PricedOffer } from "@/lib/domain/search";
import { SELECTION_KEY } from "@/app/vols/reservation/storage-keys";

export function ChooseButton({ offer, passengers }: { offer: PricedOffer; passengers: number }) {
  const router = useRouter();

  function choose() {
    const searchUrl = window.location.pathname + window.location.search;
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ offer, passengers, searchUrl }));
    router.push(`/vols/reservation?offre=${encodeURIComponent(offer.id)}`);  }

  return (
    <button type="button" onClick={choose} className="rounded-lg bg-brand px-5 py-2.5 font-medium text-white hover:bg-brand-dark">
      Choisir
    </button>
  );
}