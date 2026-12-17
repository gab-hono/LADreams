import { BookingFlowLoader } from "./booking-flow-loader";

export default async function ReservationPage({ searchParams }: PageProps<"/vols/reservation">) {
  const { offre } = await searchParams;
  // La clé recrée le parcours lorsque le client choisit une autre offre
  return <BookingFlowLoader key={String(offre ?? "aucune")} />;
}