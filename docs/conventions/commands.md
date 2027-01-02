# Commands

Run from the repository root.

```bash
pnpm install --frozen-lockfile       # install workspace dependencies
pnpm dev                             # build @pouch/shared then run api + mobile in parallel
pnpm --filter api dev                # Hono dev server (tsx watch)
pnpm --filter mobile start           # Expo dev server

pnpm lint                            # Biome check (lint + format + import sorting)
pnpm lint:fix                        # Biome check --write
pnpm typecheck                       # build @pouch/shared then tsc --noEmit across workspaces
pnpm test                            # build @pouch/shared then Vitest across the monorepo
pnpm build                           # build workspaces that define a build script (@pouch/shared, api)
```

Definition of done: `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` pass.

> DB commands (`docker compose`, `drizzle-kit`) will be added here once Phase 0 Postgres/Drizzle setup lands and is verified.
