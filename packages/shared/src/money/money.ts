import { CURRENCIES, type CurrencyConfig } from '../constants/currencies.js';
import { assertBigInt } from '../internal/assert-bigint.js';
import { PG_BIGINT_MAX } from '../schemas/money.js';
import type { CurrencyCode } from '../types/index.js';
import { MoneyError } from './errors.js';

export interface Money {
  readonly amount: bigint;
  readonly currency: CurrencyCode;
}

export interface FormatMoneyOptions {
  readonly includeSymbol?: boolean;
}

const PLAIN_INTEGER_RE = /^(?:0|[1-9]\d*)$/;

const MAX_INPUT_LENGTH: Readonly<Record<CurrencyCode, number>> = {
  // Longest valid IDR string: "9.223.372.036.854.775.807" (25 chars)
  IDR: 25,
  // Longest valid USD string: "92,233,720,368,547,758.07" (25 chars)
  USD: 25,
};

function getCurrencyConfig(currency: CurrencyCode): CurrencyConfig {
  if (!Object.hasOwn(CURRENCIES, currency)) {
    throw new MoneyError(`Unsupported currency: ${String(currency)}`);
  }
  return CURRENCIES[currency];
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isValidIntegerPart(part: string, thousandsSeparator: string): boolean {
  if (PLAIN_INTEGER_RE.test(part)) {
    return true;
  }
  const sep = escapeRegExp(thousandsSeparator);
  const groupedRe = new RegExp(`^[1-9]\\d{0,2}(?:${sep}\\d{3})+$`);
  return groupedRe.test(part);
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new MoneyError(`Currency mismatch: cannot operate on ${a.currency} and ${b.currency}`);
  }
}

function assertMoneyBigInt(value: unknown): asserts value is bigint {
  assertBigInt(value, (message) => new MoneyError(message));
}

export function createMoney(amount: bigint, currency: CurrencyCode): Money {
  assertMoneyBigInt(amount);
  getCurrencyConfig(currency);
  return { amount, currency };
}

/**
 * Parse a non-negative user-entered amount string into minor units (bigint)
 * strictly according to the currency's thousands/decimal separators and decimal places.
 */
export function parseMoney(input: string, currency: CurrencyCode): Money {
  const config = getCurrencyConfig(currency);

  if (typeof input !== 'string' || input.length === 0) {
    throw new MoneyError('Amount input must be a non-empty string');
  }

  if (input.length > MAX_INPUT_LENGTH[currency]) {
    throw new MoneyError(`Amount input exceeds maximum length for ${currency}`);
  }

  const { decimals, thousandsSeparator, decimalSeparator } = config;

  if (decimals === 0) {
    if (input.includes(decimalSeparator)) {
      throw new MoneyError(`Currency ${currency} does not allow decimal values: "${input}"`);
    }
    if (!isValidIntegerPart(input, thousandsSeparator)) {
      throw new MoneyError(`Invalid ${currency} amount: "${input}"`);
    }
    const digits = input.replaceAll(thousandsSeparator, '');
    const amount = BigInt(digits);
    if (amount > PG_BIGINT_MAX) {
      throw new MoneyError(`Amount exceeds Postgres bigint maximum: "${input}"`);
    }
    return { amount, currency };
  }

  const parts = input.split(decimalSeparator);
  if (parts.length > 2) {
    throw new MoneyError(`Invalid ${currency} amount (multiple decimal separators): "${input}"`);
  }

  const [intPart, fracPart] = parts;
  if (intPart === undefined || !isValidIntegerPart(intPart, thousandsSeparator)) {
    throw new MoneyError(`Invalid ${currency} amount: "${input}"`);
  }

  let normalizedFrac = '0'.repeat(decimals);
  if (fracPart !== undefined) {
    const fracRe = new RegExp(`^\\d{1,${decimals}}$`);
    if (!fracRe.test(fracPart)) {
      throw new MoneyError(
        `Invalid ${currency} fractional digits (expected 1-${decimals} digits): "${input}"`,
      );
    }
    normalizedFrac = fracPart.padEnd(decimals, '0');
  }

  const intDigits = intPart.replaceAll(thousandsSeparator, '');
  const amount = BigInt(`${intDigits}${normalizedFrac}`);
  if (amount > PG_BIGINT_MAX) {
    throw new MoneyError(`Amount exceeds Postgres bigint maximum: "${input}"`);
  }

  return { amount, currency };
}

/**
 * Format a Money value (including negative values) using pure string manipulation
 * so precision and output are identical across Node and Hermes.
 */
export function formatMoney(value: Money, options?: FormatMoneyOptions): string {
  assertMoneyBigInt(value.amount);
  const config = getCurrencyConfig(value.currency);
  const includeSymbol = options?.includeSymbol ?? true;

  const isNegative = value.amount < 0n;
  const absStr = (isNegative ? -value.amount : value.amount).toString();

  let intPart: string;
  let fracPart = '';

  if (config.decimals === 0) {
    intPart = absStr;
  } else {
    const padded = absStr.padStart(config.decimals + 1, '0');
    intPart = padded.slice(0, -config.decimals);
    fracPart = padded.slice(-config.decimals);
  }

  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, config.thousandsSeparator);
  const formattedNumber = fracPart
    ? `${groupedInt}${config.decimalSeparator}${fracPart}`
    : groupedInt;
  const sign = isNegative ? '-' : '';
  const symbol = includeSymbol ? config.symbol : '';

  return `${sign}${symbol}${formattedNumber}`;
}

export function addMoney(a: Money, b: Money): Money {
  assertMoneyBigInt(a.amount);
  assertMoneyBigInt(b.amount);
  getCurrencyConfig(a.currency);
  assertSameCurrency(a, b);
  return { amount: a.amount + b.amount, currency: a.currency };
}

export function subtractMoney(a: Money, b: Money): Money {
  assertMoneyBigInt(a.amount);
  assertMoneyBigInt(b.amount);
  getCurrencyConfig(a.currency);
  assertSameCurrency(a, b);
  return { amount: a.amount - b.amount, currency: a.currency };
}

export function compareMoney(a: Money, b: Money): -1 | 0 | 1 {
  assertMoneyBigInt(a.amount);
  assertMoneyBigInt(b.amount);
  getCurrencyConfig(a.currency);
  assertSameCurrency(a, b);
  if (a.amount < b.amount) {
    return -1;
  }
  if (a.amount > b.amount) {
    return 1;
  }
  return 0;
}
