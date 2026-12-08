# Open decisions

Ask the product owner/team before depending on any of these. Resolve each via an ADR.

Resolved: #1 API framework → Hono (`001-api-framework-hono.md`).

| # | Decision | Default (provisional) | Blocks |
|---|---|---|---|
| 2 | Auth: Better Auth vs custom JWT; social login (Google/Apple) in MVP? | Better Auth, email/password only | Phase 1 auth |
| 3 | Multi-currency in MVP or IDR only? | IDR only (schema keeps `currency`) | Phase 1 wallets/transactions |
| 4 | Offline-first required in MVP? | No, online-first | Phase 1 mobile data layer |
| 5 | Target platform: Android first or Android + iOS? | Android first, iOS via EAS later | Phase 0 Expo config, E2E |
| 6 | API hosting: Railway / Fly.io / VPS | TBD | Deploy (after Phase 1) |
| 7 | Visual direction: palette, typeface, shape language, personality | TBD — system fonts + existing neutral template tokens until decided | Final UI polish, brand assets |
| 8 | Navigation structure & key flows (top-level areas, add-transaction flow, home content) | TBD | Phase 1 screens beyond skeleton |
| 9 | Styling approach: keep `StyleSheet` + `src/constants/theme.ts` (template) vs adopt NativeWind | TBD (`tech-stack.md` lists NativeWind as provisional) | Any shared UI component work |
| 10 | App language(s) & i18n library | TBD | UI copy, string extraction |
