import { sql } from 'drizzle-orm';
import { sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { describe, expect, it } from 'vitest';

import {
  moneyInteger,
  parseSqliteMoneyInteger,
  parseSqliteMoneySum,
  SQLITE_SAFE_MAX_AMOUNT,
  SQLITE_SAFE_MIN_AMOUNT,
  serializeSqliteMoneyInteger,
} from '../../src/db/columns/money';
import { createTestDb } from './test-db';

const ledgerEntries = sqliteTable('ledger_entries', {
  id: text('id').primaryKey(),
  amount: moneyInteger('amount').notNull(),
});

function expectThrowsWithoutLeak(
  fn: () => unknown,
  errorClass: ErrorConstructor | TypeErrorConstructor | RangeErrorConstructor,
  forbiddenLeak?: string,
): void {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(errorClass);
  if (forbiddenLeak !== undefined) {
    expect((caught as Error).message).not.toContain(forbiddenLeak);
  }
}

describe('SQLite moneyInteger column and SUM boundary', () => {
  it('round-trips 0, negative values, and safe integer bounds through real SQLite', () => {
    const { sqlite, db } = createTestDb();
    try {
      sqlite.exec(
        'CREATE TABLE ledger_entries (id TEXT PRIMARY KEY NOT NULL, amount INTEGER NOT NULL);',
      );

      const cases: ReadonlyArray<{ id: string; amount: bigint }> = [
        { id: 'zero', amount: 0n },
        { id: 'neg', amount: -1500n },
        { id: 'pos', amount: 250000n },
        { id: 'max', amount: SQLITE_SAFE_MAX_AMOUNT },
        { id: 'min', amount: SQLITE_SAFE_MIN_AMOUNT },
      ];

      for (const entry of cases) {
        db.insert(ledgerEntries).values(entry).run();
      }

      const rows = db.select().from(ledgerEntries).all();
      const byId = new Map(rows.map((r) => [r.id, r.amount]));

      for (const entry of cases) {
        expect(byId.get(entry.id)).toBe(entry.amount);
        expect(typeof byId.get(entry.id)).toBe('bigint');
      }
    } finally {
      sqlite.close();
    }
  });

  it('rejects writes outside safe integer bounds and non-bigint inputs without leaking values', () => {
    expectThrowsWithoutLeak(
      () => serializeSqliteMoneyInteger(SQLITE_SAFE_MAX_AMOUNT + 1n),
      RangeError,
      (SQLITE_SAFE_MAX_AMOUNT + 1n).toString(),
    );
    expectThrowsWithoutLeak(
      () => serializeSqliteMoneyInteger(SQLITE_SAFE_MIN_AMOUNT - 1n),
      RangeError,
      (SQLITE_SAFE_MIN_AMOUNT - 1n).toString(),
    );

    for (const [bad, leak] of [
      [1500, '1500'],
      [1500.75, '1500.75'],
      ['1500', '1500'],
      [null, undefined],
      [undefined, undefined],
    ] as const) {
      expectThrowsWithoutLeak(
        () => serializeSqliteMoneyInteger(bad as unknown as bigint),
        TypeError,
        leak,
      );
    }
  });

  it('rejects floats, strings, unsafe integers, and non-numbers on read without leaking values', () => {
    expectThrowsWithoutLeak(() => parseSqliteMoneyInteger(1500.75), RangeError, '1500.75');
    expectThrowsWithoutLeak(() => parseSqliteMoneyInteger(Number.NaN), RangeError, 'NaN');
    expectThrowsWithoutLeak(
      () => parseSqliteMoneyInteger(Number.POSITIVE_INFINITY),
      RangeError,
      'Infinity',
    );
    expectThrowsWithoutLeak(
      () => parseSqliteMoneyInteger(Number.MAX_SAFE_INTEGER + 1),
      RangeError,
      String(Number.MAX_SAFE_INTEGER + 1),
    );
    expectThrowsWithoutLeak(
      () => parseSqliteMoneyInteger(Number.MIN_SAFE_INTEGER - 1),
      RangeError,
      String(Number.MIN_SAFE_INTEGER - 1),
    );

    for (const [bad, leak] of [
      ['1500', '1500'],
      [null, undefined],
      [undefined, undefined],
    ] as const) {
      expectThrowsWithoutLeak(() => parseSqliteMoneyInteger(bad), TypeError, leak);
    }
  });

  it('rejects corrupted SQLite rows (float, text, or > MAX_SAFE_INTEGER) when read via Drizzle', () => {
    const { sqlite, db } = createTestDb();
    try {
      sqlite.exec('CREATE TABLE ledger_entries (id TEXT PRIMARY KEY NOT NULL, amount);');

      sqlite.prepare('INSERT INTO ledger_entries (id, amount) VALUES (?, ?)').run('float', 1500.75);
      expectThrowsWithoutLeak(
        () => db.select().from(ledgerEntries).where(sql`id = 'float'`).all(),
        RangeError,
        '1500.75',
      );

      sqlite.prepare('INSERT INTO ledger_entries (id, amount) VALUES (?, ?)').run('str', '1500');
      expectThrowsWithoutLeak(
        () => db.select().from(ledgerEntries).where(sql`id = 'str'`).all(),
        TypeError,
        '1500',
      );

      // SQLite stores exact 64-bit integer 2^53, which driver returns as unsafe JS number
      sqlite.exec("INSERT INTO ledger_entries (id, amount) VALUES ('unsafe', 9007199254740992);");
      expectThrowsWithoutLeak(
        () => db.select().from(ledgerEntries).where(sql`id = 'unsafe'`).all(),
        RangeError,
        '9007199254740992',
      );
    } finally {
      sqlite.close();
    }
  });

  it('parses SQLite SUM results accurately and throws when SUM exceeds safe integer bounds', () => {
    const { sqlite } = createTestDb();
    try {
      sqlite.exec(
        'CREATE TABLE ledger_entries (id TEXT PRIMARY KEY NOT NULL, amount INTEGER NOT NULL);',
      );

      // Empty table -> SUM is null -> 0n
      const emptySum = sqlite.prepare('SELECT SUM(amount) as total FROM ledger_entries').get() as {
        total: unknown;
      };
      expect(parseSqliteMoneySum(emptySum.total)).toBe(0n);

      // Normal positive + negative sum
      sqlite.prepare('INSERT INTO ledger_entries (id, amount) VALUES (?, ?)').run('a', 5000);
      sqlite.prepare('INSERT INTO ledger_entries (id, amount) VALUES (?, ?)').run('b', -1500);
      const normalSum = sqlite.prepare('SELECT SUM(amount) as total FROM ledger_entries').get() as {
        total: unknown;
      };
      expect(parseSqliteMoneySum(normalSum.total)).toBe(3500n);

      // Overflow above Number.MAX_SAFE_INTEGER
      sqlite.exec('DELETE FROM ledger_entries;');
      sqlite
        .prepare('INSERT INTO ledger_entries (id, amount) VALUES (?, ?)')
        .run('m1', Number.MAX_SAFE_INTEGER);
      sqlite.prepare('INSERT INTO ledger_entries (id, amount) VALUES (?, ?)').run('m2', 1);
      const overflowSum = sqlite
        .prepare('SELECT SUM(amount) as total FROM ledger_entries')
        .get() as { total: unknown };
      expectThrowsWithoutLeak(() => parseSqliteMoneySum(overflowSum.total), RangeError);

      // Underflow below Number.MIN_SAFE_INTEGER
      sqlite.exec('DELETE FROM ledger_entries;');
      sqlite
        .prepare('INSERT INTO ledger_entries (id, amount) VALUES (?, ?)')
        .run('n1', Number.MIN_SAFE_INTEGER);
      sqlite.prepare('INSERT INTO ledger_entries (id, amount) VALUES (?, ?)').run('n2', -1);
      const underflowSum = sqlite
        .prepare('SELECT SUM(amount) as total FROM ledger_entries')
        .get() as { total: unknown };
      expectThrowsWithoutLeak(() => parseSqliteMoneySum(underflowSum.total), RangeError);
    } finally {
      sqlite.close();
    }
  });
});
