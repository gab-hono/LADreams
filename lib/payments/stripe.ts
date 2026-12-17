import Stripe from "stripe";

let client: Stripe | null = null;

// Client Stripe créé à la première utilisation ; la clé secrète n'est lue que côté serveur
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY n'est pas configurée.");
  client ??= new Stripe(key);
  return client;
}
