# Data model (draft — MVP)

Draft until Phase 1 starts; finalize via ADR + migration review.

```
users ─┬─< accounts ─┬─< transactions >── categories
       ├─< categories │
       └─< budgets >──┘ (Phase 2, per category)
```

## users
`id uuid pk` · `email unique` · `name` · `timezone text default 'Asia/Jakarta'` · `default_currency char(3) default 'IDR'` · `created_at` · `updated_at`
(Auth tables follow the chosen auth library.)

## accounts (wallets)
`id uuid pk` · `user_id fk` · `name` · `type enum(cash, bank, ewallet, credit, other)` · `currency char(3)` · `initial_balance bigint default 0` · `archived_at timestamptz null` · `created_at` · `updated_at`
Index: `(user_id)`.

## categories
`id uuid pk` · `user_id fk null` (null = system default) · `name` · `kind enum(income, expense)` · `icon` · `color` · `archived_at` · timestamps
Unique: `(user_id, kind, name)`.

## transactions
`id uuid pk` · `user_id fk` · `account_id fk` · `category_id fk null` (null for transfers) · `type enum(income, expense, transfer_out, transfer_in)` · `amount bigint check > 0` · `currency char(3)` · `occurred_at timestamptz` · `note text` · `transfer_id uuid null` · `deleted_at` · timestamps
Indexes: `(user_id, occurred_at desc)`, `(account_id)`, `(transfer_id)`.
Check: transfer types ⇔ `transfer_id` not null.

## budgets (Phase 2)
`id` · `user_id` · `category_id` · `period_month date` · `amount bigint` · `currency` · timestamps
Unique: `(user_id, category_id, period_month)`.

## Later
`recurring_rules` (Phase 2), `exchange_rates`, `shared_wallet_members` (Phase 3).
