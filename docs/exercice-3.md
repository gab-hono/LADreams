# Exercice 3 — Accès et réservations B2B (proposition d'architecture)

> **Non implémenté.** Le sujet accepte une proposition d'architecture documentée. Ce document décrit comment j'étendrais l'application existante (Next.js, Prisma, PostgreSQL) et comment je prouverais l'isolation des données et le respect des permissions.

## 1. Profils

| Profil | Rôle |
|---|---|
| **Administrateur d'entreprise** | Gère les comptes de son entreprise, attribue les rôles et voit toutes les demandes de l'entreprise. |
| **Manager** | Approuve ou refuse les demandes des collaborateurs qui lui sont rattachés. |
| **Collaborateur** | Crée des demandes de réservation et suit leur statut. |

Chaque utilisateur appartient à **une seule entreprise**. Les agents de L.A Dream Travel (`/admin`) restent un espace séparé.

## 2. Modèle de données

```mermaid
erDiagram
  Company ||--o{ User : "emploie"
  User |o--o{ User : "manager de"
  Company ||--o{ BookingRequest : "possède"
  User ||--o{ BookingRequest : "demande"
  BookingRequest ||--o{ RequestStatusHistory : "historique"
  BookingRequest |o--o| Reservation : "devient (si approuvée)"

  Company {
    string id PK
    string name
  }
  User {
    string id PK
    string companyId FK
    string managerId FK "facultatif"
    string email UK
    enum role "ADMIN, MANAGER, EMPLOYEE"
  }
  BookingRequest {
    string id PK
    string companyId FK "dupliqué pour filtrer chaque requête"
    string requesterId FK
    string decidedById FK "facultatif"
    enum status "PENDING, APPROVED, REJECTED, CANCELLED"
    json flightDetails
    int amountCents
    string decisionComment
    datetime createdAt
  }
  RequestStatusHistory {
    string id PK
    string requestId FK
    enum fromStatus
    enum toStatus
    string actorId FK
    string comment
    datetime createdAt
  }
```

- `companyId` est présent sur **chaque** table métier, même quand on pourrait le retrouver par jointure : chaque requête peut ainsi être filtrée directement par entreprise.
- Le « manager autorisé » est défini par `User.managerId` : un manager ne décide que pour ses collaborateurs directs.
- `RequestStatusHistory` fonctionne comme `OperationLog` dans l'exercice 2 : on y ajoute des lignes, on ne les modifie jamais.
- Une demande approuvée crée une `Reservation` (nouvelle origine `CORPORATE`), visible par les agents dans `/admin`.

## 3. Authentification

- Bibliothèque éprouvée (par exemple **BetterAuth**) : e-mail et mot de passe haché, sessions en base, cookie `httpOnly` et `secure`. Pas de système maison.
- Pas d'inscription libre : l'administrateur d'entreprise **invite** ses collaborateurs. L'invitation fixe l'entreprise et le rôle.
- La session fournit `userId`, `companyId` et `role`. **Le `companyId` n'est jamais lu depuis le navigateur** (URL, formulaire) : seule la session fait foi.
- En production : SSO de l'entreprise (OIDC/SAML) pour les grands comptes.

## 4. Rôles et permissions

| Action | Collaborateur | Manager | Administrateur |
|---|:---:|:---:|:---:|
| Créer une demande | ✅ | ✅ | ✅ |
| Voir ses propres demandes | ✅ | ✅ | ✅ |
| Voir les demandes de ses collaborateurs directs | — | ✅ | ✅ |
| Voir toutes les demandes de l'entreprise | — | — | ✅ |
| Approuver / refuser une demande de ses collaborateurs directs | — | ✅ | ✅ |
| Approuver / refuser **sa propre** demande | — | — | — |
| Gérer les utilisateurs et les rôles | — | — | ✅ |
| Accéder aux données d'une autre entreprise | — | — | — |

Mise en œuvre :

- Une **fonction pure** `can(user, action, resource)` dans `lib/domain/permissions.ts`, sans base ni réseau, comme les autres règles métier, et donc testable unitairement.
- Vérification **côté serveur** dans chaque Server Action et chaque route. L'interface masque les boutons non autorisés, mais c'est le serveur qui décide.
- Séparation des tâches : personne n'approuve sa propre demande, quel que soit son rôle.

## 5. Isolation des données entre entreprises

Trois niveaux, du plus simple au plus robuste :

1. **Filtrage systématique** : toutes les lectures passent par des fonctions qui reçoivent la session et ajoutent `where: { companyId: session.companyId }`. Une recherche par identifiant utilise `findFirst({ where: { id, companyId } })` : une demande d'une autre entreprise renvoie **404** (et non 403), pour ne même pas révéler qu'elle existe.
2. **Filet de sécurité dans Prisma** : une extension du client (`$extends`) ajoute automatiquement le filtre `companyId` sur les modèles concernés. Un oubli dans le code ne peut plus faire fuiter de données.
3. **En production, défense en profondeur** : *Row-Level Security* de PostgreSQL, avec une politique par table et `companyId` fixé au début de chaque transaction. La base refuse elle-même les lignes d'une autre entreprise.

## 6. Circuit d'approbation

```mermaid
stateDiagram-v2
  [*] --> PENDING : demande créée
  PENDING --> APPROVED : manager autorisé
  PENDING --> REJECTED : manager autorisé (motif obligatoire)
  PENDING --> CANCELLED : le demandeur annule
  APPROVED --> [*] : réservation créée
  REJECTED --> [*]
  CANCELLED --> [*]
```

- Chaque changement de statut se fait dans **une transaction** : mise à jour de la demande, ligne d'historique (qui, quand, ancien et nouveau statut, commentaire) et, si elle est approuvée, création de la réservation.
- **Pas de double décision** : la mise à jour est conditionnelle (`updateMany` avec `where: { id, companyId, status: "PENDING" }`). Si deux managers cliquent en même temps, un seul réussit et l'autre reçoit « demande déjà traitée ». Le principe est le même que pour l'idempotence du webhook Stripe.

## 7. Démontrer l'isolation et les permissions (tests)

- **Tests unitaires** de `can()` : un tableau de cas (rôle × action × relation au demandeur) qui reprend la matrice de la section 4.
- **Tests d'intégration** sur une base de test, avec deux entreprises A et B :
  - un utilisateur de A demande une demande de B par son identifiant → 404 ;
  - un administrateur de A liste les demandes → uniquement celles de A ;
  - un manager approuve la demande d'un collaborateur qui ne lui est pas rattaché → refusé ;
  - un utilisateur approuve sa propre demande → refusé ;
  - un collaborateur appelle directement l'action d'approbation (sans passer par l'interface) → refusé ;
  - deux approbations simultanées → une seule réussit, une seule ligne d'historique.

## 8. Découpage et estimation

| Étape | Estimation |
|---|---|
| Authentification, invitations, sessions | 1 h 30 |
| Modèle, migration, données de démonstration (2 entreprises) | 1 h |
| `can()` et isolation (filtrage + extension Prisma) avec leurs tests | 1 h 30 |
| Circuit d'approbation, historique, création de la réservation | 1 h 30 |
| Interfaces (demandes, file d'approbation, gestion des utilisateurs) | 2 h |
| **Total** | **≈ 7 h 30** |

## 9. Questions à clarifier avec le métier

- Politique de voyage : plafond de prix, classe autorisée, approbation à deux niveaux au-delà d'un montant.
- Absence d'un manager : délégation ou remontée automatique à l'administrateur.
- Paiement : carte du collaborateur ou facturation mensuelle de l'entreprise (lien avec la question de facturation).
