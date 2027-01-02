import { z } from 'zod';
import { assertBigInt } from '../internal/assert-bigint.js';

/** Postgres signed 64-bit integer (bigint) lower bound: -2^63 */
export const PG_BIGINT_MIN = -9223372036854775808n;

/** Postgres signed 64-bit integer (bigint) upper bound: 2^63 - 1 */
export const PG_BIGINT_MAX = 9223372036854775807n;

/**
 * SQLite / expo-sqlite JS safe integer bounds: ±(2^53 - 1).
 * expo-sqlite returns SQLite INTEGER values as JS `number`, which is exact only within this range.
 */
export const SQLITE_SAFE_MIN_AMOUNT = BigInt(Number.MIN_SAFE_INTEGER);
export const SQLITE_SAFE_MAX_AMOUNT = BigInt(Number.MAX_SAFE_INTEGER);

const CANONICAL_SIGNED_INT_RE = /^(?:0|-?[1-9]\d{0,18})$/;
const CANONICAL_POSITIVE_INT_RE = /^[1-9]\d{0,18}$/;

export const minorUnitsSchema = z
  .string()
  .regex(
    CANONICAL_SIGNED_INT_RE,
    'Minor units must be a canonical integer string (no leading zeros, plus sign, spaces, or -0)',
  )
  .refine(
    (value) => {
      if (!CANONICAL_SIGNED_INT_RE.test(value)) {
        return true;
      }
      const parsed = BigInt(value);
      return parsed >= PG_BIGINT_MIN && parsed <= PG_BIGINT_MAX;
    },
    { message: 'Minor units out of Postgres bigint range' },
  );

export const transactionAmountSchema = z
  .string()
  .regex(
    CANONICAL_POSITIVE_INT_RE,
    'Transaction amount must be a positive canonical integer string',
  )
  .refine(
    (value) => {
      if (!CANONICAL_POSITIVE_INT_RE.test(value)) {
        return true;
      }
      const parsed = BigInt(value);
      return parsed > 0n && parsed <= PG_BIGINT_MAX;
    },
    { message: 'Transaction amount out of Postgres bigint range' },
  );

export const sqliteMinorUnitsSchema = minorUnitsSchema.refine(
  (value) => {
    if (!CANONICAL_SIGNED_INT_RE.test(value)) {
      return true;
    }
    const parsed = BigInt(value);
    return parsed >= SQLITE_SAFE_MIN_AMOUNT && parsed <= SQLITE_SAFE_MAX_AMOUNT;
  },
  { message: 'Minor units out of SQLite JS safe integer range' },
);

export const sqliteTransactionAmountSchema = transactionAmountSchema.refine(
  (value) => {
    if (!CANONICAL_POSITIVE_INT_RE.test(value)) {
      return true;
    }
    const parsed = BigInt(value);
    return parsed > 0n && parsed <= SQLITE_SAFE_MAX_AMOUNT;
  },
  { message: 'Transaction amount out of SQLite JS safe integer range' },
);

export function minorUnitsToBigInt(value: string): bigint {
  const valid = minorUnitsSchema.parse(value);
  return BigInt(valid);
}

export function bigIntToMinorUnits(value: bigint): z.infer<typeof minorUnitsSchema> {
  assertBigInt(value, (message) => new TypeError(message));
  if (value < PG_BIGINT_MIN || value > PG_BIGINT_MAX) {
    throw new RangeError(`Value ${value.toString()} is outside Postgres bigint range`);
  }
  return value.toString();
}

export function transactionAmountToBigInt(value: string): bigint {
  const valid = transactionAmountSchema.parse(value);
  return BigInt(valid);
}

export function bigIntToTransactionAmount(value: bigint): z.infer<typeof transactionAmountSchema> {
  assertBigInt(value, (message) => new TypeError(message));
  if (value <= 0n || value > PG_BIGINT_MAX) {
    throw new RangeError(
      `Transaction amount ${value.toString()} must be positive and within Postgres bigint range`,
    );
  }
  return value.toString();
}
