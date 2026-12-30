# Backend architecture (modular monolith)

> Not part of the MVP: the app stores everything on the phone (ADR 003). This applies when sync is planned.

## Layers
route (HTTP, zod validation, auth) → service (business rules, DB transactions) → repository (Drizzle queries).
- No business logic in routes.
- Repositories always take `userId` and filter by it.
- Services own transaction boundaries (`db.transaction(...)`).

## Modules
| Module | Owns |
|---|---|
| auth | users, sessions, tokens |
| accounts | wallets (cash, bank, e-wallet), balances (derived) |
| categories | default + custom income/expense categories |
| transactions | income, expense, transfer pairs, soft delete |
| budgets | per-category monthly limits (Phase 2) |
| reports | aggregations, read-only (Phase 2) |

Cross-module calls go through the other module's `index.ts` exports. Never read another module's tables directly.

## HTTP conventions
- Base path `/v1`. JSON only. `camelCase` fields.
- List endpoints: cursor pagination `?cursor=&limit=` (max 100).
- Amounts in JSON as **string** of minor units (safe for bigint).
- Error shape: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": {} } }`.
- Status codes: 400 validation, 401 unauthenticated, 403 forbidden, 404 not found (also for other users' resources), 409 conflict, 500 unexpected.

## Auth
- Provisional: Better Auth with Expo plugin. Session/token in expo-secure-store on device.
- All `/v1/*` routes except auth and `/health` require auth middleware.
- Rate-limit auth endpoints.

## Config
- Env parsed with zod in `src/config/env.ts`; app fails fast on invalid env.
- `.env.example` documents every variable; real `.env` never committed.

## Logging
- pino structured logs; never log tokens, passwords, or full request bodies with amounts tied to PII.
