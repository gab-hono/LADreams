import { duffelProvider } from "./duffel";
import { mockProvider } from "./mock";
import type { FlightProvider } from "./types";

// Fournisseurs interrogés lors d'une recherche. Ajouter un fournisseur = l'ajouter à cette liste.
// Duffel n'est activé que si un token est configuré : le projet reste utilisable sans compte Duffel.
export const flightProviders: FlightProvider[] = [
  ...(process.env.DUFFEL_API_TOKEN ? [duffelProvider] : []),
  mockProvider,
];

export function getProvider(name: string): FlightProvider | undefined {
  return flightProviders.find((provider) => provider.name === name);
}