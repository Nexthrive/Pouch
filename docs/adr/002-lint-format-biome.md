# 002 — Linting & formatting: Biome (replacing ESLint)

- **Status:** accepted
- **Date:** 2026-12-30

## Context
`apps/mobile` came from the Expo template with ESLint (`eslint`, `eslint-config-expo`, `eslint.config.js`), while `docs/architecture/tech-stack.md` specifies Biome as the single lint and format tool for the monorepo. Keeping both ESLint and Biome creates duplicate configuration, slower checks, and conflicting formatting/lint rules. Furthermore, `@typescript-eslint/*` (pulled in by `eslint-config-expo`) capped TypeScript below `6.1.0`.

## Options
1. **Biome only** — single fast tool for lint, format, and import sorting across all workspaces; removes ESLint and `eslint-config-expo`; enables Biome's `react` domain (`useHookAtTopLevel`, `useExhaustiveDependencies`) for `apps/mobile`.
2. **Biome + ESLint in `apps/mobile`** — keeps Expo-specific ESLint rules, at the cost of two linters, overlapping checks, and maintaining `eslint-config-expo` alongside TypeScript upgrades.

## Decision
Use **Biome** as the sole linter and formatter across the monorepo (`biome.json` at root). Remove `eslint`, `eslint-config-expo`, `apps/mobile/eslint.config.js`, and the `expo lint` script. Enable Biome's `react` domain with `useHookAtTopLevel` and `useExhaustiveDependencies` as errors for `apps/mobile/**`, and disable `noReactNativeRawText` because custom `<Text>` wrappers (such as `ThemedText`) trigger false positives.

## Consequences
- One command (`pnpm lint` / `pnpm lint:fix`) covers formatting, import organization, and linting in ~10ms.
- React hooks safety is preserved via Biome's `useHookAtTopLevel` and `useExhaustiveDependencies`.
- Trade-off: Expo-specific ESLint rules (such as `eslint-config-expo`'s platform/router-specific checks) are no longer enforced automatically and rely on TypeScript (`tsc --noEmit`) and code review.
