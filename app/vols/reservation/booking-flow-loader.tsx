"use client";

import dynamic from "next/dynamic";

// Le parcours lit la sélection dans sessionStorage, qui n'existe que dans le navigateur : pas de rendu serveur
export const BookingFlowLoader = dynamic(() => import("./booking-flow").then((m) => m.BookingFlow), {
  ssr: false,
  loading: () => <p className="text-slate-600">Chargement de votre réservation…</p>,
});