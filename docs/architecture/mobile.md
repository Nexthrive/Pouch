# Mobile architecture

## Structure
- `src/app/` — Expo Router routes, thin: compose feature components only.
- `src/features/<feature>/` — `components/`, `hooks/`, `api.ts` (TanStack Query hooks).
- `src/components/ui/` — shared primitives (Button, Input, AmountText…).
- `src/lib/` — API client, query client, secure token storage.

## State
- Server state: TanStack Query only. Query keys: `[domain, params]`, e.g. `['transactions', { month }]`.
- Mutations invalidate affected keys (transactions → also accounts balances, reports).
- Optimistic updates for create/edit/delete transaction; roll back on error.
- Zustand only for local UI state (filters, selected month). No server data in Zustand.

## Forms
react-hook-form + zodResolver using schemas from `packages/shared`.

## Money input/display
- Use `packages/shared/money` helpers to parse user input → minor units and format for display.
- Never `parseFloat` an amount.
- Locale-aware formatting (default `id-ID`, IDR).

## Security
- Tokens only in expo-secure-store. Never AsyncStorage, never logs.
- Clear tokens and query cache on sign-out.

## Design & accessibility
All UI/UX rules live in `docs/design/` (design system governance, constraints, accessibility, anti-slop). The visual design and navigation structure are open decisions (`docs/adr/open-decisions.md` #7–#10).

## Offline
MVP is online-first (query cache + optimistic updates). Full offline sync is Phase 3 — don't build it early.
