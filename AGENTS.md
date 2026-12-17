<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Contexte du projet

Prototype réalisé pour le test technique L.A Dream Travel :
`/vols` (exercice 1, recherche et réservation de vols) et `/admin` (exercice 2, suivi des paiements Stripe).

## Stack

Next.js 16 (App Router), TypeScript strict, Tailwind CSS 4, Prisma + PostgreSQL, Zod, Vitest.

## Règles métier

- Montants toujours en centimes (entiers), jamais en nombres à virgule.
- Le prix final (marge comprise) est calculé côté serveur uniquement.
- Les fournisseurs de vols implémentent l'interface `FlightProvider` (`lib/providers/`).
- Le webhook Stripe est la source de vérité des paiements ; idempotence via `ProcessedEvent`.
- Toute entrée externe est validée avec Zod côté serveur.

## Conventions

- Interface, documentation et commits en français.
- Commits au format Conventional Commits : `feat:`, `fix:`, `docs:`, `test:`, `chore:`.
- Aucun secret dans le dépôt : `.env` ignoré, `.env.example` tenu à jour.

## Travailler avec l'IA

- Proposer une seule modification à la fois, petite et expliquée.
- Justifier chaque choix technique et chaque nouvelle dépendance.
- Ne pas refactoriser ni ajouter de fonctionnalité non demandée.
- Signaler tout code complexe ou difficile à expliquer en entretien.