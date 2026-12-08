# Coding conventions

- TypeScript `strict`; no `any` without a comment explaining why.
- Biome for lint + format; don't hand-format against it.
- Files: `kebab-case.ts`; React components `PascalCase.tsx`; API module files `<name>.routes|service|repository.ts`.
- Types inferred from zod (`z.infer`) — don't duplicate shapes by hand.
- Imports across workspace via package name (`@pouch/shared`), never relative `../../packages`.
- Prefer stdlib/native APIs and existing deps before adding new ones.
- Handle errors explicitly; never swallow. Throw typed app errors in services, map to HTTP in one place.
- No secrets, tokens, or PII in code, logs, or fixtures.
- Comments explain *why*, not *what*.
