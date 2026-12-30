# Mobile architecture

## Structure
- `src/app/` — Expo Router routes, thin: compose feature components only.
- `src/features/<feature>/` — `components/`, `hooks/`, `queries.ts` (reads and writes through `src/db`).
- `src/components/ui/` — shared primitives (Button, Input, AmountText…).
- `src/db/` — SQLite client, Drizzle schema, migrations.
- `src/lib/` — small shared helpers.

## State
- SQLite is the single source of truth for wallets, categories, and transactions.
- Screens never query the database directly; they go through `src/features/<feature>/queries.ts`.
- After a write, every affected view updates (transactions → also balances, category totals).
- Zustand only for local UI state (filters, selected month). No stored data in Zustand.

## Forms
react-hook-form + zodResolver using schemas from `packages/shared`.

## Money input/display
- Use `packages/shared/money` helpers to parse user input → minor units and format for display.
- Never `parseFloat` an amount.
- Locale-aware formatting (default `id-ID`, IDR).

## Security
- Financial data stays on the phone. Never send it to a third party or write amounts to logs.
- When accounts are added: tokens only in expo-secure-store, never AsyncStorage.

## Design & accessibility
All UI/UX rules live in `docs/design/` (design system governance, constraints, accessibility, anti-slop). The visual design and navigation structure are open decisions (`docs/adr/open-decisions.md` #7–#10).

## Offline
The MVP is local only (ADR 003): every feature works without internet, with no accounts or sync. Sync is Phase 3 — don't build it early.
- Migrations run at startup, before any screen reads data. A failed migration must leave existing data untouched and show an error.
- Tell the user plainly that data lives on this phone.
