import { z } from "zod";

const airportCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Code aéroport invalide : 3 lettres, par exemple CDG.");

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide.");

const today = () => new Date().toISOString().slice(0, 10);

export const searchSchema = z
  .object({
    origin: airportCode,
    destination: airportCode,
    departureDate: isoDate,
    returnDate: isoDate.optional(),
    passengers: z.coerce.number().int().min(1, "Au moins 1 voyageur.").max(9, "9 voyageurs maximum."),
  })
  .refine((d) => d.origin !== d.destination, {
    message: "Le départ et la destination doivent être différents.",
    path: ["destination"],
  })
  .refine((d) => d.departureDate >= today(), {
    message: "La date de départ ne peut pas être dans le passé.",
    path: ["departureDate"],
  })
  .refine((d) => !d.returnDate || d.returnDate >= d.departureDate, {
    message: "La date de retour doit être postérieure à la date de départ.",
    path: ["returnDate"],
  });