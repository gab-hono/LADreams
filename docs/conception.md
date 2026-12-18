# Conception

Ce document présente la conception réalisée **avant l'écriture du code** : le modèle de données, le parcours de réservation et le cycle de vie d'une réservation. Le schéma d'architecture générale se trouve dans le [README](../README.md#architecture).

Vu le délai de 72 h, aucune maquette n'a été dessinée : l'interface a été construite directement en code, à partir de ce découpage. Sur un projet réel, je commencerais par des entretiens avec les agents et des maquettes validées avant le développement.

## 1. Modèle de données

Source : [`prisma/schema.prisma`](../prisma/schema.prisma). Montants en centimes (entiers).

```mermaid
erDiagram
  Reservation ||--o{ Payment : "tentatives de paiement"
  Reservation |o--o{ OperationLog : "historique"

  Reservation {
    string id PK
    string reference UK "RES-001, LAD-..."
    string customerName
    int amountCents "montant attendu"
    enum status "PENDING, PAID, FAILED, ANOMALY"
    enum source "AOS ou WEB"
    json flightDetails "vol réservé sur /vols"
    datetime createdAt
    datetime updatedAt
  }

  Payment {
    string id PK
    string reservationId FK
    string provider "stripe ou simulation"
    string externalId "id chez le prestataire"
    int amountExpectedCents "montant demandé à ce moment"
    int amountReceivedCents "montant reçu"
    enum status "PENDING, SUCCEEDED, FAILED, EXPIRED"
    datetime createdAt
    datetime updatedAt
  }

  OperationLog {
    string id PK
    string reservationId FK "facultatif"
    string type
    string message
    json metadata
    datetime createdAt
  }

  ProcessedEvent {
    string id PK "id de l'événement Stripe"
    string type
    datetime processedAt
  }
```

Choix principaux :

- **Une seule table `Reservation`** pour les deux exercices (champ `source`) : une réservation faite sur `/vols` apparaît directement dans `/admin`.
- **`Payment` séparé de `Reservation`** : une réservation peut avoir plusieurs tentatives ; le montant encaissé est la somme des paiements `SUCCEEDED`.
- **`(provider, externalId)` unique** : le modèle ne dépend pas de Stripe et un même paiement ne peut pas être enregistré deux fois.
- **`ProcessedEvent`** : sa clé primaire est l'identifiant de l'événement Stripe ; une notification déjà traitée est refusée par la base (idempotence).
- **`OperationLog.reservationId` facultatif** : une notification pour une réservation inexistante est tout de même tracée. Le journal n'est jamais modifié, seulement complété.

## 2. Parcours de réservation (exercice 1)

Cinq étapes, sans compte client. Les prix sont toujours calculés et revérifiés côté serveur.

```mermaid
flowchart TD
  R["Résultats triés par prix<br/>(marge incluse)"] --> E1
  E1["1. Offre<br/>récapitulatif du vol choisi"] --> E2
  E2["2. Voyageurs<br/>saisie conservée dans le navigateur"] --> E3
  E3{"3. Vérification<br/>tarif et disponibilité<br/>auprès du fournisseur"}
  E3 -- "Tarif inchangé" --> E4
  E3 -- "Tarif modifié<br/>(ex. 430 € → 495 €)" --> C{"Le client décide"}
  C -- "Accepte le nouveau tarif" --> E4
  C -- "Choisit un autre vol<br/>(informations conservées)" --> R
  E3 -- "Offre indisponible" --> R
  E4["4. Paiement simulé<br/>nouvelle vérification serveur<br/>du prix accepté"] -- "Prix identique" --> E5
  E4 -- "Prix différent" --> E3
  E5["5. Confirmation<br/>réservation enregistrée,<br/>visible dans /admin"]
```

## 3. Cycle de vie d'une réservation (exercice 2)

Seul le webhook signé de Stripe modifie ces statuts ; la page de retour de Stripe n'en modifie aucun.

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> PAID : paiement confirmé, montant identique
  PENDING --> ANOMALY : montant reçu différent
  PENDING --> FAILED : paiement refusé
  FAILED --> PAID : nouvelle tentative réussie
  FAILED --> ANOMALY : nouvelle tentative, montant différent
  PAID --> ANOMALY : second paiement reçu
  PENDING --> PENDING : session expirée (client parti)
  note right of ANOMALY : vérification manuelle par un agent
```

Une notification déjà reçue ou concernant une réservation inconnue ne change aucun statut ; elle est seulement inscrite à l'historique.
