# Roadmap

## Phase 0 — Foundation
- pnpm monorepo, Biome, tsconfig base, CI (lint/typecheck/test/build)
- Docker Compose Postgres, API skeleton with `/health`, env validation
- `packages/shared` with money utils + tests
- Expo app skeleton with Expo Router tabs
- Maestro set up with one smoke flow (app launches, home tab visible)
- **Depends on:** open decisions #1 (framework), #5 (platform)

## Phase 1 — MVP
- Auth (sign up/in/out) — **depends on** decision #2
- Wallets CRUD + derived balance
- Categories (seeded defaults + custom)
- Transactions CRUD, transfers, monthly list + filters
- **Depends on:** decision #3 (currency scope), #4 (offline)

## Phase 2 — Insight
Budgets per category · monthly reports/charts · recurring transactions · CSV export

## Phase 3 — Advanced
Offline-first sync · multi-currency + FX · notifications · shared wallets

Don't start a phase's dependent item before its dependency is resolved; say what it waits on.
