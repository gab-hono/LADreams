"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getConfig } from "@/lib/config";
import { prisma } from "@/lib/db";
import { verifyPrice, type PriceVerification } from "@/lib/domain/booking";
import { getProvider } from "@/lib/providers";

const offerSchema = z.object({
  offerId: z.string().min(1),
  provider: z.string().min(1),
  acceptedPriceCents: z.number().int().positive(),
});

async function checkOffer(input: z.infer<typeof offerSchema>): Promise<PriceVerification> {
  const provider = getProvider(input.provider);
  if (!provider) return { status: "unavailable" };
  const check = await provider.checkPrice(input.offerId);
  return verifyPrice(input.acceptedPriceCents, check, getConfig().commissionRate);
}

// Étape 3 : vérification du tarif et de la disponibilité
export async function verifyOfferAction(input: unknown): Promise<PriceVerification> {
  const parsed = offerSchema.safeParse(input);
  if (!parsed.success) return { status: "unavailable" };
  return checkOffer(parsed.data);
}

const bookingSchema = offerSchema.extend({
  travelers: z
    .array(z.object({
      firstName: z.string().trim().min(1, "Le prénom de chaque voyageur est requis."),
      lastName: z.string().trim().min(1, "Le nom de chaque voyageur est requis."),
    }))
    .min(1)
    .max(9),
  email: z.email("Adresse e-mail invalide."),
  summary: z.string().max(300),
});

export type BookingResult =
  | { status: "confirmed"; reference: string }
  | { status: "invalid"; message: string }
  | { status: "unavailable" }
  | { status: "changed"; previousPriceCents: number; finalPriceCents: number };

// Étape 4 : paiement simulé. Le tarif est revérifié côté serveur juste avant l'enregistrement :
// aucun montant différent de celui accepté par le client ne peut être facturé.
export async function confirmBookingAction(input: unknown): Promise<BookingResult> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", message: parsed.error.issues[0].message };
  const data = parsed.data;

  const verification = await checkOffer(data);
  if (verification.status !== "unchanged") return verification;

  const amountCents = verification.finalPriceCents;
  const reference = `LAD-${randomUUID().slice(0, 8).toUpperCase()}`;

  await prisma.$transaction(async (tx) => {
    const reservation = await tx.reservation.create({
      data: {
        reference,
        customerName: `${data.travelers[0].firstName} ${data.travelers[0].lastName}`,
        amountCents,
        status: "PAID",
        source: "WEB",
        flightDetails: {
          summary: data.summary,
          offerId: data.offerId,
          provider: data.provider,
          email: data.email,
          travelers: data.travelers,
        },
      },
    });
    await tx.payment.create({
      data: {
        reservationId: reservation.id,
        provider: "simulation",
        externalId: randomUUID(),
        amountExpectedCents: amountCents,
        amountReceivedCents: amountCents,
        status: "SUCCEEDED",
      },
    });
    await tx.operationLog.create({
      data: {
        reservationId: reservation.id,
        type: "RESERVATION_WEB_PAYEE",
        message: `Réservation ${reference} créée depuis le site et payée (paiement simulé).`,
        metadata: { amountCents },
      },
    });
  });

  return { status: "confirmed", reference };
}