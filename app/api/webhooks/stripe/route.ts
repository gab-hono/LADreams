import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/payments/stripe";
import { handleStripeEvent } from "@/lib/payments/webhook";

// Point d'entrée des notifications Stripe. La signature prouve que la requête vient bien de Stripe :
// sans elle, n'importe qui pourrait marquer une réservation comme payée.
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) {
    return NextResponse.json({ error: "Signature manquante." }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    // Le corps brut est nécessaire : la signature est calculée sur le texte exact envoyé par Stripe
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Signature invalide." }, { status: 400 });
  }

  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ received: true, result });
  } catch (error) {
    console.error("Erreur de traitement du webhook Stripe", error);
    // Code 500 : rien n'a été enregistré (transaction annulée) et Stripe renverra la notification
    return NextResponse.json({ error: "Erreur de traitement." }, { status: 500 });
  }
}
