# Money rules (mandatory)

Changes touching these rules are **L2** (see `docs/process/risk-levels.md`).

## Amounts
- Store as integer **minor units**: DB `bigint`, JSON string, TS `bigint` or validated string.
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
- Store `occurred_at` as `timestamptz` (UTC). Store `created_at`/`updated_at` too.
- Monthly grouping uses the user's timezone (stored on user profile).

## Deletion
- Soft delete (`deleted_at`). All reads filter `deleted_at IS NULL`.
- Deleting an account with transactions → archive, not hard delete.

## Ownership
- Every row with user data has `user_id`. Every query filters by it.
- Accessing another user's resource returns 404.

## Must-have tests
Transfer atomicity · balance calculation · cross-user access denied · money parse/format edge cases (0, large values, invalid input, decimals for IDR).
