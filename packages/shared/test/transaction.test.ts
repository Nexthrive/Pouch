import { describe, expect, it } from 'vitest';
import {
  createTransactionSchema,
  createTransferSchema,
  SQLITE_SAFE_MAX_AMOUNT,
  TRANSACTION_NOTE_MAX_LENGTH,
} from '../src/index.js';

const ACCOUNT_A = '11111111-1111-4111-8111-111111111111';
const ACCOUNT_B = '22222222-2222-4222-8222-222222222222';
const CATEGORY_A = '33333333-3333-4333-8333-333333333333';

describe('createTransactionSchema', () => {
  it('accepts valid income and expense payloads and normalizes note', () => {
    const expense = createTransactionSchema.parse({
      accountId: ACCOUNT_A,
      categoryId: CATEGORY_A,
      type: 'expense',
      amount: '50000',
      occurredAt: 1700000000000,
      note: '  Makan siang  ',
    });
    expect(expense).toEqual({
      accountId: ACCOUNT_A,
      categoryId: CATEGORY_A,
      type: 'expense',
      amount: '50000',
      occurredAt: 1700000000000,
      note: 'Makan siang',
    });

    const incomeNoNote = createTransactionSchema.parse({
      accountId: ACCOUNT_A,
      categoryId: CATEGORY_A,
      type: 'income',
      amount: SQLITE_SAFE_MAX_AMOUNT.toString(),
      occurredAt: 1700000000000,
    });
    expect(incomeNoNote.note).toBeNull();

    const whitespaceNote = createTransactionSchema.parse({
      accountId: ACCOUNT_A,
      categoryId: CATEGORY_A,
      type: 'expense',
      amount: '1',
      occurredAt: 1700000000000,
      note: '   \t\n ',
    });
    expect(whitespaceNote.note).toBeNull();

    const emptyNote = createTransactionSchema.parse({
      accountId: ACCOUNT_A,
      categoryId: CATEGORY_A,
      type: 'expense',
      amount: '1',
      occurredAt: 1700000000000,
      note: '',
    });
    expect(emptyNote.note).toBeNull();
  });

  it('rejects transfer types, currency field, unknown fields, invalid amounts, and overlong notes', () => {
    const base = {
      accountId: ACCOUNT_A,
      categoryId: CATEGORY_A,
      type: 'expense' as const,
      amount: '1500',
      occurredAt: 1700000000000,
    };

    expect(createTransactionSchema.safeParse({ ...base, type: 'transfer_out' }).success).toBe(
      false,
    );
    expect(createTransactionSchema.safeParse({ ...base, type: 'transfer_in' }).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...base, currency: 'IDR' }).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...base, extra: true }).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...base, amount: '0' }).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...base, amount: '-100' }).success).toBe(false);
    expect(
      createTransactionSchema.safeParse({
        ...base,
        amount: (SQLITE_SAFE_MAX_AMOUNT + 1n).toString(),
      }).success,
    ).toBe(false);
    expect(createTransactionSchema.safeParse({ ...base, occurredAt: 1700.5 }).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...base, accountId: 'not-a-uuid' }).success).toBe(
      false,
    );
    expect(createTransactionSchema.safeParse({ ...base, categoryId: 'not-a-uuid' }).success).toBe(
      false,
    );
    expect(
      createTransactionSchema.safeParse({
        ...base,
        note: 'a'.repeat(TRANSACTION_NOTE_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);
  });
});

describe('createTransferSchema', () => {
  it('accepts valid transfer payloads and normalizes note', () => {
    const parsed = createTransferSchema.parse({
      fromAccountId: ACCOUNT_A,
      toAccountId: ACCOUNT_B,
      amount: '250000',
      occurredAt: 1700000000000,
      note: '  Pindah dana  ',
    });
    expect(parsed).toEqual({
      fromAccountId: ACCOUNT_A,
      toAccountId: ACCOUNT_B,
      amount: '250000',
      occurredAt: 1700000000000,
      note: 'Pindah dana',
    });

    expect(
      createTransferSchema.parse({
        fromAccountId: ACCOUNT_A,
        toAccountId: ACCOUNT_B,
        amount: '1',
        occurredAt: 1700000000000,
        note: '   ',
      }).note,
    ).toBeNull();
  });

  it('rejects same source and destination account, invalid amounts, and unknown fields', () => {
    const base = {
      fromAccountId: ACCOUNT_A,
      toAccountId: ACCOUNT_B,
      amount: '1000',
      occurredAt: 1700000000000,
    };

    expect(
      createTransferSchema.safeParse({
        ...base,
        toAccountId: ACCOUNT_A,
      }).success,
    ).toBe(false);
    expect(createTransferSchema.safeParse({ ...base, amount: '0' }).success).toBe(false);
    expect(
      createTransferSchema.safeParse({
        ...base,
        amount: (SQLITE_SAFE_MAX_AMOUNT + 1n).toString(),
      }).success,
    ).toBe(false);
    expect(createTransferSchema.safeParse({ ...base, currency: 'IDR' }).success).toBe(false);
    expect(createTransferSchema.safeParse({ ...base, categoryId: CATEGORY_A }).success).toBe(false);
  });
});
