export function formaterPrix(centimes: number): string {
  if (!Number.isInteger(centimes)) {
    throw new Error("Le montant doit être un entier exprimé en centimes.");
  }
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(centimes / 100);
}