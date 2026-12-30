# apps/mobile — Agent Guide

Expo + React Native app (Expo SDK 58, RN 0.88, Expo Router). Read first: `docs/architecture/mobile.md`, `docs/domain/money-rules.md`.

## Expo changes fast — don't trust training data
Expo ships breaking changes every SDK release. Before touching any Expo / EAS / React Native API:
1. Check the `expo` major version in `apps/mobile/package.json`.
2. Read the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`.
3. Otherwise use `https://docs.expo.dev/llms.txt` (index + corrections to common LLM mistakes). Never answer from memory.

## Commands (run inside `apps/mobile`, pnpm)
```powershell
pnpm expo install <package>   # ALWAYS use instead of `pnpm add` — resolves SDK-compatible versions
pnpm expo install --fix       # fix incompatible versions
pnpm start                    # dev server (scan QR with Expo Go)
pnpm -w lint                  # Biome, whole repo
pnpm exec tsc --noEmit        # typecheck
pnpm dlx expo-doctor          # diagnose deps/config
```
Run lint + typecheck before declaring a task done.

## Routing
- Expo Router. Routes live in **`src/app/`**; every file there is a screen, `_layout.tsx` defines navigators.
- Keep non-route code (components, hooks, utils) outside `src/app/` — in `src/features/<feature>/`, `src/components/`, `src/lib/`.
- Import `Link`, `router`, `useLocalSearchParams` from `expo-router`.

## Native code & builds
- `android/` and `ios/` are generated (Continuous Native Generation) and git-ignored. Never create/edit them by hand; configure via `app.json` + config plugins.
- Expo Go only bundles its own native modules. Adding a library with native code requires a development build (`pnpm expo run:android` locally, or `pnpm dlx eas-cli@latest build --profile development`).
- Prefer official Expo modules over third-party libraries; ask before adding any dependency.

## Project rules
- Stored data lives in SQLite through `src/db`; Zustand for UI state only.
- Forms: react-hook-form + zod schemas from `@pouch/shared`.
- Amounts: parse/format only with `@pouch/shared` money utils. Never `parseFloat`.
- Local migrations, balances, and transfers are **L2**. Never edit a migration that has shipped.
- UI work follows `docs/design/` (team-wide rules). Run the `docs/design/anti-slop.md` grep checks before finishing any UI task and report hits. The design itself is undecided — don't invent palette, layout, or navigation; ask.
- Accessibility: see `docs/design/accessibility.md`.
- The MVP is local only (ADR 003): no accounts, API calls, or sync.
- Tests: jest-expo + RNTL for features; Maestro flows in `e2e/`.
- No agent/tool config inside `apps/mobile` (no `AGENTS.md`, `.claude/`). All agent docs live in `docs/agents/`.
