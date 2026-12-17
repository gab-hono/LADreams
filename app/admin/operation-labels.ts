// Libellés lisibles des types d'opérations enregistrés dans le journal
const LABELS: Record<string, { label: string; tone: string }> = {
  RESERVATION_IMPORTEE: { label: "Réservation importée", tone: "text-slate-600" },
  RESERVATION_WEB_PAYEE: { label: "Réservation en ligne payée", tone: "text-emerald-700" },
  PAIEMENT_INITIE: { label: "Paiement initié", tone: "text-slate-600" },
  PAIEMENT_CONFIRME: { label: "Paiement confirmé", tone: "text-emerald-700" },
  PAIEMENT_ECHOUE: { label: "Paiement refusé", tone: "text-red-700" },
  SESSION_EXPIREE: { label: "Session expirée", tone: "text-amber-700" },
  MONTANT_INCOHERENT: { label: "Montant incohérent", tone: "text-purple-700" },
  PAIEMENT_EN_DOUBLE: { label: "Paiement en double", tone: "text-purple-700" },
  NOTIFICATION_DOUBLON: { label: "Notification en double", tone: "text-slate-500" },
  RESERVATION_INEXISTANTE: { label: "Réservation inconnue", tone: "text-red-700" },
};

export function operationLabel(type: string) {
  return LABELS[type] ?? { label: type, tone: "text-slate-600" };
}
