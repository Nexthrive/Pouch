# Tech stack

## Monorepo
| Concern | Choice | Why |
|---|---|---|
| Package manager | pnpm workspaces | Fast, strict, supported by current Expo SDK |
| Task runner | Turborepo (optional) | Cached build/test; add when task graph grows |
| Language | TypeScript (strict) | Shared types between mobile and API |
| Lint/format | Biome | One fast tool instead of ESLint + Prettier |

## Mobile — `apps/mobile`
| Concern | Choice |
|---|---|
| Framework | Expo (managed) + React Native, Expo Router |
| Data store | expo-sqlite + Drizzle ORM, on the phone only (ADR 003) |
| Server state | none in MVP; TanStack Query when sync is added |
| UI state | Zustand (small, local only) |
| Forms | react-hook-form + zod (schemas from `packages/shared`) |
| Styling | NativeWind *(provisional; template currently uses `StyleSheet` + `src/constants/theme.ts` — open decision #9)* |
| Charts | victory-native or react-native-gifted-charts (pick in Phase 2) |
| Secure storage | expo-secure-store (when accounts are added) |
| Build/release | EAS Build / Submit (iOS builds in cloud; dev machine is Windows) |

## API — `apps/api`
Not part of the MVP (ADR 003). The skeleton stays; the choices below apply when sync is planned.

| Concern | Choice |
|---|---|
| Runtime | Node LTS (dev machine: 26.x) — pin via `engines` + `.nvmrc` at scaffold |
| Framework | Hono 5 on Node (`@hono/node-server`) — ADR 001 |
| Architecture | Modular monolith (one process, domain modules) |
| Database | PostgreSQL 16 |
| ORM / migrations | Drizzle ORM + drizzle-kit |
| Validation | zod |
| Auth | Better Auth + Expo plugin *(provisional; alt custom JWT + argon2)* |
| Logging / errors | pino, Sentry |

## Shared — `packages/shared`
zod schemas, DTO types, enums, money utils. Single source of truth for API contracts.

## Testing
Vitest (shared, local data layer; api later) · Testcontainers Postgres (API integration, later) · jest-expo + RNTL (mobile) · **Maestro (mobile E2E, in MVP)**.

Maestro runs YAML flows in `apps/mobile/e2e/` against an Android device/emulator via `adb`. iOS simulator flows need macOS — out of scope on Windows; Android only for now.

## Dev machine prerequisites
| Tool | Needed for | Required? |
|---|---|---|
| Node LTS + pnpm | everything | yes |
| Git | everything | yes |
| Docker Desktop | local Postgres | not for the MVP |
| JDK 17 | Maestro, local Android builds | yes |
| Android platform-tools (`adb`) | Maestro, device debugging | yes |
| Android phone (USB debugging) **or** emulator | running app + Maestro | one of them |
| Android Studio | emulator GUI, local native builds (`expo run:android`) | optional — skip if using a physical phone + EAS cloud builds |
| Expo account | EAS Build | when building release/dev builds |
| Maestro CLI | mobile E2E | yes (installed in `%USERPROFILE%\.maestro`) |

Installed on this machine (checked): Node 26.13, pnpm 12.18, Git 2.56, Docker 29.9 (Desktop must be running), OpenJDK 17.0.21 (`JAVA_HOME` set), adb 1.0.41 (winget platform-tools), Maestro 2.13.0. Android Studio: not yet — when installed, set `ANDROID_HOME` to its SDK.

## Infra
GitHub Actions CI. Later, with sync: Docker Compose (local Postgres) · Docker image deploy for API (Railway / Fly.io / VPS — TBD).

## Explicitly NOT in MVP
Accounts, server storage, sync, Redis, message queue, microservices, GraphQL. Add only with an ADR.
