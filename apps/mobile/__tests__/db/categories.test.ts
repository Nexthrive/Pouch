import { and, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';

import { runMigrations } from '../../src/db/migrate';
import { accounts, categories, settings } from '../../src/db/schema';
import { seedInitialData } from '../../src/db/seed';
import { resetClock, setClock } from '../../src/lib/clock';
import { resetUuidGenerator, setUuidGenerator } from '../../src/lib/uuid';
import { loadRealMigrations, loadRealMigrationsUpTo } from './migration-helpers';
import { createTestDb } from './test-db';

const card2Migrations = loadRealMigrationsUpTo('0001_add_accounts_table');
const allMigrations = loadRealMigrations();

const EXPECTED_EXPENSE_NAMES = [
  'Makan & Minum',
  'Transportasi',
  'Belanja',
  'Tagihan',
  'Langganan',
  'Cicilan',
  'Pendidikan',
  'Kesehatan',
  'Hiburan',
  'Lainnya',
];

const EXPECTED_INCOME_NAMES = ['Gaji', 'Uang Saku', 'Bonus', 'Hadiah', 'Lainnya'];

describe('categories table and default seeding', () => {
  afterEach(() => {
    resetClock();
    resetUuidGenerator();
  });

  it('seeds 1 settings row (IDR) and exact 15 default categories on a fresh database', () => {
    const { sqlite, db } = createTestDb();
    try {
      setClock(() => 1700000000000);
      runMigrations(db, allMigrations);

      const seeded = seedInitialData(db);
      expect(seeded).toBe(true);

      const settingsRows = db.select().from(settings).all();
      expect(settingsRows).toEqual([
        {
          id: 1,
          defaultCurrency: 'IDR',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        },
      ]);

      const categoryRows = db.select().from(categories).all();
      expect(categoryRows).toHaveLength(15);

      const expenseNames = categoryRows.filter((c) => c.kind === 'expense').map((c) => c.name);
      const incomeNames = categoryRows.filter((c) => c.kind === 'income').map((c) => c.name);

      expect(expenseNames).toEqual(EXPECTED_EXPENSE_NAMES);
      expect(incomeNames).toEqual(EXPECTED_INCOME_NAMES);

      for (const row of categoryRows) {
        expect(row.color).toBeNull();
        expect(row.isDefault).toBe(true);
        expect(row.archivedAt).toBeNull();
        expect(row.createdAt).toBe(1700000000000);
        expect(row.updatedAt).toBe(1700000000000);
      }
    } finally {
      sqlite.close();
    }
  });

  it('is idempotent on repeated seeds and preserves user renames and archives', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, allMigrations);

      expect(seedInitialData(db)).toBe(true);
      expect(seedInitialData(db)).toBe(false);
      expect(db.select().from(categories).all()).toHaveLength(15);

      // User renames "Belanja" -> "Belanja Bulanan" and archives "Hiburan"
      db.update(categories)
        .set({ name: 'Belanja Bulanan' })
        .where(and(eq(categories.kind, 'expense'), eq(categories.name, 'Belanja')))
        .run();
      db.update(categories)
        .set({ archivedAt: 1700000005000 })
        .where(and(eq(categories.kind, 'expense'), eq(categories.name, 'Hiburan')))
        .run();

      // Re-run seed: should do nothing, renamed default must NOT reappear
      expect(seedInitialData(db)).toBe(false);

      const rows = db.select().from(categories).all();
      expect(rows).toHaveLength(15);
      expect(rows.find((c) => c.name === 'Belanja')).toBeUndefined();
      expect(rows.find((c) => c.name === 'Belanja Bulanan')).toBeDefined();
      expect(rows.find((c) => c.name === 'Hiburan')?.archivedAt).toBe(1700000005000);
    } finally {
      sqlite.close();
    }
  });

  it('rolls back both settings and categories on mid-seed failure, then succeeds on retry', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, allMigrations);

      let callCount = 0;
      setUuidGenerator(() => {
        callCount += 1;
        if (callCount === 3) {
          throw new Error('Simulated mid-seed failure');
        }
        return `00000000-0000-4000-8000-00000000000${callCount}`;
      });

      expect(() => seedInitialData(db)).toThrow('Simulated mid-seed failure');

      // Both tables must be completely empty after rollback
      expect(db.select().from(settings).all()).toHaveLength(0);
      expect(db.select().from(categories).all()).toHaveLength(0);

      // Retry after fixing generator succeeds cleanly
      resetUuidGenerator();
      expect(seedInitialData(db)).toBe(true);
      expect(db.select().from(settings).all()).toHaveLength(1);
      expect(db.select().from(categories).all()).toHaveLength(15);
    } finally {
      sqlite.close();
    }
  });

  it('upgrades a Card 2 database containing accounts without losing accounts and runs seed', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, card2Migrations);
      db.insert(accounts)
        .values({
          id: '00000000-0000-4000-8000-000000000099',
          name: 'BCA',
          type: 'bank',
          currency: 'IDR',
          initialBalance: 1000000n,
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        })
        .run();

      runMigrations(db, allMigrations);
      expect(seedInitialData(db)).toBe(true);

      const accountRows = db.select().from(accounts).all();
      expect(accountRows).toHaveLength(1);
      expect(accountRows[0]?.name).toBe('BCA');
      expect(accountRows[0]?.initialBalance).toBe(1000000n);
      expect(db.select().from(settings).all()).toHaveLength(1);
      expect(db.select().from(categories).all()).toHaveLength(15);
    } finally {
      sqlite.close();
    }
  });

  it('enforces CHECK and UNIQUE constraints directly in SQLite via raw SQL', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, allMigrations);

      const insertRaw = sqlite.prepare(`
        INSERT INTO categories (id, name, kind, icon, color, is_default, archived_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      // Invalid kind
      expect(() =>
        insertRaw.run(
          'c1',
          'Kopi',
          'transfer',
          'food',
          null,
          0,
          null,
          1700000000000,
          1700000000000,
        ),
      ).toThrow(/CHECK constraint failed: categories_kind_check/);

      // Empty name
      expect(() =>
        insertRaw.run('c2', '', 'expense', 'food', null, 0, null, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: categories_name_check/);

      // 51-char name
      expect(() =>
        insertRaw.run(
          'c3',
          'a'.repeat(51),
          'expense',
          'food',
          null,
          0,
          null,
          1700000000000,
          1700000000000,
        ),
      ).toThrow(/CHECK constraint failed: categories_name_check/);

      // Leading or trailing whitespace in name (must be stored trimmed)
      expect(() =>
        insertRaw.run(
          'c4',
          ' Gaji',
          'income',
          'salary',
          null,
          0,
          null,
          1700000000000,
          1700000000000,
        ),
      ).toThrow(/CHECK constraint failed: categories_name_check/);
      expect(() =>
        insertRaw.run(
          'c5',
          'Gaji ',
          'income',
          'salary',
          null,
          0,
          null,
          1700000000000,
          1700000000000,
        ),
      ).toThrow(/CHECK constraint failed: categories_name_check/);

      // Empty icon
      expect(() =>
        insertRaw.run('c6', 'Kopi', 'expense', '   ', null, 0, null, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: categories_icon_check/);

      // Invalid is_default
      expect(() =>
        insertRaw.run('c7', 'Kopi', 'expense', 'food', null, 2, null, 1700000000000, 1700000000000),
      ).toThrow(/CHECK constraint failed: categories_is_default_check/);

      // 'Lainnya' allowed in BOTH income and expense
      insertRaw.run(
        'c8',
        'Lainnya',
        'expense',
        'other',
        null,
        1,
        null,
        1700000000000,
        1700000000000,
      );
      insertRaw.run(
        'c9',
        'Lainnya',
        'income',
        'other',
        null,
        1,
        null,
        1700000000000,
        1700000000000,
      );

      // Duplicate (kind, name) rejected even when existing row is archived
      sqlite.prepare('UPDATE categories SET archived_at = ? WHERE id = ?').run(1700000001000, 'c8');
      expect(() =>
        insertRaw.run(
          'c10',
          'Lainnya',
          'expense',
          'other',
          null,
          0,
          null,
          1700000000000,
          1700000000000,
        ),
      ).toThrow(/UNIQUE constraint failed: categories\.kind, categories\.name/);
    } finally {
      sqlite.close();
    }
  });
});
