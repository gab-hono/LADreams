// Tests d'intégration du webhook Stripe, sur une vraie base PostgreSQL de test.
// Ils ne s'exécutent que si TEST_DATABASE_URL est défini (dans .env ou dans la commande) ;
// sans cette variable, seuls les tests de signature (sans base) sont lancés.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const WEBHOOK_SECRET = "whsec_test_integration";

// Variables lues par le code testé ; elles doivent exister AVANT l'import dynamique des modules
process.env.STRIPE_SECRET_KEY ??= "sk_test_integration";
process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

// Construit un événement Stripe minimal : seuls les champs lus par le webhook sont renseignés
function stripeEvent(type: string, object: Record<string, unknown>): Stripe.Event {
  return { id: `evt_test_${randomUUID()}`, type, data: { object } } as unknown as Stripe.Event;
}

function paidSession(reference: string, amountTotal: number) {
  return { id: `cs_test_${randomUUID()}`, payment_status: "paid", amount_total: amountTotal, metadata: { reference } };
}

async function postToWebhook(body: string, signature: string) {
  const { POST } = await import("@/app/api/webhooks/stripe/route");
  return POST(new Request("http://localhost/api/webhooks/stripe", {
    method: "POST",
    headers: { "stripe-signature": signature },
    body,
  }));
}

describe("webhook Stripe : vérification de la signature", () => {
  it("refuse une notification dont la signature est invalide (400)", async () => {
    const response = await postToWebhook(JSON.stringify({ id: "evt_faux" }), "t=1,v1=signature-inventee");
    expect(response.status).toBe(400);
  });

  it("refuse une notification sans signature (400)", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const response = await POST(new Request("http://localhost/api/webhooks/stripe", { method: "POST", body: "{}" }));
    expect(response.status).toBe(400);
  });
});

describe.skipIf(!TEST_DATABASE_URL)("webhook Stripe : scénarios de paiement (base de test)", () => {
  let prisma: typeof import("@/lib/db").prisma;
  let handleStripeEvent: typeof import("./webhook").handleStripeEvent;
  let reference: string;
  const createdReferences: string[] = [];
  const createdEventIds: string[] = [];

  // Traite un événement et garde son identifiant pour le nettoyage final
  async function send(event: Stripe.Event) {
    createdEventIds.push(event.id);
    return handleStripeEvent(event);
  }

  async function reservation() {
    return prisma.reservation.findUniqueOrThrow({ where: { reference }, include: { payments: true, logs: true } });
  }

  beforeAll(async () => {
    ({ prisma } = await import("@/lib/db"));
    ({ handleStripeEvent } = await import("./webhook"));
  });

  // Chaque test part d'une réservation neuve de 450 €, en attente, avec une référence unique
  beforeEach(async () => {
    reference = `TEST-${randomUUID().slice(0, 8)}`;
    createdReferences.push(reference);
    await prisma.reservation.create({ data: { reference, customerName: "Client test", amountCents: 45_000 } });
  });

  afterAll(async () => {
    const reservations = await prisma.reservation.findMany({ where: { reference: { in: createdReferences } } });
    const ids = reservations.map((r) => r.id);
    await prisma.operationLog.deleteMany({ where: { reservationId: { in: ids } } });
    await prisma.operationLog.deleteMany({ where: { type: "RESERVATION_INEXISTANTE", metadata: { path: ["metadata", "reference"], equals: "RES-INCONNUE" } } });
    await prisma.payment.deleteMany({ where: { reservationId: { in: ids } } });
    await prisma.reservation.deleteMany({ where: { id: { in: ids } } });
    await prisma.processedEvent.deleteMany({ where: { id: { in: createdEventIds } } });
    await prisma.$disconnect();
  });

  it("paiement confirmé : la réservation passe à « Payée »", async () => {
    const result = await send(stripeEvent("checkout.session.completed", paidSession(reference, 45_000)));

    const r = await reservation();
    expect(result).toBe("processed");
    expect(r.status).toBe("PAID");
    expect(r.payments).toHaveLength(1);
    expect(r.payments[0]).toMatchObject({ status: "SUCCEEDED", amountReceivedCents: 45_000 });
    expect(r.logs.map((log) => log.type)).toContain("PAIEMENT_CONFIRME");
  });

  it("notification reçue deux fois : la seconde n'a aucun effet", async () => {
    const event = stripeEvent("checkout.session.completed", paidSession(reference, 45_000));
    await send(event);
    const second = await handleStripeEvent(event);

    const r = await reservation();
    expect(second).toBe("duplicate");
    expect(r.payments).toHaveLength(1);
    expect(r.logs.filter((log) => log.type === "PAIEMENT_CONFIRME")).toHaveLength(1);
    expect(r.logs.map((log) => log.type)).toContain("NOTIFICATION_DOUBLON");
  });

  it("montant payé différent du montant attendu : la réservation passe en « Anomalie »", async () => {
    await send(stripeEvent("checkout.session.completed", paidSession(reference, 30_000)));

    const r = await reservation();
    expect(r.status).toBe("ANOMALY");
    expect(r.logs.map((log) => log.type)).toContain("MONTANT_INCOHERENT");
  });

  it("paiement refusé : la réservation passe en « Échec », un nouvel essai reste possible", async () => {
    await send(stripeEvent("payment_intent.payment_failed", {
      id: `pi_test_${randomUUID()}`,
      metadata: { reference },
      last_payment_error: { message: "Carte refusée" },
    }));
    expect((await reservation()).status).toBe("FAILED");

    await send(stripeEvent("checkout.session.completed", paidSession(reference, 45_000)));
    expect((await reservation()).status).toBe("PAID");
  });

  it("client parti sans payer : la session expire, la réservation reste à encaisser", async () => {
    const session = { id: `cs_test_${randomUUID()}`, metadata: { reference } };
    const { id } = await reservation();
    await prisma.payment.create({
      data: { reservationId: id, provider: "stripe", externalId: session.id, amountExpectedCents: 45_000 },
    });

    await send(stripeEvent("checkout.session.expired", session));

    const r = await reservation();
    expect(r.status).toBe("PENDING");
    expect(r.payments[0].status).toBe("EXPIRED");
    expect(r.logs.map((log) => log.type)).toContain("SESSION_EXPIREE");
  });

  it("réservation inexistante : rien n'est modifié, l'événement est tracé", async () => {
    const result = await send(stripeEvent("checkout.session.completed", paidSession("RES-INCONNUE", 45_000)));

    const log = await prisma.operationLog.findFirst({
      where: { type: "RESERVATION_INEXISTANTE" },
      orderBy: { createdAt: "desc" },
    });
    expect(result).toBe("processed");
    expect(log?.reservationId).toBeNull();
    expect((await reservation()).status).toBe("PENDING");
  });

  it("signature valide : la route répond 200 et met la réservation à jour", async () => {
    const event = stripeEvent("checkout.session.completed", paidSession(reference, 45_000));
    createdEventIds.push(event.id);
    const body = JSON.stringify(event);
    const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: WEBHOOK_SECRET });

    const response = await postToWebhook(body, signature);

    expect(response.status).toBe(200);
    expect((await reservation()).status).toBe("PAID");
  });
});
