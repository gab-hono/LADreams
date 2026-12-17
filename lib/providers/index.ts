import { mockProvider } from "./mock";
import type { FlightProvider } from "./types";

// Fournisseurs interrogés lors d'une recherche. Ajouter un fournisseur = l'ajouter à cette liste.
export const flightProviders: FlightProvider[] = [mockProvider];

export function getProvider(name: string): FlightProvider | undefined {
  return flightProviders.find((provider) => provider.name === name);
}