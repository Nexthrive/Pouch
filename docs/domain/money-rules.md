# Money rules (mandatory)

Changes touching these rules are **L2** (see `docs/process/risk-levels.md`).

## Amounts
- Store as integer **minor units**: SQLite `INTEGER` (Postgres `bigint` later), JSON string, TS `bigint` or validated string.
- In TypeScript, amounts and sums are always `bigint`. Because `expo-sqlite` returns SQLite `INTEGER` values as JS `number`, the DB column and `SUM` boundary enforces JS safe integer bounds (`[Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]`, ±(2^53 − 1)) on every read and write and converts immediately to/from `bigint` without rounding.
- Money functions and `bigint` converters reject any non-`bigint` amount at runtime (without rounding or coercion).
- Always paired with ISO 4217 `currency` (e.g. `IDR` = 0 decimals, `USD` = 2).
- Never use float math or `parseFloat` on amounts. Use `packages/shared/money`.
- Amount is always positive; direction comes from `type` (`income` | `expense` | `transfer_out` | `transfer_in`).

## Transfers
- One transfer = two rows (`transfer_out` on source, `transfer_in` on destination) sharing `transfer_id`.
- Created, edited, and deleted together in **one DB transaction**.
- Source ≠ destination. Same currency in MVP.

## Balances
- MVP: balance = initial balance + Σ income/transfer_in − Σ expense/transfer_out (non-deleted), via indexed query.
- If cached later: add reconciliation job + ADR.

## Time
- Store `occurred_at` in UTC (SQLite epoch milliseconds; Postgres `timestamptz` later). Store `created_at`/`updated_at` too.
- Daily, weekly, and monthly grouping uses the phone's timezone.

## Deletion
- Soft delete (`deleted_at`). All reads filter `deleted_at IS NULL`.
- Deleting an account with transactions → archive, not hard delete.

## Ownership (server only; the MVP has no accounts)
- Every row with user data has `user_id`. Every query filters by it.
- Accessing another user's resource returns 404.

## Must-have tests
Transfer atomicity · balance calculation · cross-user access denied (server only) · money parse/format edge cases (0, large values, invalid input, decimals for IDR).
