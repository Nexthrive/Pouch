# Data model (draft — MVP)

Draft until Phase 1 starts; finalize via ADR + migration review.

The MVP stores everything in one SQLite database on the phone, with no accounts and no server (ADR 003). There is no `users` table and no `user_id`.

```
settings (one row)

accounts ──< transactions >── categories
                                  │
                                  └─< budgets (Phase 2)
```

## Column rules
- `id`: UUID stored as `text`, created on the phone.
- Amounts: `integer` minor units. SQLite stores 64 bits, but `expo-sqlite` returns `INTEGER` values as JS `number` (exact only within ±(2^53 − 1), `Number.MAX_SAFE_INTEGER`). Every DB read, write, and `SUM` validates safe integer bounds and converts immediately to/from TypeScript `bigint` without rounding (see `money-rules.md`).
- Timestamps: `integer`, epoch milliseconds in UTC.
- Enums: `text` with a `check` constraint. Foreign keys must be switched on for every connection.
- Every table has `created_at` and `updated_at`.

## settings
`id integer pk check (id = 1)` · `default_currency text default 'IDR'` · timestamps

## accounts (wallets)
`id pk` · `name` (trimmed, 1–50 chars) · `type enum(cash, bank, ewallet, credit, other)` · `currency` (immutable after creation) · `initial_balance integer default 0` (may be negative, checked as integer within JS safe integer bounds) · `archived_at null` · timestamps

## categories
`id pk` · `name` (stored trimmed, `name = trim(name)`, 1–50 chars) · `kind enum(income, expense)` (immutable after creation) · `icon` (semantic key validated in Zod, non-empty in DB) · `color` (nullable; `null` = neutral default until palette is decided) · `is_default integer check IN (0, 1)` (set by app only) · `archived_at null` · timestamps
Unique: `(kind, name)` across all rows including archived categories (`Lainnya` may exist in both `income` and `expense`).
Seed: performed in app code inside one transaction on first startup when `settings` (`id = 1`) does not yet exist (inserts `settings` with `IDR` and the 15 default categories with `color = null`, `is_default = 1`). Subsequent launches do not re-seed, preserving user renames and archives.

## transactions
`id pk` · `account_id not null` · `category_id null` (required for `income`/`expense`; `null` for transfers — users who do not pick a category use `Lainnya`) · `type enum(income, expense, transfer_out, transfer_in)` · `amount integer` (no default; `typeof = 'integer'`, `1..SQLITE_SAFE_MAX_AMOUNT`) · `currency` · `occurred_at` (`typeof = 'integer'`, epoch ms UTC) · `note null` (when non-null: trimmed text, 1–500 chars) · `transfer_id null` · `deleted_at null` · timestamps
Composite foreign keys (no cascade, preventing deletion or currency/kind change while referenced):
- `(account_id, currency)` → `accounts(id, currency)` (backed by unique index on `accounts(id, currency)`).
- `(category_id, type)` → `categories(id, kind)` (backed by unique index on `categories(id, kind)`; skipped when `category_id IS NULL` for transfers).
Indexes: `(occurred_at desc)`, `(account_id)`, `(category_id, occurred_at)`, unique `(transfer_id, type)` (at most one `transfer_out` and one `transfer_in` per transfer).
Checks: `transfer_out`/`transfer_in` ⇔ `transfer_id IS NOT NULL AND category_id IS NULL`; `income`/`expense` ⇔ `transfer_id IS NULL AND category_id IS NOT NULL`.
Invariants NOT enforced by the database (must be enforced by write functions inside a single DB transaction):
- Every transfer always creates both rows (`transfer_out` and `transfer_in`) together.
- Both rows of a transfer have the same `amount` and `currency`.
- Source and destination accounts of a transfer are different.
- Editing or soft-deleting a transfer always updates both rows atomically.

## budgets (Phase 2)
`id` · `category_id` · `period_month` · `amount` · `currency` · timestamps
Unique: `(category_id, period_month)`.

## Later
`recurring_rules` (Phase 2) · `exchange_rates`, `shared_wallet_members` (Phase 3).

With sync (Phase 3): Postgres tables on the server with `users` and a `user_id` on every row, `bigint` amounts, and `timestamptz`.
