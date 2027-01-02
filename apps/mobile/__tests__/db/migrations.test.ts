import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { type MigrationBundle, runMigrations } from '../../src/db/migrate';
import m0000 from '../../src/db/migrations/0000_init_settings.sql?raw';
import journal from '../../src/db/migrations/meta/_journal.json';
import { settings } from '../../src/db/schema';
import { createTestDb } from './test-db';

const realMigrations: MigrationBundle = {
  journal,
  migrations: {
    m0000,
  },
};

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

      // Reject second row (CHECK id = 1)
      expect(() =>
        db
          .insert(settings)
          .values({ id: 2, createdAt: 1700000000000, updatedAt: 1700000000000 })
          .run(),
      ).toThrow();

      // Reject unsupported currency (CHECK default_currency IN ('IDR', 'USD'))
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
      expect(appliedCount.count).toBe(1);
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

      const lastWhen = journal.entries[journal.entries.length - 1]?.when ?? 0;
      const upgradedBundle: MigrationBundle = {
        journal: {
          entries: [
            ...journal.entries,
            {
              idx: 1,
              version: '6',
              when: lastWhen + 1000,
              tag: '0001_test_upgrade',
              breakpoints: true,
            },
          ],
        },
        migrations: {
          m0000,
          m0001: 'ALTER TABLE `settings` ADD COLUMN `notes` text;',
        },
      };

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

      const lastWhen = journal.entries[journal.entries.length - 1]?.when ?? 0;
      const schemaBefore = sqlite
        .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all();
      const dataBefore = db.select().from(settings).all();

      const brokenUpgrade: MigrationBundle = {
        journal: {
          entries: [
            ...journal.entries,
            {
              idx: 1,
              version: '6',
              when: lastWhen + 1000,
              tag: '0001_broken_upgrade',
              breakpoints: true,
            },
          ],
        },
        migrations: {
          m0000,
          m0001: [
            'CREATE TABLE `temp_partial` (`id` text PRIMARY KEY NOT NULL);',
            '--> statement-breakpoint',
            "UPDATE `settings` SET `default_currency` = 'USD' WHERE `id` = 1;",
            '--> statement-breakpoint',
            'THIS IS INVALID SQL SYNTAX;',
          ].join('\n'),
        },
      };

      expect(() => runMigrations(db, brokenUpgrade)).toThrow();

      const schemaAfterFailure = sqlite
        .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all();
      const dataAfterFailure = db.select().from(settings).all();

      expect(schemaAfterFailure).toEqual(schemaBefore);
      expect(dataAfterFailure).toEqual(dataBefore);

      // Now fix the migration SQL and re-run
      const fixedUpgrade: MigrationBundle = {
        ...brokenUpgrade,
        migrations: {
          m0000,
          m0001: [
            'CREATE TABLE `temp_partial` (`id` text PRIMARY KEY NOT NULL);',
            '--> statement-breakpoint',
            "UPDATE `settings` SET `default_currency` = 'USD' WHERE `id` = 1;",
          ].join('\n'),
        },
      };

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
      const lastWhen = journal.entries[journal.entries.length - 1]?.when ?? 0;
      const v1: MigrationBundle = {
        journal: {
          entries: [
            ...journal.entries,
            {
              idx: 1,
              version: '6',
              when: lastWhen + 1000,
              tag: '0001_parent_children',
              breakpoints: true,
            },
          ],
        },
        migrations: {
          m0000,
          m0001: [
            'CREATE TABLE `parents` (`id` text PRIMARY KEY NOT NULL, `name` text NOT NULL);',
            '--> statement-breakpoint',
            'CREATE TABLE `children_restrict` (`id` text PRIMARY KEY NOT NULL, `parent_id` text NOT NULL REFERENCES `parents`(`id`));',
            '--> statement-breakpoint',
            'CREATE TABLE `children_cascade` (`id` text PRIMARY KEY NOT NULL, `parent_id` text NOT NULL REFERENCES `parents`(`id`) ON DELETE CASCADE);',
          ].join('\n'),
        },
      };

      runMigrations(db, v1);
      sqlite.prepare('INSERT INTO parents (id, name) VALUES (?, ?)').run('p1', 'Main');
      sqlite
        .prepare('INSERT INTO children_restrict (id, parent_id) VALUES (?, ?)')
        .run('cr1', 'p1');
      sqlite.prepare('INSERT INTO children_cascade (id, parent_id) VALUES (?, ?)').run('cc1', 'p1');

      // Drizzle-kit style table rebuild (create temp, copy, drop old, rename)
      const v2: MigrationBundle = {
        journal: {
          entries: [
            ...v1.journal.entries,
            {
              idx: 2,
              version: '6',
              when: lastWhen + 2000,
              tag: '0002_rebuild_parents',
              breakpoints: true,
            },
          ],
        },
        migrations: {
          ...v1.migrations,
          m0002: [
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
      };

      runMigrations(db, v2);

      // Both regular FK and ON DELETE CASCADE child rows must remain intact
      expect(sqlite.prepare('SELECT id, parent_id FROM children_restrict').all()).toEqual([
        { id: 'cr1', parent_id: 'p1' },
      ]);
      expect(sqlite.prepare('SELECT id, parent_id FROM children_cascade').all()).toEqual([
        { id: 'cc1', parent_id: 'p1' },
      ]);
      // Foreign keys must be back ON after successful migration
      expect(sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
    } finally {
      sqlite.close();
    }
  });

  it('rolls back a migration that leaves broken foreign keys and keeps foreign_keys=1', () => {
    const { sqlite, db } = createTestDb();
    try {
      const lastWhen = journal.entries[journal.entries.length - 1]?.when ?? 0;
      const v1: MigrationBundle = {
        journal: {
          entries: [
            ...journal.entries,
            {
              idx: 1,
              version: '6',
              when: lastWhen + 1000,
              tag: '0001_parent_child',
              breakpoints: true,
            },
          ],
        },
        migrations: {
          m0000,
          m0001: [
            'CREATE TABLE `parents` (`id` text PRIMARY KEY NOT NULL);',
            '--> statement-breakpoint',
            'CREATE TABLE `children` (`id` text PRIMARY KEY NOT NULL, `parent_id` text NOT NULL REFERENCES `parents`(`id`));',
          ].join('\n'),
        },
      };

      runMigrations(db, v1);
      sqlite.prepare('INSERT INTO parents (id) VALUES (?)').run('p1');
      sqlite.prepare('INSERT INTO children (id, parent_id) VALUES (?, ?)').run('c1', 'p1');

      // Migration deletes parent while FK is off, leaving orphan child
      const brokenFkUpgrade: MigrationBundle = {
        journal: {
          entries: [
            ...v1.journal.entries,
            {
              idx: 2,
              version: '6',
              when: lastWhen + 2000,
              tag: '0002_orphan_child',
              breakpoints: true,
            },
          ],
        },
        migrations: {
          ...v1.migrations,
          m0002: "DELETE FROM `parents` WHERE `id` = 'p1';",
        },
      };

      expect(() => runMigrations(db, brokenFkUpgrade)).toThrow(/foreign key/i);

      // Rolled back: parent still exists and foreign_keys is still 1
      expect(sqlite.prepare('SELECT id FROM parents').all()).toEqual([{ id: 'p1' }]);
      expect(sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
    } finally {
      sqlite.close();
    }
  });

  it('runs a newly merged migration even when its timestamp is older than the last applied migration', () => {
    const { sqlite, db } = createTestDb();
    try {
      const lastWhen = journal.entries[journal.entries.length - 1]?.when ?? 0;
      const v1: MigrationBundle = {
        journal: {
          entries: [
            ...journal.entries,
            {
              idx: 1,
              version: '6',
              when: lastWhen + 5000,
              tag: '0001_newer_branch',
              breakpoints: true,
            },
          ],
        },
        migrations: {
          m0000,
          m0001: 'CREATE TABLE `branch_a` (`id` text PRIMARY KEY NOT NULL);',
        },
      };

      runMigrations(db, v1);

      // Another branch's migration with an OLDER `when` timestamp arrives later
      const v2: MigrationBundle = {
        journal: {
          entries: [
            ...v1.journal.entries,
            {
              idx: 2,
              version: '6',
              when: lastWhen + 1000,
              tag: '0002_older_branch',
              breakpoints: true,
            },
          ],
        },
        migrations: {
          ...v1.migrations,
          m0002: 'CREATE TABLE `branch_b` (`id` text PRIMARY KEY NOT NULL);',
        },
      };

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

      // Simulate a newer app version having applied a migration unknown to this app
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
