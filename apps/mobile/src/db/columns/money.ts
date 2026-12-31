import { customType } from 'drizzle-orm/sqlite-core';

/**
 * expo-sqlite returns SQLite INTEGER values as JS `number`, which is exact only
 * within [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER] (±(2^53 - 1)).
 */
export const SQLITE_SAFE_MIN_AMOUNT = BigInt(Number.MIN_SAFE_INTEGER);
export const SQLITE_SAFE_MAX_AMOUNT = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Validate and serialize a TypeScript `bigint` minor-unit amount for SQLite INTEGER storage.
 * Rejects non-bigint values and values outside JS safe integer bounds without leaking the value.
 */
export function serializeSqliteMoneyInteger(value: bigint): number {
  if (typeof value !== 'bigint') {
    const received = value === null ? 'null' : typeof value;
    throw new TypeError(`Expected bigint for SQLite money column, received ${received}`);
  }
  if (value < SQLITE_SAFE_MIN_AMOUNT || value > SQLITE_SAFE_MAX_AMOUNT) {
    throw new RangeError('SQLite money amount is outside JS safe integer bounds');
  }
  return Number(value);
}

/**
 * Validate and deserialize a SQLite INTEGER driver value into a TypeScript `bigint`.
 * Accepts only safe integer JS `number` values; rejects floats, strings, nulls, and unsafe integers
 * without rounding or leaking the value in error messages.
 */
export function parseSqliteMoneyInteger(value: unknown): bigint {
  if (typeof value !== 'number') {
    const received = value === null ? 'null' : typeof value;
    throw new TypeError(
      `Expected safe integer number from SQLite money column, received ${received}`,
    );
  }
  if (!Number.isSafeInteger(value)) {
    throw new RangeError('SQLite money value is not a safe integer');
  }
  return BigInt(value);
}

/**
 * Validate and parse a SQLite `SUM(...)` aggregate result into a TypeScript `bigint`.
 * SQL `SUM` returns `null` for an empty result set, which maps to `0n`.
 * Non-null values must be safe integer JS numbers (overflows beyond 2^53 - 1 throw RangeError).
 */
export function parseSqliteMoneySum(value: unknown): bigint {
  if (value === null) {
    return 0n;
  }
  return parseSqliteMoneyInteger(value);
}

/**
 * Reusable Drizzle column type for integer minor-unit money amounts in SQLite.
 */
export const moneyInteger = customType<{ data: bigint; driverData: number }>({
  dataType() {
    return 'integer';
  },
  toDriver(value: bigint): number {
    return serializeSqliteMoneyInteger(value);
  },
  fromDriver(value: unknown): bigint {
    return parseSqliteMoneyInteger(value);
  },
});
