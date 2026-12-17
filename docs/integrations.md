# Intégrer d'autres systèmes externes

> Réponse à la question complémentaire de l'exercice 2 : comment adapter l'architecture pour intégrer un logiciel comptable, un fournisseur de billets d'avion ou un CRM ?

## 1. Ce que le prototype fait déjà

Le prototype repose sur trois principes qui rendent l'ajout de systèmes externes prévisible :

| Principe | Dans le code |
|---|---|
| **Adaptateurs** : chaque système externe est derrière une interface ; le reste de l'application ne connaît que l'interface. | `FlightProvider` (`lib/providers/types.ts`), implémenté par Duffel et par le fournisseur simulé. |
| **Identifiants externes** : une donnée interne garde la trace de son équivalent chez le prestataire. | `Payment.provider` + `Payment.externalId` (unique) : un paiement n'est pas lié à Stripe dans le modèle. |
| **Notifications entrantes fiables** : signature vérifiée, traitement idempotent, journal. | Webhook Stripe : signature, table `ProcessedEvent`, transaction unique, `OperationLog`. |

## 2. Architecture cible

```mermaid
flowchart LR
  subgraph Coeur["Cœur métier (réservations, paiements)"]
    D[Changement de statut]
    O[(Table Outbox)]
    D -->|même transaction| O
  end
  O --> W[Worker de synchronisation]
  W --> C1[Adaptateur comptable]
  W --> C2[Adaptateur CRM]
  W --> C3[Adaptateur billetterie]
  C1 --> L1[(Logiciel comptable)]
  C2 --> L2[(CRM)]
  C3 --> L3[(Fournisseur de billets / GDS)]
  L1 & L2 & L3 -->|webhooks signés| E[Point d'entrée générique]
  E --> P[(ProcessedEvent par prestataire)]
  E --> D
```

**1. Un événement métier par changement important.** Quand une réservation passe à `PAID`, on écrit dans la même transaction un événement `ReservationPayee` dans une table *outbox*. Si l'écriture métier échoue, l'événement n'existe pas ; si elle réussit, l'événement ne peut pas être perdu (pattern *transactional outbox*).

**2. Un worker diffuse les événements aux connecteurs.** Il lit l'outbox, appelle chaque adaptateur concerné, et réessaie avec un délai croissant en cas d'échec. Une panne du CRM ne bloque donc jamais un paiement.

**3. Un adaptateur par système, derrière une interface par domaine.**

| Système | Interface | Exemples de méthodes |
|---|---|---|
| Logiciel comptable | `AccountingConnector` | `createInvoice(reservation, payment)`, `recordPayment(payment)` |
| Fournisseur de billets | `FlightProvider` étendue | `search()`, `checkPrice()` (existants), `book()`, `cancel()`, `getTicketStatus()` |
| CRM | `CrmConnector` | `upsertCustomer(customer)`, `logBooking(reservation)` |

Changer de logiciel comptable revient à écrire un nouvel adaptateur ; le cœur métier ne change pas.

**4. Une table de correspondance des identifiants** (`ExternalLink` : entité interne, système, identifiant externe), généralisation de `Payment.externalId`, pour retrouver par exemple le client CRM ou la facture comptable d'une réservation.

**5. Un point d'entrée générique pour les webhooks** : vérification de signature propre à chaque prestataire, puis idempotence avec `ProcessedEvent` étendue au couple (prestataire, identifiant d'événement), et traitement dans une transaction, comme pour Stripe.

## 3. Points d'attention

- **Idempotence dans les deux sens** : envoyer une clé d'idempotence aux API qui la supportent (Stripe, nombreux logiciels comptables) pour qu'un nouvel essai ne crée pas de doublon.
- **Comptabilité** : une facture émise ne se modifie pas ; une correction passe par un avoir. La numérotation séquentielle et l'intégrité relèvent du système de facturation, pas du connecteur.
- **Traçabilité** : chaque synchronisation (succès, échec, nouvel essai) est écrite dans le journal des opérations, consultable par un agent.
- **Configuration et secrets** : identifiants de chaque connecteur dans des variables d'environnement ; activation connecteur par connecteur (comme Duffel, activé seulement si son token est présent).

## 4. Prochaine étape concrète dans ce dépôt

Extraire une interface `PaymentProvider` (`createCheckout()`, `verifyWebhook()`, `toPaymentEvent()`) : aujourd'hui, `lib/payments/` est spécifique à Stripe, alors que le modèle de données ne l'est déjà plus.
