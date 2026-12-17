# LADreams — Test technique L.A Dream Travel

Prototype réalisé dans le cadre du test technique Développeur Full-Stack (alternance).

- `/vols` — Exercice 1 : recherche, comparaison et réservation de vols
- `/admin` — Exercice 2 : suivi des réservations et des paiements Stripe

> Installation, captures et schéma d'architecture : à compléter.

## Choix techniques

- **Une seule application Next.js** (App Router, TypeScript) pour les deux exercices : un seul déploiement, une seule base, et une réservation faite sur `/vols` apparaît directement dans `/admin`.
- **PostgreSQL + Prisma** : schéma typé et migrations versionnées. L'offre mentionne MySQL ; Prisma permet de changer de base en modifiant le `provider`.
- **Pattern adaptateur** : chaque fournisseur de vols implémente l'interface `FlightProvider` (`lib/providers/types.ts`). Ajouter un fournisseur n'impacte pas le reste de l'application.
- **Montants en centimes (entiers)** pour éviter les erreurs d'arrondi des nombres à virgule. La marge commerciale est appliquée côté serveur, arrondie au centime le plus proche.
- **Webhook Stripe comme source de vérité** : le statut d'un paiement n'est jamais déduit de la page de retour, que le client peut fermer.
- **Idempotence** : chaque événement Stripe traité est enregistré (`ProcessedEvent`) ; une notification reçue plusieurs fois n'est appliquée qu'une fois.
- **Paiements découplés de Stripe** (`provider` + `externalId`) : le paiement simulé de l'exercice 1 et un futur prestataire utilisent la même table.

## Limitations connues

- À compléter au fil du développement.