import type Stripe from "stripe";
import { prisma } from "@/lib/db";
import { resolveCompletedPayment } from "@/lib/domain/payment-outcome";
import { formatPrice } from "@/lib/domain/price";
import type { Prisma } from "@/lib/generated/prisma/client";

type Tx = Prisma.TransactionClient;
export type WebhookResult = "processed" | "duplicate" | "ignored";

// La réservation est retrouvée par son identifiant, ou à défaut par sa référence (ex. "RES-003")
async function lookupReservation(client: Tx, metadata?: Stripe.Metadata | null) {
  if (metadata?.reservationId) return client.reservation.findUnique({ where: { id: metadata.reservationId } });
  if (metadata?.reference) return client.reservation.findUnique({ where: { reference: metadata.reference } });
  return null;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function addLog(tx: Tx, reservationId: string | null, type: string, message: string, metadata?: Prisma.InputJsonValue) {
  await tx.operationLog.create({ data: { reservationId, type, message, metadata } });
}

// Retrouve la réservation visée ; si elle n'existe pas, l'événement est tracé sans rien modifier
async function findReservation(tx: Tx, object: { id: string; metadata?: Stripe.Metadata | null }, eventType: string) {
  const reservation = await lookupReservation(tx, object.metadata);
  if (!reservation) {
    await addLog(tx, null, "RESERVATION_INEXISTANTE",
      `Notification ${eventType} reçue pour une réservation inconnue. Aucune réservation n'a été modifiée.`,
      { stripeObjectId: object.id, metadata: object.metadata ?? null });
  }
  return reservation;
}

// Paiement confirmé : comparaison stricte du montant reçu avec le montant attendu
async function handleSessionPaid(tx: Tx, session: Stripe.Checkout.Session, eventType: string) {
  const reservation = await findReservation(tx, session, eventType);
  if (!reservation) return;

  const receivedCents = session.amount_total ?? 0;
  const paymentKey = { provider_externalId: { provider: "stripe", externalId: session.id } };
  const payment = await tx.payment.findUnique({ where: paymentKey });
  const expectedCents = payment?.amountExpectedCents ?? reservation.amountCents;

  await tx.payment.upsert({
    where: paymentKey,
    update: { status: "SUCCEEDED", amountReceivedCents: receivedCents },
    create: {
      reservationId: reservation.id,
      provider: "stripe",
      externalId: session.id,
      amountExpectedCents: expectedCents,
      amountReceivedCents: receivedCents,
      status: "SUCCEEDED",
    },
  });

  const outcome = resolveCompletedPayment({ reservationStatus: reservation.status, expectedCents, receivedCents });
  const metadata = { sessionId: session.id, expectedCents, receivedCents };

  if (outcome.kind === "confirmed") {
    await tx.reservation.update({ where: { id: reservation.id }, data: { status: "PAID" } });
    await addLog(tx, reservation.id, "PAIEMENT_CONFIRME", `Paiement de ${formatPrice(receivedCents)} confirmé par Stripe.`, metadata);
  } else if (outcome.kind === "amount_mismatch") {
    await tx.reservation.update({ where: { id: reservation.id }, data: { status: "ANOMALY" } });
    await addLog(tx, reservation.id, "MONTANT_INCOHERENT",
      `Montant reçu (${formatPrice(receivedCents)}) différent du montant attendu (${formatPrice(expectedCents)}). Vérification manuelle requise.`,
      metadata);
  } else {
    await tx.reservation.update({ where: { id: reservation.id }, data: { status: "ANOMALY" } });
    await addLog(tx, reservation.id, "PAIEMENT_EN_DOUBLE",
      `Nouveau paiement de ${formatPrice(receivedCents)} reçu alors que la réservation était déjà payée. Remboursement à étudier.`,
      metadata);
  }
}

// Paiement différé refusé (ex. prélèvement bancaire)
async function handleSessionFailed(tx: Tx, session: Stripe.Checkout.Session, eventType: string) {
  const reservation = await findReservation(tx, session, eventType);
  if (!reservation) return;
  await tx.payment.updateMany({ where: { provider: "stripe", externalId: session.id }, data: { status: "FAILED" } });
  if (reservation.status !== "PAID") {
    await tx.reservation.update({ where: { id: reservation.id }, data: { status: "FAILED" } });
  }
  await addLog(tx, reservation.id, "PAIEMENT_ECHOUE", "Le paiement différé a été refusé. Le client peut réessayer.", { sessionId: session.id });
}

// Session expirée : le client est parti (navigateur fermé) sans payer
async function handleSessionExpired(tx: Tx, session: Stripe.Checkout.Session, eventType: string) {
  const reservation = await findReservation(tx, session, eventType);
  if (!reservation) return;
  await tx.payment.updateMany({
    where: { provider: "stripe", externalId: session.id, status: "PENDING" },
    data: { status: "EXPIRED" },
  });
  await addLog(tx, reservation.id, "SESSION_EXPIREE",
    "Session de paiement expirée sans paiement (client parti avant de payer). La réservation reste à encaisser.",
    { sessionId: session.id });
}

// Carte refusée : la session Stripe reste ouverte, le client peut réessayer avec un autre moyen de paiement
async function handlePaymentFailed(tx: Tx, intent: Stripe.PaymentIntent, eventType: string) {
  const reservation = await findReservation(tx, intent, eventType);
  if (!reservation) return;
  if (reservation.status !== "PAID") {
    await tx.reservation.update({ where: { id: reservation.id }, data: { status: "FAILED" } });
  }
  await addLog(tx, reservation.id, "PAIEMENT_ECHOUE",
    `Paiement refusé : ${intent.last_payment_error?.message ?? "motif non communiqué"}. Le client peut réessayer.`,
    { paymentIntentId: intent.id });
}

async function logDuplicate(event: Stripe.Event) {
  const { metadata } = event.data.object as { metadata?: Stripe.Metadata | null };
  const reservation = await lookupReservation(prisma, metadata);
  await prisma.operationLog.create({
    data: {
      reservationId: reservation?.id ?? null,
      type: "NOTIFICATION_DOUBLON",
      message: `Notification ${event.type} reçue une nouvelle fois : ignorée.`,
      metadata: { eventId: event.id },
    },
  });
}

// Traite un événement Stripe dans une transaction unique.
// Idempotence : l'identifiant de l'événement est enregistré en premier ; une seconde réception échoue
// sur la clé primaire et n'a aucun effet. En cas d'erreur, tout est annulé et Stripe renverra l'événement.
export async function handleStripeEvent(event: Stripe.Event): Promise<WebhookResult> {
  try {
    return await prisma.$transaction(async (tx): Promise<WebhookResult> => {
      await tx.processedEvent.create({ data: { id: event.id, type: event.type } });

      switch (event.type) {
        case "checkout.session.completed":
          // Moyen de paiement différé : la confirmation arrivera via async_payment_succeeded
          if (event.data.object.payment_status !== "paid") return "ignored";
          await handleSessionPaid(tx, event.data.object, event.type);
          return "processed";
        case "checkout.session.async_payment_succeeded":
          await handleSessionPaid(tx, event.data.object, event.type);
          return "processed";
        case "checkout.session.async_payment_failed":
          await handleSessionFailed(tx, event.data.object, event.type);
          return "processed";
        case "checkout.session.expired":
          await handleSessionExpired(tx, event.data.object, event.type);
          return "processed";
        case "payment_intent.payment_failed":
          await handlePaymentFailed(tx, event.data.object, event.type);
          return "processed";
        default:
          return "ignored";
      }
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    await logDuplicate(event);
    return "duplicate";
  }
}
