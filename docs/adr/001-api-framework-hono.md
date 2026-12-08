# 001 — API framework: Hono

- **Status:** accepted
- **Date:** 2026-12-09

## Context
The modular-monolith API needs a TypeScript HTTP framework (open decision #1). Candidates: Hono, NestJS.

## Options
1. **Hono** — light, Web-standard (`fetch`) API, fast, first-class TypeScript, easy zod integration, runs on Node and edge runtimes. Structure depends on our own conventions.
2. **NestJS** — opinionated modules/DI/decorators, strong structure for large teams; heavier, more boilerplate, decorator-based.

## Decision
Hono on Node.js (`@hono/node-server`), initialized from the official `create-hono` `nodejs` template (create-hono 0.19.5 → hono 5.0, TypeScript 7).

## Consequences
- Module/layer structure is enforced by our docs (`docs/architecture/backend.md`) and review, not by the framework.
- Validation via zod middleware; contracts from `packages/shared`.
- DB (Postgres + Drizzle), auth, and monorepo wiring are separate follow-up steps.
