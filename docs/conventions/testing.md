# Testing

| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | `packages/shared` (money utils, schemas), API services with pure logic |
| Integration | Vitest + Testcontainers Postgres | API routes end-to-end against real DB |
| Component | jest-expo + RNTL | Mobile features/screens |
| E2E | Maestro | Critical mobile flows |

## Must be tested
- Money parse/format/arithmetic edge cases.
- Transfer create/edit/delete atomicity (both rows or none).
- Balance calculation incl. soft-deleted rows excluded.
- Ownership: user A cannot read/modify user B's data (expect 404).
- Validation errors return the standard error shape.

## Critical E2E flows
Sign up → create wallet → add expense → see balance update · transfer between wallets · edit/delete transaction.

## Rules
- Behavior change → write/adjust a failing test first.
- No mocking the DB in integration tests.
- Tests independent and order-agnostic; factories over shared fixtures.
