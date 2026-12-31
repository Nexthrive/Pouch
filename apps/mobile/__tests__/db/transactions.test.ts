import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { SQLITE_SAFE_MAX_AMOUNT } from '../../src/db/columns/money';
import { runMigrations } from '../../src/db/migrate';
import { accounts, categories, settings, transactions } from '../../src/db/schema';
import { seedInitialData } from '../../src/db/seed';
import { loadRealMigrations, loadRealMigrationsUpTo } from './migration-helpers';
import { createTestDb } from './test-db';

const card3Migrations = loadRealMigrationsUpTo('0002_add_categories_table');
const allMigrations = loadRealMigrations();

const NOW = 1700000000000;
const WALLET_IDR_1 = '00000000-0000-4000-8000-000000000101';
const WALLET_IDR_2 = '00000000-0000-4000-8000-000000000102';
const WALLET_USD = '00000000-0000-4000-8000-000000000103';
const CAT_EXPENSE = '00000000-0000-4000-8000-000000000201';
const CAT_INCOME = '00000000-0000-4000-8000-000000000202';
const TRANSFER_1 = '00000000-0000-4000-8000-000000000301';

function seedFixtures(db: ReturnType<typeof createTestDb>['db']) {
  db.insert(accounts)
    .values([
      {
        id: WALLET_IDR_1,
        name: 'BCA',
        type: 'bank',
        currency: 'IDR',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: WALLET_IDR_2,
        name: 'Cash',
        type: 'cash',
        currency: 'IDR',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: WALLET_USD,
        name: 'USD Bank',
        type: 'bank',
        currency: 'USD',
        createdAt: NOW,
        updatedAt: NOW,
      },
    ])
    .run();

  db.insert(categories)
    .values([
      {
        id: CAT_EXPENSE,
        name: 'Makan & Minum',
        kind: 'expense',
        icon: 'food',
        color: null,
        isDefault: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: CAT_INCOME,
        name: 'Gaji',
        kind: 'income',
        icon: 'salary',
        color: null,
        isDefault: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ])
    .run();
}

describe('transactions table constraints, composite FKs, and migration upgrade', () => {
  it('accepts all 4 valid transaction types and reads amount back as exact bigint (including max safe integer)', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, allMigrations);
      seedFixtures(db);

      db.insert(transactions)
        .values([
          {
            id: 'tx-expense',
            accountId: WALLET_IDR_1,
            categoryId: CAT_EXPENSE,
            type: 'expense',
            amount: 50000n,
            currency: 'IDR',
            occurredAt: NOW,
            note: 'Makan siang',
            transferId: null,
            createdAt: NOW,
            updatedAt: NOW,
          },
          {
            id: 'tx-income',
            accountId: WALLET_IDR_1,
            categoryId: CAT_INCOME,
            type: 'income',
            amount: SQLITE_SAFE_MAX_AMOUNT,
            currency: 'IDR',
            occurredAt: NOW + 1000,
            note: null,
            transferId: null,
            createdAt: NOW,
            updatedAt: NOW,
          },
          {
            id: 'tx-transfer-out',
            accountId: WALLET_IDR_1,
            categoryId: null,
            type: 'transfer_out',
            amount: 100000n,
            currency: 'IDR',
            occurredAt: NOW + 2000,
            note: 'Tarik tunai',
            transferId: TRANSFER_1,
            createdAt: NOW,
            updatedAt: NOW,
          },
          {
            id: 'tx-transfer-in',
            accountId: WALLET_IDR_2,
            categoryId: null,
            type: 'transfer_in',
            amount: 100000n,
            currency: 'IDR',
            occurredAt: NOW + 2000,
            note: 'Tarik tunai',
            transferId: TRANSFER_1,
            createdAt: NOW,
            updatedAt: NOW,
          },
        ])
        .run();

      const rows = db.select().from(transactions).all();
      expect(rows).toHaveLength(4);

      const incomeRow = rows.find((r) => r.id === 'tx-income');
      expect(incomeRow?.amount).toBe(SQLITE_SAFE_MAX_AMOUNT);
      expect(typeof incomeRow?.amount).toBe('bigint');
    } finally {
      sqlite.close();
    }
  });

  it('rejects invalid amounts, shapes, composite FKs, duplicate transfer_out, and invalid notes via raw SQL', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, allMigrations);
      seedFixtures(db);

      const insertRaw = sqlite.prepare(`
        INSERT INTO transactions (
          id, account_id, category_id, type, amount, currency,
          occurred_at, note, transfer_id, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      // Invalid amounts: 0, negative, float, non-numeric text, fractional text, > MAX_SAFE_INTEGER
      expect(() =>
        insertRaw.run(
          'a1',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          0,
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_amount_check/);
      expect(() =>
        insertRaw.run(
          'a2',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          -100,
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_amount_check/);
      expect(() =>
        insertRaw.run(
          'a3',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          1500.75,
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_amount_check/);
      expect(() =>
        insertRaw.run(
          'a4',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          'abc',
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_amount_check/);
      expect(() =>
        insertRaw.run(
          'a5',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          '1500.75',
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_amount_check/);
      expect(() =>
        sqlite.exec(`
          INSERT INTO transactions (id, account_id, category_id, type, amount, currency, occurred_at, created_at, updated_at)
          VALUES ('a6', '${WALLET_IDR_1}', '${CAT_EXPENSE}', 'expense', 9007199254740992, 'IDR', ${NOW}, ${NOW}, ${NOW});
        `),
      ).toThrow(/CHECK constraint failed: transactions_amount_check/);

      // Row shape violations
      // Expense without category
      expect(() =>
        insertRaw.run(
          's1',
          WALLET_IDR_1,
          null,
          'expense',
          1000,
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_shape_check/);
      // Expense with transfer_id
      expect(() =>
        insertRaw.run(
          's2',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          1000,
          'IDR',
          NOW,
          null,
          TRANSFER_1,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_shape_check/);
      // Transfer with category_id
      expect(() =>
        insertRaw.run(
          's3',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'transfer_out',
          1000,
          'IDR',
          NOW,
          null,
          TRANSFER_1,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_shape_check/);
      // Transfer without transfer_id
      expect(() =>
        insertRaw.run(
          's4',
          WALLET_IDR_1,
          null,
          'transfer_out',
          1000,
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_shape_check/);

      // Composite FK violations
      // Expense with an income category
      expect(() =>
        insertRaw.run(
          'fk1',
          WALLET_IDR_1,
          CAT_INCOME,
          'expense',
          1000,
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/FOREIGN KEY constraint failed/);
      // Currency mismatch with wallet (USD tx on IDR wallet)
      expect(() =>
        insertRaw.run(
          'fk2',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          1000,
          'USD',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/FOREIGN KEY constraint failed/);
      // Non-existent wallet
      expect(() =>
        insertRaw.run(
          'fk3',
          'missing-wallet',
          CAT_EXPENSE,
          'expense',
          1000,
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/FOREIGN KEY constraint failed/);
      // Non-existent category
      expect(() =>
        insertRaw.run(
          'fk4',
          WALLET_IDR_1,
          'missing-cat',
          'expense',
          1000,
          'IDR',
          NOW,
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/FOREIGN KEY constraint failed/);

      // Duplicate transfer_out with same transfer_id
      insertRaw.run(
        't1',
        WALLET_IDR_1,
        null,
        'transfer_out',
        1000,
        'IDR',
        NOW,
        null,
        TRANSFER_1,
        null,
        NOW,
        NOW,
      );
      expect(() =>
        insertRaw.run(
          't2',
          WALLET_IDR_2,
          null,
          'transfer_out',
          1000,
          'IDR',
          NOW,
          null,
          TRANSFER_1,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/UNIQUE constraint failed: transactions\.transfer_id, transactions\.type/);

      // Invalid occurred_at and note
      expect(() =>
        insertRaw.run(
          'n1',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          1000,
          'IDR',
          'not-int',
          null,
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_occurred_at_check/);
      expect(() =>
        insertRaw.run(
          'n2',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          1000,
          'IDR',
          NOW,
          '',
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_note_check/);
      expect(() =>
        insertRaw.run(
          'n3',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          1000,
          'IDR',
          NOW,
          ' padded ',
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_note_check/);
      expect(() =>
        insertRaw.run(
          'n4',
          WALLET_IDR_1,
          CAT_EXPENSE,
          'expense',
          1000,
          'IDR',
          NOW,
          'a'.repeat(501),
          null,
          null,
          NOW,
          NOW,
        ),
      ).toThrow(/CHECK constraint failed: transactions_note_check/);
    } finally {
      sqlite.close();
    }
  });

  it('prevents deleting referenced wallets/categories or changing their currency/kind, while allowing rename and archive', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, allMigrations);
      seedFixtures(db);

      db.insert(transactions)
        .values({
          id: 'tx-1',
          accountId: WALLET_IDR_1,
          categoryId: CAT_EXPENSE,
          type: 'expense',
          amount: 25000n,
          currency: 'IDR',
          occurredAt: NOW,
          note: null,
          transferId: null,
          createdAt: NOW,
          updatedAt: NOW,
        })
        .run();

      // Deleting referenced wallet or category fails
      expect(() => db.delete(accounts).where(eq(accounts.id, WALLET_IDR_1)).run()).toThrow(
        /FOREIGN KEY constraint failed/,
      );
      expect(() => db.delete(categories).where(eq(categories.id, CAT_EXPENSE)).run()).toThrow(
        /FOREIGN KEY constraint failed/,
      );

      // Changing currency of referenced wallet or kind of referenced category fails
      expect(() =>
        sqlite.prepare('UPDATE accounts SET currency = ? WHERE id = ?').run('USD', WALLET_IDR_1),
      ).toThrow(/FOREIGN KEY constraint failed/);
      expect(() =>
        sqlite.prepare('UPDATE categories SET kind = ? WHERE id = ?').run('income', CAT_EXPENSE),
      ).toThrow(/FOREIGN KEY constraint failed/);

      // Renaming and archiving remain allowed
      db.update(accounts)
        .set({ name: 'BCA Utama', archivedAt: NOW + 5000 })
        .where(eq(accounts.id, WALLET_IDR_1))
        .run();
      db.update(categories)
        .set({ name: 'Kuliner', archivedAt: NOW + 5000 })
        .where(eq(categories.id, CAT_EXPENSE))
        .run();

      const [updatedAccount] = db
        .select()
        .from(accounts)
        .where(eq(accounts.id, WALLET_IDR_1))
        .all();
      const [updatedCategory] = db
        .select()
        .from(categories)
        .where(eq(categories.id, CAT_EXPENSE))
        .all();
      expect(updatedAccount?.name).toBe('BCA Utama');
      expect(updatedAccount?.archivedAt).toBe(NOW + 5000);
      expect(updatedCategory?.name).toBe('Kuliner');
      expect(updatedCategory?.archivedAt).toBe(NOW + 5000);
    } finally {
      sqlite.close();
    }
  });

  it('upgrades a Card 3 database containing accounts and seeded categories with zero data loss and clean foreign_key_check', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, card3Migrations);
      expect(seedInitialData(db)).toBe(true);

      db.insert(accounts)
        .values({
          id: WALLET_USD,
          name: 'USD Savings',
          type: 'bank',
          currency: 'USD',
          initialBalance: 50000n,
          createdAt: NOW,
          updatedAt: NOW,
        })
        .run();

      runMigrations(db, allMigrations);

      expect(db.select().from(settings).all()).toHaveLength(1);
      expect(db.select().from(accounts).all()).toHaveLength(1);
      expect(db.select().from(categories).all()).toHaveLength(15);
      expect(sqlite.pragma('foreign_key_check')).toEqual([]);
    } finally {
      sqlite.close();
    }
  });
});
