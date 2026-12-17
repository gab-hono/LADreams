import Link from "next/link";

// Page de retour après Stripe Checkout. Elle n'enregistre rien : le client peut fermer son navigateur
// avant d'y arriver. Le statut est mis à jour uniquement par le webhook Stripe.
export default async function PaymentReturnPage({ searchParams }: PageProps<"/admin/paiement/succes">) {
  const { reference } = await searchParams;

  return (
    <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h1 className="text-xl font-semibold text-slate-900">Paiement transmis à Stripe</h1>
      <p className="text-slate-600">
        Le statut de la réservation {typeof reference === "string" ? <strong>{reference}</strong> : null} sera mis à
        jour automatiquement dès réception de la confirmation de Stripe.
      </p>
      <Link href="/admin" className="inline-block rounded-lg bg-brand px-4 py-2 text-white hover:bg-brand-dark">
        Retour au tableau de bord
      </Link>
    </div>
  );
}
