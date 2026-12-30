import { describe, expect, it } from 'vitest';
import {
  addMoney,
  CURRENCIES,
  type CurrencyCode,
  compareMoney,
  createMoney,
  formatMoney,
  MoneyError,
  PG_BIGINT_MAX,
  PG_BIGINT_MIN,
  parseMoney,
  subtractMoney,
} from '../src/index.js';

describe('CURRENCIES constants', () => {
  it('defines only IDR (0 decimals) and USD (2 decimals)', () => {
    expect(Object.keys(CURRENCIES)).toEqual(['IDR', 'USD']);
    expect(CURRENCIES.IDR).toEqual({
      code: 'IDR',
      decimals: 0,
      symbol: 'Rp',
      thousandsSeparator: '.',
      decimalSeparator: ',',
    });
    expect(CURRENCIES.USD).toEqual({
      code: 'USD',
      decimals: 2,
      symbol: '$',
      thousandsSeparator: ',',
      decimalSeparator: '.',
    });
  });
});

describe('parseMoney', () => {
  describe('IDR (0 decimals, "." thousands, "," decimal)', () => {
    it('parses zero and plain integer strings', () => {
      expect(parseMoney('0', 'IDR')).toEqual({ amount: 0n, currency: 'IDR' });
      expect(parseMoney('1500', 'IDR')).toEqual({ amount: 1500n, currency: 'IDR' });
      expect(parseMoney('1000000', 'IDR')).toEqual({ amount: 1000000n, currency: 'IDR' });
    });

    it('parses valid dot thousands grouping', () => {
      expect(parseMoney('1.500', 'IDR')).toEqual({ amount: 1500n, currency: 'IDR' });
      expect(parseMoney('12.345.678', 'IDR')).toEqual({ amount: 12345678n, currency: 'IDR' });
    });

    it('parses values above Number.MAX_SAFE_INTEGER and up to PG_BIGINT_MAX', () => {
      expect(parseMoney('9007199254740993', 'IDR')).toEqual({
        amount: 9007199254740993n,
        currency: 'IDR',
      });
      expect(parseMoney('9.223.372.036.854.775.807', 'IDR')).toEqual({
        amount: PG_BIGINT_MAX,
        currency: 'IDR',
      });
      expect(parseMoney('9223372036854775807', 'IDR')).toEqual({
        amount: PG_BIGINT_MAX,
        currency: 'IDR',
      });
    });

    it('rejects one above PG_BIGINT_MAX', () => {
      expect(() => parseMoney('9223372036854775808', 'IDR')).toThrow(MoneyError);
      expect(() => parseMoney('9.223.372.036.854.775.808', 'IDR')).toThrow(MoneyError);
    });

    it('rejects decimals in IDR', () => {
      for (const input of ['100,0', '100,00', '100,50', '1.500,00', '0,5', ',5']) {
        expect(() => parseMoney(input, 'IDR')).toThrow(MoneyError);
      }
    });

    it('rejects invalid thousands grouping in IDR', () => {
      for (const input of ['1.5', '1.50', '15.00', '1.5000', '0.000', '.500', '1..500', '1.500.']) {
        expect(() => parseMoney(input, 'IDR')).toThrow(MoneyError);
      }
    });
  });

  describe('USD (2 decimals, "," thousands, "." decimal)', () => {
    it('parses 0, 1, and 2 decimal places', () => {
      expect(parseMoney('0', 'USD')).toEqual({ amount: 0n, currency: 'USD' });
      expect(parseMoney('0.0', 'USD')).toEqual({ amount: 0n, currency: 'USD' });
      expect(parseMoney('0.00', 'USD')).toEqual({ amount: 0n, currency: 'USD' });
      expect(parseMoney('10', 'USD')).toEqual({ amount: 1000n, currency: 'USD' });
      expect(parseMoney('10.5', 'USD')).toEqual({ amount: 1050n, currency: 'USD' });
      expect(parseMoney('10.50', 'USD')).toEqual({ amount: 1050n, currency: 'USD' });
      expect(parseMoney('0.05', 'USD')).toEqual({ amount: 5n, currency: 'USD' });
      expect(parseMoney('1,500.25', 'USD')).toEqual({ amount: 150025n, currency: 'USD' });
      expect(parseMoney('1,500', 'USD')).toEqual({ amount: 150000n, currency: 'USD' });
    });

    it('parses values above Number.MAX_SAFE_INTEGER and up to PG_BIGINT_MAX', () => {
      expect(parseMoney('90071992547409.93', 'USD')).toEqual({
        amount: 9007199254740993n,
        currency: 'USD',
      });
      expect(parseMoney('92,233,720,368,547,758.07', 'USD')).toEqual({
        amount: PG_BIGINT_MAX,
        currency: 'USD',
      });
    });

    it('rejects one above PG_BIGINT_MAX', () => {
      expect(() => parseMoney('92,233,720,368,547,758.08', 'USD')).toThrow(MoneyError);
    });

    it('rejects 3+ decimal places and malformed decimals in USD', () => {
      for (const input of ['10.123', '0.001', '1.500', '10.', '.50', '1.2.3']) {
        expect(() => parseMoney(input, 'USD')).toThrow(MoneyError);
      }
    });

    it('rejects invalid thousands grouping in USD', () => {
      for (const input of ['1,5', '1,50', '1,5000', '0,000', ',500', '1,,500', '1,500,']) {
        expect(() => parseMoney(input, 'USD')).toThrow(MoneyError);
      }
    });
  });

  describe('common invalid inputs', () => {
    const invalidInputs = [
      '',
      ' ',
      ' 100',
      '100 ',
      '-1',
      '-0',
      '-100',
      '+100',
      '+0',
      '00',
      '01',
      '1e5',
      '1E5',
      '1e+5',
      '1e-2',
      'abc',
      '100a',
      'Rp1.500',
      '$10.00',
      'NaN',
      'Infinity',
    ];

    it('rejects all invalid inputs for both IDR and USD', () => {
      for (const input of invalidInputs) {
        expect(() => parseMoney(input, 'IDR'), `IDR: "${input}"`).toThrow(MoneyError);
        expect(() => parseMoney(input, 'USD'), `USD: "${input}"`).toThrow(MoneyError);
      }
    });

    it('rejects oversized inputs before BigInt without echoing the input', () => {
      const oversized = `1${'0'.repeat(1000)}`;
      for (const currency of ['IDR', 'USD'] as const) {
        let caught: unknown;
        try {
          parseMoney(oversized, currency);
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(MoneyError);
        expect((caught as Error).message).not.toContain(oversized);
      }
    });

    it('rejects unsupported runtime currencies including Object.prototype keys', () => {
      for (const badCurrency of ['EUR', 'toString', 'constructor'] as unknown as CurrencyCode[]) {
        expect(() => createMoney(100n, badCurrency)).toThrow(MoneyError);
        expect(() => parseMoney('100', badCurrency)).toThrow(MoneyError);
        expect(() => formatMoney({ amount: 100n, currency: badCurrency })).toThrow(MoneyError);
      }
    });
  });
});

describe('formatMoney', () => {
  it('formats zero, positive, and negative IDR values', () => {
    expect(formatMoney(createMoney(0n, 'IDR'))).toBe('Rp0');
    expect(formatMoney(createMoney(1500n, 'IDR'))).toBe('Rp1.500');
    expect(formatMoney(createMoney(-1500n, 'IDR'))).toBe('-Rp1.500');
    expect(formatMoney(createMoney(1500n, 'IDR'), { includeSymbol: false })).toBe('1.500');
    expect(formatMoney(createMoney(-1500n, 'IDR'), { includeSymbol: false })).toBe('-1.500');
  });

  it('formats zero, positive, and negative USD values', () => {
    expect(formatMoney(createMoney(0n, 'USD'))).toBe('$0.00');
    expect(formatMoney(createMoney(5n, 'USD'))).toBe('$0.05');
    expect(formatMoney(createMoney(-5n, 'USD'))).toBe('-$0.05');
    expect(formatMoney(createMoney(150025n, 'USD'))).toBe('$1,500.25');
    expect(formatMoney(createMoney(-150025n, 'USD'))).toBe('-$1,500.25');
    expect(formatMoney(createMoney(150025n, 'USD'), { includeSymbol: false })).toBe('1,500.25');
    expect(formatMoney(createMoney(-150025n, 'USD'), { includeSymbol: false })).toBe('-1,500.25');
  });

  it('formats values above Number.MAX_SAFE_INTEGER and Postgres bigint bounds without precision loss', () => {
    expect(formatMoney(createMoney(9007199254740993n, 'IDR'))).toBe('Rp9.007.199.254.740.993');
    expect(formatMoney(createMoney(PG_BIGINT_MAX, 'IDR'))).toBe('Rp9.223.372.036.854.775.807');
    expect(formatMoney(createMoney(PG_BIGINT_MIN, 'IDR'))).toBe('-Rp9.223.372.036.854.775.808');
    expect(formatMoney(createMoney(PG_BIGINT_MAX, 'USD'))).toBe('$92,233,720,368,547,758.07');
    expect(formatMoney(createMoney(PG_BIGINT_MIN, 'USD'))).toBe('-$92,233,720,368,547,758.08');
  });

  it('round-trips parseMoney -> formatMoney (without symbol) -> parseMoney', () => {
    const idrCases = ['0', '50', '1.500', '12.345.678', '9.223.372.036.854.775.807'];
    for (const raw of idrCases) {
      const parsed = parseMoney(raw, 'IDR');
      const formatted = formatMoney(parsed, { includeSymbol: false });
      expect(formatted).toBe(raw);
      expect(parseMoney(formatted, 'IDR')).toEqual(parsed);
    }

    const usdCases = ['0.00', '0.05', '10.50', '1,500.25', '92,233,720,368,547,758.07'];
    for (const raw of usdCases) {
      const parsed = parseMoney(raw, 'USD');
      const formatted = formatMoney(parsed, { includeSymbol: false });
      expect(formatted).toBe(raw);
      expect(parseMoney(formatted, 'USD')).toEqual(parsed);
    }
  });
});

describe('money arithmetic and comparison', () => {
  it('adds and subtracts signed bigint values, allowing zero and negative results', () => {
    const a = createMoney(1000n, 'IDR');
    const b = createMoney(2500n, 'IDR');

    expect(addMoney(a, b)).toEqual({ amount: 3500n, currency: 'IDR' });
    expect(subtractMoney(b, a)).toEqual({ amount: 1500n, currency: 'IDR' });
    expect(subtractMoney(a, a)).toEqual({ amount: 0n, currency: 'IDR' });
    expect(subtractMoney(a, b)).toEqual({ amount: -1500n, currency: 'IDR' });
    expect(addMoney(createMoney(-500n, 'USD'), createMoney(200n, 'USD'))).toEqual({
      amount: -300n,
      currency: 'USD',
    });
  });

  it('compares values accurately including negatives and large bigints', () => {
    expect(compareMoney(createMoney(-10n, 'IDR'), createMoney(0n, 'IDR'))).toBe(-1);
    expect(compareMoney(createMoney(0n, 'IDR'), createMoney(0n, 'IDR'))).toBe(0);
    expect(compareMoney(createMoney(PG_BIGINT_MAX, 'IDR'), createMoney(PG_BIGINT_MIN, 'IDR'))).toBe(
      1,
    );
  });

  it('throws MoneyError when currencies do not match', () => {
    const idr = createMoney(1000n, 'IDR');
    const usd = createMoney(1000n, 'USD');

    expect(() => addMoney(idr, usd)).toThrow(MoneyError);
    expect(() => subtractMoney(idr, usd)).toThrow(MoneyError);
    expect(() => compareMoney(idr, usd)).toThrow(MoneyError);
  });
});

describe('runtime bigint enforcement for money functions', () => {
  const nonBigIntCases: ReadonlyArray<{
    readonly label: string;
    readonly value: unknown;
    readonly expectedType: string;
    readonly forbiddenLeak?: string;
  }> = [
    { label: 'float number', value: 1500.75, expectedType: 'number', forbiddenLeak: '1500.75' },
    { label: 'integer number', value: 1500, expectedType: 'number', forbiddenLeak: '1500' },
    { label: 'NaN', value: Number.NaN, expectedType: 'number', forbiddenLeak: 'NaN' },
    { label: 'numeric string', value: '1500', expectedType: 'string', forbiddenLeak: '1500' },
    { label: 'null', value: null, expectedType: 'null' },
    { label: 'undefined', value: undefined, expectedType: 'undefined' },
  ];

  function expectMoneyErrorWithType(
    fn: () => unknown,
    expectedType: string,
    forbiddenLeak?: string,
  ): void {
    let caught: unknown;
    try {
      fn();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MoneyError);
    const message = (caught as Error).message;
    expect(message).toContain(expectedType);
    if (forbiddenLeak !== undefined) {
      expect(message).not.toContain(forbiddenLeak);
    }
  }

  it('rejects non-bigint amounts in createMoney, formatMoney, addMoney, subtractMoney, and compareMoney', () => {
    const valid = createMoney(1000n, 'IDR');

    for (const { value, expectedType, forbiddenLeak } of nonBigIntCases) {
      const badMoney = { amount: value as bigint, currency: 'IDR' as const };

      expectMoneyErrorWithType(
        () => createMoney(value as bigint, 'IDR'),
        expectedType,
        forbiddenLeak,
      );
      expectMoneyErrorWithType(() => formatMoney(badMoney), expectedType, forbiddenLeak);

      // First operand invalid
      expectMoneyErrorWithType(() => addMoney(badMoney, valid), expectedType, forbiddenLeak);
      expectMoneyErrorWithType(() => subtractMoney(badMoney, valid), expectedType, forbiddenLeak);
      expectMoneyErrorWithType(() => compareMoney(badMoney, valid), expectedType, forbiddenLeak);

      // Second operand invalid only
      expectMoneyErrorWithType(() => addMoney(valid, badMoney), expectedType, forbiddenLeak);
      expectMoneyErrorWithType(() => subtractMoney(valid, badMoney), expectedType, forbiddenLeak);
      expectMoneyErrorWithType(() => compareMoney(valid, badMoney), expectedType, forbiddenLeak);
    }
  });
});
