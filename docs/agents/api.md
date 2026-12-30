# apps/api — Agent Guide

> Not part of the MVP (ADR 003). Don't add features here until sync is planned.

Modular-monolith API. Read first: `docs/architecture/backend.md`, `docs/domain/money-rules.md`, `docs/domain/data-model.md`.

- Layers: `*.routes.ts` (HTTP + zod) → `*.service.ts` (rules, DB transactions) → `*.repository.ts` (Drizzle).
- Every repository function takes `userId` and filters by it.
- Import other modules only via their `index.ts`.
- Request/response schemas come from `@pouch/shared`; don't redefine them here.
- Amounts: `bigint` in DB, string in JSON. No float math.
- Schema change → `db:generate`, review SQL by hand, never edit applied migrations. Migrations are **L2**.
- Integration tests use Testcontainers Postgres (no DB mocks). Cover ownership + error shape.
- Never log tokens, passwords, or secrets.
