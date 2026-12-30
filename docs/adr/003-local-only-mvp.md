# 003 — Local-only MVP: no accounts, no server

- **Status:** accepted
- **Date:** 2026-12-30

## Context
The MVP must work offline (open decision #4; the provisional default was online-first). The product owner chose the simplest form: all data lives on the phone, with no account and no server. Android ships first (open decision #5).

The project charter still lists sign-in as a core step. This ADR replaces that for the MVP.

## Options
1. **Local only** — works offline by design, no sign-in, no hosting, and far less to build. Data depends on the phone and its backup, and does not follow the user across devices.
2. **Local database with sync to our API** — backup and multi-device support, but adds auth, sync, conflict handling, and hosting to the MVP.
3. **Online-first** — the previous default. Recording fails or becomes unreliable without internet.

## Decision
Option 1.

- `expo-sqlite` with Drizzle ORM is the only data store. Screens read from and write to it directly.
- No sign-up, sign-in, tokens, or network calls for user data.
- `apps/api` stays in the repo and in CI, but gets no MVP features. Postgres, Docker Compose, auth, and API hosting wait until sync is planned.
- The MVP includes manual export and import of all data as one file that the user can save anywhere. It is the only backup the user controls.
- Android Auto Backup stays enabled (the platform default). It is a safety net, not a promise: it runs at most about once a day, needs Wi-Fi and an idle phone by default, is limited to 25 MB, and may never run.

To keep a later move to sync affordable, at almost no cost now:

- Rows use UUIDs, not auto-increment ids.
- Every table has `created_at` and `updated_at`. Transactions are soft-deleted; wallets and categories are archived.
- Balances are derived from transactions, never stored.

## Consequences
- Recording never waits for the network, which supports the charter's 10-second goal.
- Losing the phone, clearing app data, or uninstalling can lose everything that was not exported. The app must say so plainly.
- Import can overwrite or corrupt a user's data, so it is **L2**. It must check the whole file first, then apply everything or nothing. The file format needs a version number so newer apps can read older exports.
- The exported file holds financial data in readable form unless we encrypt it. Decide this before building the feature.
- The charter's usage metrics (retention, days recorded per week) cannot be measured without some form of analytics, which is not planned.
- A migration that fails on a user's phone cannot be repaired from a server. Local migrations, balances, and transfers are **L2**.
- Adding sync later still needs its own ADR, an import path for existing local data, and `user_id` on synced rows.

To prove with a small spike before building features:

- `bigint` amounts and sums survive a round trip through `expo-sqlite` without losing precision.
- Drizzle migrations run on the current Expo SDK, on a fresh install and on an upgrade with existing data.
- Data returns after an Android backup and restore.
