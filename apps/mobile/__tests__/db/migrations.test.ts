import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { runMigrations } from '../../src/db/migrate';
import { settings } from '../../src/db/schema';
import { appendTestMigrations, loadRealMigrations } from './migration-helpers';
import { createTestDb } from './test-db';

const realMigrations = loadRealMigrations();

describe('SQLite migrations', () => {
  it('migrates an empty database and enforces single-row settings constraints', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, realMigrations);

      db.insert(settings)
        .values({ id: 1, createdAt: 1700000000000, updatedAt: 1700000000000 })
        .run();

      const rows = db.select().from(settings).all();
      expect(rows).toEqual([
        {
          id: 1,
          defaultCurrency: 'IDR',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        },
      ]);

      expect(() =>
        db
          .insert(settings)
          .values({ id: 2, createdAt: 1700000000000, updatedAt: 1700000000000 })
          .run(),
      ).toThrow();

      expect(() =>
        db.update(settings).set({ defaultCurrency: 'EUR' }).where(eq(settings.id, 1)).run(),
      ).toThrow();
    } finally {
      sqlite.close();
    }
  });

  it('is idempotent when run twice', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, realMigrations);
      db.insert(settings)
        .values({
          id: 1,
          defaultCurrency: 'USD',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        })
        .run();

      runMigrations(db, realMigrations);

      const rows = db.select().from(settings).all();
      expect(rows).toHaveLength(1);
      expect(rows[0]?.defaultCurrency).toBe('USD');

      const appliedCount = sqlite
        .prepare('SELECT COUNT(*) as count FROM __drizzle_migrations')
        .get() as { count: number };
      expect(appliedCount.count).toBe(realMigrations.journal.entries.length);
    } finally {
      sqlite.close();
    }
  });

  it('upgrades a database with existing data using a follow-up test migration', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, realMigrations);
      db.insert(settings)
        .values({
          id: 1,
          defaultCurrency: 'IDR',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        })
        .run();

      const upgradedBundle = appendTestMigrations(realMigrations, [
        {
          tagSuffix: 'test_upgrade',
          sql: 'ALTER TABLE `settings` ADD COLUMN `notes` text;',
        },
      ]);

      runMigrations(db, upgradedBundle);

      const row = sqlite.prepare('SELECT id, default_currency, notes FROM settings').get() as {
        id: number;
        default_currency: string;
        notes: string | null;
      };
      expect(row).toEqual({ id: 1, default_currency: 'IDR', notes: null });
    } finally {
      sqlite.close();
    }
  });

  it('rolls back schema and data completely on mid-migration failure, then succeeds once fixed', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, realMigrations);
      db.insert(settings)
        .values({
          id: 1,
          defaultCurrency: 'IDR',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        })
        .run();

      const schemaBefore = sqlite
        .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all();
      const dataBefore = db.select().from(settings).all();

      const brokenUpgrade = appendTestMigrations(realMigrations, [
        {
          tagSuffix: 'broken_upgrade',
          sql: [
            'CREATE TABLE `temp_partial` (`id` text PRIMARY KEY NOT NULL);',
            '--> statement-breakpoint',
            "UPDATE `settings` SET `default_currency` = 'USD' WHERE `id` = 1;",
            '--> statement-breakpoint',
            'THIS IS INVALID SQL SYNTAX;',
          ].join('\n'),
        },
      ]);

      expect(() => runMigrations(db, brokenUpgrade)).toThrow();

      const schemaAfterFailure = sqlite
        .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all();
      const dataAfterFailure = db.select().from(settings).all();

      expect(schemaAfterFailure).toEqual(schemaBefore);
      expect(dataAfterFailure).toEqual(dataBefore);

      const fixedUpgrade = appendTestMigrations(realMigrations, [
        {
          tagSuffix: 'broken_upgrade',
          sql: [
            'CREATE TABLE `temp_partial` (`id` text PRIMARY KEY NOT NULL);',
            '--> statement-breakpoint',
            "UPDATE `settings` SET `default_currency` = 'USD' WHERE `id` = 1;",
          ].join('\n'),
        },
      ]);

      runMigrations(db, fixedUpgrade);

      const updatedRows = db.select().from(settings).all();
      expect(updatedRows[0]?.defaultCurrency).toBe('USD');
      const tables = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'temp_partial'")
        .all();
      expect(tables).toHaveLength(1);
    } finally {
      sqlite.close();
    }
  });

  it('rebuilds a parent table without failing or deleting child rows (regular FK and ON DELETE CASCADE)', () => {
    const { sqlite, db } = createTestDb();
    try {
      const v1 = appendTestMigrations(realMigrations, [
        {
          tagSuffix: 'parent_children',
          sql: [
            'CREATE TABLE `parents` (`id` text PRIMARY KEY NOT NULL, `name` text NOT NULL);',
            '--> statement-breakpoint',
            'CREATE TABLE `children_restrict` (`id` text PRIMARY KEY NOT NULL, `parent_id` text NOT NULL REFERENCES `parents`(`id`));',
            '--> statement-breakpoint',
            'CREATE TABLE `children_cascade` (`id` text PRIMARY KEY NOT NULL, `parent_id` text NOT NULL REFERENCES `parents`(`id`) ON DELETE CASCADE);',
          ].join('\n'),
        },
      ]);

      runMigrations(db, v1);
      sqlite.prepare('INSERT INTO parents (id, name) VALUES (?, ?)').run('p1', 'Main');
      sqlite
        .prepare('INSERT INTO children_restrict (id, parent_id) VALUES (?, ?)')
        .run('cr1', 'p1');
      sqlite.prepare('INSERT INTO children_cascade (id, parent_id) VALUES (?, ?)').run('cc1', 'p1');

      const v2 = appendTestMigrations(v1, [
        {
          tagSuffix: 'rebuild_parents',
          sql: [
            'PRAGMA foreign_keys=OFF;',
            '--> statement-breakpoint',
            'CREATE TABLE `__new_parents` (`id` text PRIMARY KEY NOT NULL, `name` text NOT NULL, `note` text DEFAULT "" NOT NULL);',
            '--> statement-breakpoint',
            'INSERT INTO `__new_parents` (`id`, `name`) SELECT `id`, `name` FROM `parents`;',
            '--> statement-breakpoint',
            'DROP TABLE `parents`;',
            '--> statement-breakpoint',
            'ALTER TABLE `__new_parents` RENAME TO `parents`;',
            '--> statement-breakpoint',
            'PRAGMA foreign_keys=ON;',
          ].join('\n'),
        },
      ]);

      runMigrations(db, v2);

      expect(sqlite.prepare('SELECT id, parent_id FROM children_restrict').all()).toEqual([
        { id: 'cr1', parent_id: 'p1' },
      ]);
      expect(sqlite.prepare('SELECT id, parent_id FROM children_cascade').all()).toEqual([
        { id: 'cc1', parent_id: 'p1' },
      ]);
      expect(sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
    } finally {
      sqlite.close();
    }
  });

  it('rolls back a migration that leaves broken foreign keys and keeps foreign_keys=1', () => {
    const { sqlite, db } = createTestDb();
    try {
      const v1 = appendTestMigrations(realMigrations, [
        {
          tagSuffix: 'parent_child',
          sql: [
            'CREATE TABLE `parents` (`id` text PRIMARY KEY NOT NULL);',
            '--> statement-breakpoint',
            'CREATE TABLE `children` (`id` text PRIMARY KEY NOT NULL, `parent_id` text NOT NULL REFERENCES `parents`(`id`));',
          ].join('\n'),
        },
      ]);

      runMigrations(db, v1);
      sqlite.prepare('INSERT INTO parents (id) VALUES (?)').run('p1');
      sqlite.prepare('INSERT INTO children (id, parent_id) VALUES (?, ?)').run('c1', 'p1');

      const brokenFkUpgrade = appendTestMigrations(v1, [
        {
          tagSuffix: 'orphan_child',
          sql: "DELETE FROM `parents` WHERE `id` = 'p1';",
        },
      ]);

      expect(() => runMigrations(db, brokenFkUpgrade)).toThrow(/foreign key/i);

      expect(sqlite.prepare('SELECT id FROM parents').all()).toEqual([{ id: 'p1' }]);
      expect(sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
    } finally {
      sqlite.close();
    }
  });

  it('runs a newly merged migration even when its timestamp is older than the last applied migration', () => {
    const { sqlite, db } = createTestDb();
    try {
      const v1 = appendTestMigrations(realMigrations, [
        {
          tagSuffix: 'newer_branch',
          sql: 'CREATE TABLE `branch_a` (`id` text PRIMARY KEY NOT NULL);',
          whenOffset: 5000,
        },
      ]);

      runMigrations(db, v1);

      const v2 = appendTestMigrations(v1, [
        {
          tagSuffix: 'older_branch',
          sql: 'CREATE TABLE `branch_b` (`id` text PRIMARY KEY NOT NULL);',
          whenOffset: -4000,
        },
      ]);

      runMigrations(db, v2);

      const tables = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'branch_b'")
        .all();
      expect(tables).toHaveLength(1);
    } finally {
      sqlite.close();
    }
  });

  it('rejects a database containing an unknown applied migration tag without modifying anything', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, realMigrations);
      db.insert(settings)
        .values({
          id: 1,
          defaultCurrency: 'IDR',
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        })
        .run();

      sqlite
        .prepare('INSERT INTO __drizzle_migrations ("hash", "created_at") VALUES (?, ?)')
        .run('0099_future_migration', 9999999999999);

      const dataBefore = db.select().from(settings).all();

      expect(() => runMigrations(db, realMigrations)).toThrow(/unknown migration/i);

      expect(db.select().from(settings).all()).toEqual(dataBefore);
      expect(sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
    } finally {
      sqlite.close();
    }
  });
});
