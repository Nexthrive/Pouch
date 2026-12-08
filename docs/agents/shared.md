# packages/shared — Agent Guide

Single source of truth for API contracts and money logic. Used by both `apps/api` and `apps/mobile`.

- Contains: zod schemas (`schemas/`), inferred types (`types/`), money utils (`money/`), constants (`constants/`).
- Must stay platform-neutral: no React, React Native, Drizzle, Hono, or Node-only APIs.
- Types are `z.infer` of schemas — never hand-duplicated.
- Money utils are **L2**: 100% unit-tested edge cases (zero, large bigint, invalid input, currency decimals).
- Changing a schema is a contract change: update both apps and their tests in the same change.
