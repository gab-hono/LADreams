"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Recharge les données du serveur à intervalle régulier : un paiement confirmé par le webhook
// apparaît sans que l'agent ait à rafraîchir la page.
export function AutoRefresh({ intervalMs = 5_000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => router.refresh(), intervalMs);
    return () => clearInterval(timer);
  }, [router, intervalMs]);

  return <p className="text-xs text-slate-500">Mise à jour automatique toutes les {intervalMs / 1000} secondes</p>;
}
