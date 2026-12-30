# Roadmap

## Phase 0 — Foundation
- pnpm monorepo, Biome, tsconfig base, CI (lint/typecheck/test/build)
- `packages/shared` with money utils + tests
- Expo app skeleton with Expo Router tabs
- Maestro set up with one smoke flow (app launches, home tab visible)
- Local database spike: `expo-sqlite` + Drizzle, `bigint` precision, migrations, Android backup and restore (ADR 003)

## Phase 1 — MVP (Android, local only)
All data on the phone; no accounts, no server (ADR 003).
- Local database schema and migrations
- First-run setup: wallets, starting balances, categories
- Wallets CRUD + derived balance
- Categories (seeded defaults + custom)
- Transactions CRUD (expense, income), transfers, daily/weekly/monthly list + filters
- Top spending categories per period
- Export and import all data as one file
- **Depends on:** decision #3 (currency scope)

## Phase 2 — Insight
Budgets per category · monthly reports/charts · recurring transactions · reminders · reading payment notifications (Android) · CSV export

## Phase 3 — Advanced
Accounts + sync through `apps/api` (Postgres, auth, hosting; needs its own ADR) · multi-currency + FX · shared wallets

Don't start a phase's dependent item before its dependency is resolved; say what it waits on.
