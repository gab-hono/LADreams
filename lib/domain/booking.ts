import { applyCommission } from "./pricing";
import type { PriceCheck } from "@/lib/providers/types";

export type PriceVerification =
  | { status: "unavailable" }
  | { status: "unchanged"; finalPriceCents: number }
  | { status: "changed"; previousPriceCents: number; finalPriceCents: number };

// Compare le prix accepté par le client au prix actuel du fournisseur, marge comprise
export function verifyPrice(acceptedPriceCents: number, check: PriceCheck, commissionRate: number): PriceVerification {
  if (!check.available) return { status: "unavailable" };
  const finalPriceCents = applyCommission(check.providerPriceCents, commissionRate);
  if (finalPriceCents === acceptedPriceCents) return { status: "unchanged", finalPriceCents };
  return { status: "changed", previousPriceCents: acceptedPriceCents, finalPriceCents };
}