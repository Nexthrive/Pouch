import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  ACCOUNT_TYPES,
  accountTypeSchema,
  createAccountSchema,
  SQLITE_SAFE_MAX_AMOUNT,
  SQLITE_SAFE_MIN_AMOUNT,
  updateAccountSchema,
} from '../src/index.js';

describe('account schemas', () => {
  it('accepts every valid account type and rejects unknown types', () => {
    for (const type of ACCOUNT_TYPES) {
      expect(accountTypeSchema.parse(type)).toBe(type);
      const created = createAccountSchema.parse({
        name: 'Wallet',
        type,
        currency: 'IDR',
      });
      expect(created).toEqual({
        name: 'Wallet',
        type,
        currency: 'IDR',
        initialBalance: '0',
      });
    }
    expect(accountTypeSchema.safeParse('crypto').success).toBe(false);
  });

  it('trims account name and enforces 1..50 character length', () => {
    const trimmed = createAccountSchema.parse({
      name: '  BCA Utama  ',
      type: 'bank',
      currency: 'IDR',
      initialBalance: '100000',
    });
    expect(trimmed.name).toBe('BCA Utama');

    const exactMax = 'a'.repeat(ACCOUNT_NAME_MAX_LENGTH);
    expect(
      createAccountSchema.parse({
        name: exactMax,
        type: 'cash',
        currency: 'USD',
      }).name,
    ).toBe(exactMax);

    for (const badName of ['', '   ', '\t\n ', 'a'.repeat(ACCOUNT_NAME_MAX_LENGTH + 1)]) {
      expect(
        createAccountSchema.safeParse({
          name: badName,
          type: 'cash',
          currency: 'IDR',
        }).success,
        `expected invalid name: "${badName}"`,
      ).toBe(false);
    }
  });

  it('accepts negative and zero initialBalance strings and rejects number initialBalance', () => {
    expect(
      createAccountSchema.parse({
        name: 'Credit Card',
        type: 'credit',
        currency: 'IDR',
        initialBalance: '-500000',
      }).initialBalance,
    ).toBe('-500000');

    expect(
      createAccountSchema.parse({
        name: 'Cash',
        type: 'cash',
        currency: 'USD',
        initialBalance: '0',
      }).initialBalance,
    ).toBe('0');

    expect(
      createAccountSchema.safeParse({
        name: 'Cash',
        type: 'cash',
        currency: 'IDR',
        initialBalance: 1000,
      }).success,
    ).toBe(false);

    // SQLite JS safe integer bounds accepted; one outside rejected
    expect(
      createAccountSchema.parse({
        name: 'Max',
        type: 'bank',
        currency: 'IDR',
        initialBalance: SQLITE_SAFE_MAX_AMOUNT.toString(),
      }).initialBalance,
    ).toBe(SQLITE_SAFE_MAX_AMOUNT.toString());
    expect(
      createAccountSchema.parse({
        name: 'Min',
        type: 'credit',
        currency: 'IDR',
        initialBalance: SQLITE_SAFE_MIN_AMOUNT.toString(),
      }).initialBalance,
    ).toBe(SQLITE_SAFE_MIN_AMOUNT.toString());

    expect(
      createAccountSchema.safeParse({
        name: 'Too Big',
        type: 'bank',
        currency: 'IDR',
        initialBalance: (SQLITE_SAFE_MAX_AMOUNT + 1n).toString(),
      }).success,
    ).toBe(false);
    expect(
      createAccountSchema.safeParse({
        name: 'Too Small',
        type: 'credit',
        currency: 'IDR',
        initialBalance: (SQLITE_SAFE_MIN_AMOUNT - 1n).toString(),
      }).success,
    ).toBe(false);
    expect(
      updateAccountSchema.safeParse({
        initialBalance: (SQLITE_SAFE_MAX_AMOUNT + 1n).toString(),
      }).success,
    ).toBe(false);
  });

  it('rejects unsupported currencies and unknown fields on create', () => {
    expect(
      createAccountSchema.safeParse({
        name: 'Euro Wallet',
        type: 'bank',
        currency: 'EUR',
      }).success,
    ).toBe(false);

    expect(
      createAccountSchema.safeParse({
        name: 'Main',
        type: 'cash',
        currency: 'IDR',
        extraField: true,
      }).success,
    ).toBe(false);
  });

  it('allows partial updates, rejects currency changes, unknown fields, and empty updates', () => {
    expect(updateAccountSchema.parse({ name: '  New Name  ' })).toEqual({ name: 'New Name' });
    expect(updateAccountSchema.parse({ type: 'ewallet', initialBalance: '-2500' })).toEqual({
      type: 'ewallet',
      initialBalance: '-2500',
    });

    // Currency cannot be changed after account creation
    expect(updateAccountSchema.safeParse({ currency: 'USD' }).success).toBe(false);
    expect(updateAccountSchema.safeParse({ name: 'Main', currency: 'IDR' }).success).toBe(false);

    // Unknown fields, empty object, and all-undefined updates rejected
    expect(updateAccountSchema.safeParse({ unknown: 1 }).success).toBe(false);
    expect(updateAccountSchema.safeParse({}).success).toBe(false);
    expect(updateAccountSchema.safeParse({ name: undefined }).success).toBe(false);
    expect(
      updateAccountSchema.safeParse({ name: undefined, type: undefined, initialBalance: undefined })
        .success,
    ).toBe(false);
  });
});
