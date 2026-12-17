import "dotenv/config";
import { prisma } from "../lib/db";

// Données initiales du sujet (exercice 2). Le script est rejouable : il remet ces réservations
// dans leur état initial, sans toucher aux réservations créées depuis le site.
const INITIAL_RESERVATIONS = [
  { reference: "RES-001", customerName: "Client A", amountCents: 45_000 },
  { reference: "RES-002", customerName: "Client B", amountCents: 78_000 },
  { reference: "RES-003", customerName: "Client C", amountCents: 32_000 },
];

async function main() {
  for (const data of INITIAL_RESERVATIONS) {
    const reservation = await prisma.reservation.upsert({
      where: { reference: data.reference },
      update: { ...data, status: "PENDING", source: "AOS" },
      create: { ...data, status: "PENDING", source: "AOS" },
    });
    await prisma.payment.deleteMany({ where: { reservationId: reservation.id } });
    await prisma.operationLog.deleteMany({ where: { reservationId: reservation.id } });
    await prisma.operationLog.create({
      data: {
        reservationId: reservation.id,
        type: "RESERVATION_IMPORTEE",
        message: `Réservation ${data.reference} importée depuis l'AOS (données de démonstration).`,
      },
    });
  }
  console.log(`${INITIAL_RESERVATIONS.length} réservations initialisées.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
