// Applique la marge commerciale à un prix fournisseur.
// Arrondi au centime le plus proche : biais nul en moyenne, écart maximal d'un demi-centime.
export function applyCommission(providerPriceCents: number, ratePercent: number): number {
  if (!Number.isInteger(providerPriceCents) || providerPriceCents < 0) {
    throw new Error("Le prix fournisseur doit être un entier positif en centimes.");
  }
  if (!Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 100) {
    throw new Error("Le taux de marge doit être compris entre 0 et 100 %.");
  }
  return Math.round((providerPriceCents * (100 + ratePercent)) / 100);
}