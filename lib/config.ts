import { z } from "zod";

const envSchema = z.object({
  COMMISSION_RATE: z.coerce.number().min(0).max(100),
  PROVIDER_TIMEOUT_MS: z.coerce.number().int().positive(),
  APP_URL: z.url().default("http://localhost:3000"),
});

// Lecture et validation des variables d'environnement (côté serveur uniquement)
export function getConfig() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Configuration invalide : ${result.error.message}`);
  }
  return {
    commissionRate: result.data.COMMISSION_RATE,
    providerTimeoutMs: result.data.PROVIDER_TIMEOUT_MS,
    appUrl: result.data.APP_URL,
  };
}
