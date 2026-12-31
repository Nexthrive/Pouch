import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { SQLITE_SAFE_MAX_AMOUNT, SQLITE_SAFE_MIN_AMOUNT } from '../../src/db/columns/money';
import { runMigrations } from '../../src/db/migrate';
import { accounts, settings } from '../../src/db/schema';
import { loadRealMigrations, loadRealMigrationsUpTo } from './migration-helpers';
import { createTestDb } from './test-db';

const card1Migrations = loadRealMigrationsUpTo('0000_init_settings');
const allMigrations = loadRealMigrations();

describe('accounts table migration and constraints', () => {
  it('upgrades a Card 1 database containing settings without losing existing data', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, card1Migrations);
      db.insert(settings)
        .values({
          id: 1,
          defaultCurrency: 'USD',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        })
        .run();

      runMigrations(db, allMigrations);

      const settingsRows = db.select().from(settings).all();
      expect(settingsRows).toEqual([
        {
          id: 1,
          defaultCurrency: 'USD',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        },
      ]);

      db.insert(accounts)
        .values({
          id: '00000000-0000-4000-8000-000000000001',
          name: 'Cash',
          type: 'cash',
          currency: 'IDR',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        })
        .run();

      const accountRows = db.select().from(accounts).all();
      expect(accountRows).toEqual([
        {
          id: '00000000-0000-4000-8000-000000000001',
          name: 'Cash',
          type: 'cash',
          currency: 'IDR',
          initialBalance: 0n,
          archivedAt: null,
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        },
      ]);
    } finally {
      sqlite.close();
    }
  });

  it('stores and reads back initial_balance at safe integer bounds accurately', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, allMigrations);

      const cases: ReadonlyArray<{ id: string; balance: bigint }> = [
        { id: '00000000-0000-4000-8000-000000000010', balance: 0n },
        { id: '00000000-0000-4000-8000-000000000011', balance: -250000n },
        { id: '00000000-0000-4000-8000-000000000012', balance: SQLITE_SAFE_MAX_AMOUNT },
        { id: '00000000-0000-4000-8000-000000000013', balance: SQLITE_SAFE_MIN_AMOUNT },
      ];

      for (const { id, balance } of cases) {
        db.insert(accounts)
          .values({
            id,
            name: 'Wallet',
            type: 'credit',
            currency: 'IDR',
            initialBalance: balance,
            createdAt: 1700000000000,
            updatedAt: 1700000000000,
          })
          .run();

        const [row] = db.select().from(accounts).where(eq(accounts.id, id)).all();
        expect(row?.initialBalance).toBe(balance);
        expect(typeof row?.initialBalance).toBe('bigint');
      }
    } finally {
      sqlite.close();
    }
  });

  it('enforces all CHECK constraints directly in SQLite via raw SQL', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, allMigrations);

      const insertRaw = sqlite.prepare(`
        INSERT INTO accounts (id, name, type, currency, initial_balance, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      expect(() =>
        insertRaw.run('id-1', 'Wallet', 'crypto', 'IDR', 0, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: accounts_type_check/);

      expect(() =>
        insertRaw.run('id-2', 'Wallet', 'cash', 'EUR', 0, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: accounts_currency_check/);

      expect(() =>
        insertRaw.run('id-3', '', 'cash', 'IDR', 0, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: accounts_name_check/);

      expect(() =>
        insertRaw.run('id-4', '   ', 'cash', 'IDR', 0, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: accounts_name_check/);

      expect(() =>
        insertRaw.run('id-5', 'a'.repeat(51), 'cash', 'IDR', 0, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: accounts_name_check/);

      expect(() =>
        insertRaw.run('id-6a', 'Wallet', 'cash', 'IDR', 'abc', 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: accounts_initial_balance_check/);
      expect(() =>
        insertRaw.run('id-6b', 'Wallet', 'cash', 'IDR', '1500.75', 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: accounts_initial_balance_check/);

      expect(() =>
        insertRaw.run('id-7', 'Wallet', 'cash', 'IDR', 1500.75, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: accounts_initial_balance_check/);

      expect(() =>
        sqlite.exec(`
          INSERT INTO accounts (id, name, type, currency, initial_balance, created_at, updated_at)
          VALUES ('id-8', 'Wallet', 'cash', 'IDR', 9007199254740992, 1700000000000, 1700000000000);
        `),
      ).toThrow(/CHECK constraint failed: accounts_initial_balance_check/);

      expect(() =>
        sqlite.exec(`
          INSERT INTO accounts (id, name, type, currency, initial_balance, created_at, updated_at)
          VALUES ('id-9', 'Wallet', 'cash', 'IDR', -9007199254740992, 1700000000000, 1700000000000);
        `),
      ).toThrow(/CHECK constraint failed: accounts_initial_balance_check/);
    } finally {
      sqlite.close();
    }
  });
});
