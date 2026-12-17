"use server";

import { redirect } from "next/navigation";
import { getConfig } from "@/lib/config";
import { prisma } from "@/lib/db";
import { getStripe } from "@/lib/payments/stripe";

const SESSION_DURATION_SECONDS = 30 * 60; // durée minimale autorisée par Stripe

function backWithError(message: string): never {
  redirect(`/admin?erreur=${encodeURIComponent(message)}`);
}

// Crée (ou réutilise) une session Stripe Checkout pour une réservation, puis redirige vers la page de paiement.
// Le statut de la réservation n'est PAS modifié ici : seul le webhook Stripe fait foi.
export async function startCheckoutAction(reservationId: string) {
  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
    include: {
      payments: { where: { provider: "stripe", status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!reservation) backWithError("Réservation introuvable.");
  if (reservation.status === "PAID") backWithError(`La réservation ${reservation.reference} est déjà payée.`);
  if (reservation.status === "ANOMALY") {
    backWithError(`La réservation ${reservation.reference} est en anomalie : une vérification manuelle est nécessaire.`);
  }

  const stripe = getStripe();

  // Prévention des doublons : une session encore ouverte est réutilisée au lieu d'en créer une nouvelle
  const pendingPayment = reservation.payments[0];
  if (pendingPayment) {
    const existing = await stripe.checkout.sessions.retrieve(pendingPayment.externalId);
    if (existing.status === "open" && existing.url) redirect(existing.url);
  }

  const { appUrl } = getConfig();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    client_reference_id: reservation.id,
    metadata: { reservationId: reservation.id, reference: reservation.reference },
    // Les mêmes métadonnées sur le paiement lui-même : un refus de carte (payment_intent.payment_failed)
    // doit pouvoir être rattaché à la réservation
    payment_intent_data: { metadata: { reservationId: reservation.id, reference: reservation.reference } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: reservation.amountCents,
          product_data: { name: `Réservation ${reservation.reference}` },
        },
      },
    ],
    expires_at: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
    success_url: `${appUrl}/admin/paiement/succes?reference=${reservation.reference}`,
    cancel_url: `${appUrl}/admin`,
  });

  await prisma.$transaction([
    prisma.payment.create({
      data: {
        reservationId: reservation.id,
        provider: "stripe",
        externalId: session.id,
        amountExpectedCents: reservation.amountCents,
      },
    }),
    prisma.operationLog.create({
      data: {
        reservationId: reservation.id,
        type: "PAIEMENT_INITIE",
        message: `Session de paiement Stripe créée pour ${reservation.reference}.`,
        metadata: { sessionId: session.id, amountCents: reservation.amountCents },
      },
    }),
  ]);

  if (!session.url) backWithError("Stripe n'a pas renvoyé de lien de paiement.");
  redirect(session.url);
}
