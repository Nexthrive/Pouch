# Testing

| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | `packages/shared` (money utils, schemas), API services with pure logic |
| Data layer | Vitest + a real SQLite database | Local queries, migrations, balances, transfers |
| Integration (with sync, not in MVP) | Vitest + Testcontainers Postgres | API routes end-to-end against real DB |
| Component | jest-expo + RNTL | Mobile features/screens |
| E2E | Maestro | Critical mobile flows |

## Must be tested
- Money parse/format/arithmetic edge cases.
- Transfer create/edit/delete atomicity (both rows or none).
- Balance calculation incl. soft-deleted rows excluded.
- Export then import restores identical data; a damaged or incompatible file changes nothing.
- Local migrations on an empty database and on one with existing data.
- Server only, with sync: user A cannot read/modify user B's data (expect 404); validation errors return the standard error shape.

## Critical E2E flows
First run → create wallet → add expense → see balance update · transfer between wallets · edit/delete transaction.

## Rules
- Behavior change → write/adjust a failing test first.
- No mocking the DB in integration tests.
- Tests independent and order-agnostic; factories over shared fixtures.
