# Commands

> Placeholder — update once Phase 0 scaffold defines real scripts. Do not claim a command works until it has been run.

```powershell
pnpm install
docker compose up -d                 # local Postgres
pnpm --filter api db:generate        # drizzle-kit generate
pnpm --filter api db:migrate
pnpm dev                             # api + mobile
pnpm --filter mobile start           # Expo dev server

pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Definition of done: `lint` + `typecheck` + `test` + `build` pass.
