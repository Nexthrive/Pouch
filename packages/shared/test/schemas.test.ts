import { describe, expect, it } from 'vitest';
import {
  bigIntToMinorUnits,
  bigIntToTransactionAmount,
  currencyCodeSchema,
  minorUnitsSchema,
  minorUnitsToBigInt,
  PG_BIGINT_MAX,
  PG_BIGINT_MIN,
  SQLITE_SAFE_MAX_AMOUNT,
  SQLITE_SAFE_MIN_AMOUNT,
  sqliteMinorUnitsSchema,
  sqliteTransactionAmountSchema,
  transactionAmountSchema,
  transactionAmountToBigInt,
  transactionTypeSchema,
} from '../src/index.js';

describe('currencyCodeSchema & transactionTypeSchema', () => {
  it('accepts only IDR and USD', () => {
    expect(currencyCodeSchema.parse('IDR')).toBe('IDR');
    expect(currencyCodeSchema.parse('USD')).toBe('USD');
    expect(currencyCodeSchema.safeParse('EUR').success).toBe(false);
    expect(currencyCodeSchema.safeParse('idr').success).toBe(false);
  });

  it('accepts only valid transaction types', () => {
    for (const type of ['income', 'expense', 'transfer_out', 'transfer_in']) {
      expect(transactionTypeSchema.parse(type)).toBe(type);
    }
    expect(transactionTypeSchema.safeParse('transfer').success).toBe(false);
  });
});

describe('minorUnitsSchema', () => {
  it('accepts canonical signed integers within Postgres bigint range and keeps string output', () => {
    const valid = [
      '0',
      '1',
      '-1',
      '9007199254740993',
      '-9007199254740993',
      PG_BIGINT_MAX.toString(),
      PG_BIGINT_MIN.toString(),
    ];
    for (const value of valid) {
      const parsed = minorUnitsSchema.parse(value);
      expect(parsed).toBe(value);
      expect(typeof parsed).toBe('string');
    }
  });

  it('rejects values one outside Postgres bigint bounds and oversized digit strings', () => {
    expect(minorUnitsSchema.safeParse((PG_BIGINT_MAX + 1n).toString()).success).toBe(false);
    expect(minorUnitsSchema.safeParse((PG_BIGINT_MIN - 1n).toString()).success).toBe(false);
    expect(minorUnitsSchema.safeParse(`1${'0'.repeat(19)}`).success).toBe(false);
    expect(minorUnitsSchema.safeParse(`-1${'0'.repeat(19)}`).success).toBe(false);
    expect(minorUnitsSchema.safeParse(`1${'0'.repeat(1000)}`).success).toBe(false);
  });

  it('rejects non-canonical strings', () => {
    const invalid = [
      '',
      ' ',
      ' 10',
      '10 ',
      '-0',
      '+0',
      '+10',
      '00',
      '01',
      '-01',
      '1.0',
      '1,000',
      '1e5',
      'abc',
    ];
    for (const value of invalid) {
      expect(minorUnitsSchema.safeParse(value).success, `expected invalid: "${value}"`).toBe(false);
    }
  });

  it('rejects non-string values', () => {
    expect(minorUnitsSchema.safeParse(100).success).toBe(false);
    expect(minorUnitsSchema.safeParse(100n).success).toBe(false);
  });
});

describe('transactionAmountSchema', () => {
  it('accepts positive canonical integers up to PG_BIGINT_MAX and keeps string output', () => {
    const valid = ['1', '1500', '9007199254740993', PG_BIGINT_MAX.toString()];
    for (const value of valid) {
      const parsed = transactionAmountSchema.parse(value);
      expect(parsed).toBe(value);
      expect(typeof parsed).toBe('string');
    }
  });

  it('rejects zero, negative values, and one above PG_BIGINT_MAX', () => {
    const invalid = [
      '0',
      '-0',
      '-1',
      '-1500',
      PG_BIGINT_MIN.toString(),
      (PG_BIGINT_MAX + 1n).toString(),
      `1${'0'.repeat(19)}`,
      `1${'0'.repeat(1000)}`,
      '+1',
      '01',
      ' 1',
      '1 ',
      '1.5',
      '1e3',
      '',
    ];
    for (const value of invalid) {
      expect(transactionAmountSchema.safeParse(value).success, `expected invalid: "${value}"`).toBe(
        false,
      );
    }
  });
});

describe('sqliteMinorUnitsSchema & sqliteTransactionAmountSchema', () => {
  it('enforces SQLite JS safe integer bounds', () => {
    expect(sqliteMinorUnitsSchema.parse('0')).toBe('0');
    expect(sqliteMinorUnitsSchema.parse(SQLITE_SAFE_MAX_AMOUNT.toString())).toBe(
      SQLITE_SAFE_MAX_AMOUNT.toString(),
    );
    expect(sqliteMinorUnitsSchema.parse(SQLITE_SAFE_MIN_AMOUNT.toString())).toBe(
      SQLITE_SAFE_MIN_AMOUNT.toString(),
    );
    expect(sqliteMinorUnitsSchema.safeParse((SQLITE_SAFE_MAX_AMOUNT + 1n).toString()).success).toBe(
      false,
    );
    expect(sqliteMinorUnitsSchema.safeParse((SQLITE_SAFE_MIN_AMOUNT - 1n).toString()).success).toBe(
      false,
    );

    expect(sqliteTransactionAmountSchema.parse('1')).toBe('1');
    expect(sqliteTransactionAmountSchema.parse(SQLITE_SAFE_MAX_AMOUNT.toString())).toBe(
      SQLITE_SAFE_MAX_AMOUNT.toString(),
    );
    expect(sqliteTransactionAmountSchema.safeParse('0').success).toBe(false);
    expect(sqliteTransactionAmountSchema.safeParse('-1').success).toBe(false);
    expect(
      sqliteTransactionAmountSchema.safeParse((SQLITE_SAFE_MAX_AMOUNT + 1n).toString()).success,
    ).toBe(false);
  });
});

describe('explicit bigint conversions', () => {
  it('converts valid minor units to and from bigint', () => {
    expect(minorUnitsToBigInt('0')).toBe(0n);
    expect(minorUnitsToBigInt(PG_BIGINT_MAX.toString())).toBe(PG_BIGINT_MAX);
    expect(minorUnitsToBigInt(PG_BIGINT_MIN.toString())).toBe(PG_BIGINT_MIN);

    expect(bigIntToMinorUnits(0n)).toBe('0');
    expect(bigIntToMinorUnits(PG_BIGINT_MAX)).toBe(PG_BIGINT_MAX.toString());
    expect(bigIntToMinorUnits(PG_BIGINT_MIN)).toBe(PG_BIGINT_MIN.toString());

    expect(() => minorUnitsToBigInt('-0')).toThrow();
    expect(() => bigIntToMinorUnits(PG_BIGINT_MAX + 1n)).toThrow(RangeError);
    expect(() => bigIntToMinorUnits(PG_BIGINT_MIN - 1n)).toThrow(RangeError);
  });

  it('converts valid transaction amounts to and from bigint', () => {
    expect(transactionAmountToBigInt('1')).toBe(1n);
    expect(transactionAmountToBigInt(PG_BIGINT_MAX.toString())).toBe(PG_BIGINT_MAX);

    expect(bigIntToTransactionAmount(1n)).toBe('1');
    expect(bigIntToTransactionAmount(PG_BIGINT_MAX)).toBe(PG_BIGINT_MAX.toString());

    expect(() => transactionAmountToBigInt('0')).toThrow();
    expect(() => transactionAmountToBigInt('-1')).toThrow();
    expect(() => bigIntToTransactionAmount(0n)).toThrow(RangeError);
    expect(() => bigIntToTransactionAmount(-1n)).toThrow(RangeError);
    expect(() => bigIntToTransactionAmount(PG_BIGINT_MAX + 1n)).toThrow(RangeError);
  });

  it('rejects non-bigint inputs with TypeError in bigIntToMinorUnits and bigIntToTransactionAmount', () => {
    const nonBigIntCases: ReadonlyArray<{
      readonly value: unknown;
      readonly expectedType: string;
      readonly forbiddenLeak?: string;
    }> = [
      { value: 1500.75, expectedType: 'number', forbiddenLeak: '1500.75' },
      { value: 1500, expectedType: 'number', forbiddenLeak: '1500' },
      { value: Number.NaN, expectedType: 'number', forbiddenLeak: 'NaN' },
      { value: '1500', expectedType: 'string', forbiddenLeak: '1500' },
      { value: null, expectedType: 'null' },
      { value: undefined, expectedType: 'undefined' },
    ];

    for (const { value, expectedType, forbiddenLeak } of nonBigIntCases) {
      for (const fn of [
        () => bigIntToMinorUnits(value as bigint),
        () => bigIntToTransactionAmount(value as bigint),
      ]) {
        let caught: unknown;
        try {
          fn();
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(TypeError);
        const message = (caught as Error).message;
        expect(message).toContain(expectedType);
        if (forbiddenLeak !== undefined) {
          expect(message).not.toContain(forbiddenLeak);
        }
      }
    }
  });
});
