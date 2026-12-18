# LADreams — Test technique L.A Dream Travel

Prototype réalisé pour le test technique **Développeur Full-Stack (alternance)** de L.A Dream Travel.

| Espace | Exercice | Contenu |
|---|---|---|
| `/vols` | 1 — Moteur de recherche et de réservation | Recherche multi-fournisseurs (Duffel en mode test + fournisseur simulé), comparaison, marge configurable, parcours de réservation invité en 5 étapes, gestion d'un changement de tarif |
| `/admin` | 2 — Automatisation et interconnexion | Réservations synchronisées avec Stripe (mode test) par webhook : statuts automatiques, idempotence, scénarios d'erreur, tableau de bord et historique |

## Démonstration en ligne

**https://la-dreams.vercel.app** (base de démonstration dédiée, Stripe en mode test : aucun débit réel)

- Espace client : rechercher un vol depuis l'accueil, par exemple CDG → MAD. L'offre **Iberia** (source « Simulation ») reproduit le changement de tarif 430 € → 495 €.
- Espace agent : https://la-dreams.vercel.app/admin, identifiant `agent`, mot de passe communiqué par e-mail. « Payer avec Stripe » sur une réservation, puis carte `4242 4242 4242 4242` (date future, CVC quelconque) : le statut passe à « Payée » en quelques secondes, via le webhook.

## Aperçu

| Accueil | Recherche | Résultats |
|---|---|---|
| ![Accueil](docs/captures/accueil.png) | ![Recherche](docs/captures/recherche.png) | ![Résultats](docs/captures/resultats.png) |

| Changement de tarif | Tableau de bord agent | Fiche réservation |
|---|---|---|
| ![Changement de tarif](docs/captures/changement-tarif.png) | ![Tableau de bord](docs/captures/admin.png) | ![Fiche réservation](docs/captures/fiche-reservation.png) |

| Mobile |
|---|
| ![Mobile](docs/captures/mobile.png) |

## Stack

Next.js 16 (App Router, Server Components, Server Actions) · TypeScript · Tailwind CSS 4 · PostgreSQL (Neon) · Prisma 7 · Zod · Stripe · Duffel · Vitest

## Installation

### Prérequis

- Node.js 22 ou plus récent (développé avec Node 24)
- Une base PostgreSQL : gratuite sur [neon.tech](https://neon.tech), ou locale
- Un compte [Stripe](https://dashboard.stripe.com/register) en mode test et la [Stripe CLI](https://docs.stripe.com/stripe-cli)
- Facultatif : un token [Duffel](https://duffel.com) en mode test. Sans token, seul le fournisseur simulé est interrogé.

### Lancement

```bash
git clone https://github.com/gab-hono/LADreams.git
cd LADreams
npm install                    # génère aussi le client Prisma (postinstall)
cp .env.example .env           # puis renseigner les valeurs (voir ci-dessous)
npx prisma migrate deploy      # crée les tables
npm run db:seed                # charge RES-001, RES-002, RES-003
npm run dev                    # http://localhost:3000
```

Dans un second terminal, pour recevoir les notifications Stripe en local :

```bash
stripe login
stripe listen \
  --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,payment_intent.payment_failed \
  --forward-to localhost:3000/api/webhooks/stripe
```

`stripe listen` affiche un secret `whsec_…` à copier dans `STRIPE_WEBHOOK_SECRET`.

### Variables d'environnement

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Connexion PostgreSQL |
| `DUFFEL_API_TOKEN` | Token Duffel en mode test (facultatif) |
| `STRIPE_SECRET_KEY` | Clé secrète Stripe `sk_test_…` |
| `STRIPE_WEBHOOK_SECRET` | Secret de signature fourni par `stripe listen` |
| `COMMISSION_RATE` | Marge commerciale en % (10 par défaut : reproduit exactement le cas 430 € → 495 € du sujet) |
| `PROVIDER_TIMEOUT_MS` | Délai maximal accordé à chaque fournisseur de vols |
| `APP_URL` | URL de l'application (pages de retour Stripe) |
| `ADMIN_PASSWORD` | Mot de passe de `/admin` (identifiant : `agent`) |

### Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm test` | Tests unitaires (Vitest) |
| `npm run typecheck` | Vérification TypeScript (avec génération des types de routes) |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Nouvelle migration + régénération du client Prisma |
| `npm run db:seed` | (Ré)initialise les réservations de démonstration ; utile avant chaque démo |

## Architecture

```mermaid
flowchart LR
  C["Client /vols"] --> RS
  A["Agent /admin (HTTP Basic)"] --> RS
  subgraph App["Application Next.js"]
    RS["Pages serveur et Server Actions"]
    SF["searchFlights : appels en parallèle, délai, marge, tri"]
    WH["Webhook /api/webhooks/stripe"]
    RS --> SF
  end
  SF --> DU["Adaptateur Duffel"] --> DAPI[("API Duffel (test)")]
  SF --> MO["Adaptateur simulé"]
  RS -- "Checkout" --> ST[("Stripe (test)")]
  ST -- "notification signée" --> WH
  RS --> DB[("PostgreSQL")]
  WH --> DB
```

Modèle de données, parcours de réservation et cycle de vie des statuts : voir [docs/conception.md](docs/conception.md).

```
app/
  vols/                 Exercice 1 : recherche, résultats, parcours de réservation
  admin/                Exercice 2 : tableau de bord, fiche réservation, actions Stripe
  api/webhooks/stripe/  Réception des notifications Stripe
lib/
  providers/            Adaptateurs de vols (interface FlightProvider, Duffel, simulé)
  domain/               Règles métier pures et testées (marge, prix, recherche, paiements, indicateurs)
  payments/             Client Stripe et traitement des webhooks
prisma/                 Schéma, migrations, données initiales
proxy.ts                Protection de /admin
```

## Exercice 1 — Vols

- **Deux fournisseurs interrogés en parallèle** (`Promise.allSettled`) avec un délai maximal par fournisseur (`AbortSignal.timeout`). Un fournisseur lent ou en erreur n'empêche pas d'afficher les autres ; l'interface signale alors des « résultats partiels ».
- **Marge appliquée côté serveur**, arrondie au centime le plus proche ; tri par prix final croissant.
- **Parcours en 5 étapes**, sans compte : Offre → Voyageurs → Vérification → Paiement (simulé) → Confirmation. La réservation confirmée apparaît dans `/admin`.
- **Changement de tarif (430 € → 495 €)** : choisir l'offre **Iberia** de la source « Simulation ». À l'étape 3, le nouveau tarif est détecté et affiché ; le client accepte ou choisit un autre vol, et ses informations sont conservées. Le prix est revérifié côté serveur juste avant l'enregistrement : **aucun montant différent de celui accepté ne peut être facturé**.

## Exercice 2 — Stripe

Le statut d'une réservation n'est jamais déduit de la page de retour de Stripe (le client peut fermer son navigateur) : **seul le webhook signé fait foi**. Chaque notification est traitée dans une transaction unique dont la première écriture est l'identifiant de l'événement (`ProcessedEvent`).

| Scénario | Comportement | Reproduire |
|---|---|---|
| Paiement confirmé | Paiement réussi, réservation `Payée` | « Payer avec Stripe », carte `4242 4242 4242 4242` |
| Paiement échoué | Réservation `Échec du paiement`, nouvel essai possible | Carte `4000 0000 0000 0002` |
| Notification reçue plusieurs fois | Aucun effet, ligne « Notification en double » au journal | `stripe events resend evt_…` |
| Montant payé ≠ montant attendu | Réservation `Anomalie`, montants au journal | `stripe trigger checkout.session.completed --add "checkout_session:metadata.reference=RES-003"` |
| Réservation inexistante | Rien n'est modifié, ligne « Réservation inconnue » | Même commande avec `reference=RES-999` |
| Navigateur fermé avant confirmation | Payé : statut mis à jour par le webhook. Non payé : session expirée, réservation toujours à encaisser | Fermer l'onglet, puis `stripe checkout sessions expire cs_…` |

Le tableau de bord affiche le montant total, encaissé (somme des paiements réussis) et restant, les réservations avec un indicateur de statut, et l'historique des opérations ; il se met à jour automatiquement toutes les 5 secondes.

**Question complémentaire** (intégrer un logiciel comptable, un fournisseur de billets ou un CRM) : voir [docs/integrations.md](docs/integrations.md).

## Choix techniques

- **Une seule application Next.js** pour les deux exercices : un déploiement, une base, et les réservations du site visibles directement par les agents.
- **PostgreSQL + Prisma** plutôt que MySQL (mentionné dans l'offre) : stack maîtrisée, schéma typé, migrations versionnées. Prisma permet de changer de base en modifiant le `provider`.
- **Pattern adaptateur** : ajouter un fournisseur de vols = une implémentation de `FlightProvider` + une ligne dans `lib/providers/index.ts`.
- **Montants en centimes entiers** partout ; conversions sans nombre à virgule (`"65.82"` → `6582`).
- **Paiements découplés de Stripe dans le modèle** (`provider` + `externalId`) : le paiement simulé de l'exercice 1 utilise la même table.
- **Règles métier isolées dans `lib/domain/`**, sans dépendance à la base ni au réseau, donc testables unitairement.
- **Identifiants du code en anglais**, interface et documentation en français.

## Sécurité

- Secrets uniquement dans `.env` (ignoré par Git) ; `.env.example` ne contient que des valeurs fictives.
- Webhook : vérification de la signature Stripe sur le corps brut ; refus (400) sinon.
- Prix toujours recalculés et revérifiés côté serveur ; le navigateur n'envoie que des identifiants.
- Entrées externes (formulaires, Server Actions, réponses Duffel, variables d'environnement) validées avec Zod ; événements Stripe authentifiés par leur signature.
- `/admin` protégé par authentification HTTP Basic (comparaison en temps constant).

## Tests

```bash
npm test
```

- **Tests unitaires** (sans base ni réseau) : formatage et calcul de la marge, fournisseur simulé (dont la hausse de tarif et l'annulation), agrégation multi-fournisseurs (tri, délai dépassé, erreur), conversion des données Duffel, détection du changement de tarif, règles de rapprochement des paiements Stripe, indicateurs du tableau de bord.
- **Tests d'intégration du webhook Stripe** (`lib/payments/webhook.integration.test.ts`) : signature invalide ou absente (400), puis, sur une vraie base PostgreSQL, paiement confirmé, notification reçue deux fois, montant différent, paiement refusé puis nouvel essai, session expirée, réservation inexistante, et requête correctement signée de bout en bout. Les scénarios sur base ne s'exécutent que si `TEST_DATABASE_URL` pointe vers une base **dédiée** aux tests (migrée avec `DATABASE_URL="$TEST_DATABASE_URL" npx prisma migrate deploy`) ; sinon ils sont ignorés.

## Limitations connues

- **Réservation Duffel non transmise** : la recherche et la vérification du tarif utilisent Duffel, mais la commande n'est pas créée chez Duffel (paiement simulé, comme demandé).
- **Fournisseur simulé** : mêmes trois offres pour toutes les routes ; l'heure d'arrivée ignore le décalage horaire.
- **Dates passées** refusées à l'envoi du formulaire (validation serveur), pas dès la saisie.
- **Aucun e-mail** de confirmation envoyé.
- **Authentification `/admin` minimale** : un seul compte, HTTP Basic. En production : comptes nominatifs, sessions, rôles (voir exercice 3).
- **Actualisation par interrogation** toutes les 5 secondes ; amélioration possible : Server-Sent Events.
- **Tests** : pas de tests de bout en bout du navigateur (ex. Playwright) ; les parcours ont été vérifiés manuellement.
- **Exercice 3 (bonus)** non implémenté : proposition d'architecture dans [docs/exercice-3.md](docs/exercice-3.md) (rôles et permissions, isolation des données entre entreprises, circuit d'approbation, stratégie de tests).

## Utilisation de l'IA

L'IA a été utilisée comme assistant de développement, comme l'autorise le sujet. Les choix d'architecture ont été discutés et validés, le code relu et testé ; chaque décision est expliquée dans ce README.
