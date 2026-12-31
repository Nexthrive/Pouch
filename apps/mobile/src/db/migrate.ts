import { sql } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import { ensureForeignKeysEnabled } from './pragma';

export interface MigrationJournalEntry {
  readonly idx: number;
  readonly version: string;
  readonly when: number;
  readonly tag: string;
  readonly breakpoints: boolean;
}

export interface MigrationBundle {
  readonly journal: {
    readonly entries: ReadonlyArray<MigrationJournalEntry>;
  };
  readonly migrations: Readonly<Record<string, string>>;
}

interface ParsedMigration {
  readonly statements: ReadonlyArray<string>;
  readonly folderMillis: number;
  readonly tag: string;
}

export type SyncSQLiteDatabase<TSchema extends Record<string, unknown> = Record<string, unknown>> =
  BaseSQLiteDatabase<'sync', unknown, TSchema>;

const MIGRATIONS_TABLE = '__drizzle_migrations';

function parseMigrationBundle(bundle: MigrationBundle): ReadonlyArray<ParsedMigration> {
  const parsed: ParsedMigration[] = [];
  for (const entry of bundle.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, '0')}`;
    const rawSql = bundle.migrations[key];
    if (!rawSql) {
      throw new Error(`Missing migration SQL for journal entry: ${entry.tag}`);
    }
    const statements = rawSql
      .split('--> statement-breakpoint')
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0);

    parsed.push({
      statements,
      folderMillis: entry.when,
      tag: entry.tag,
    });
  }
  return parsed;
}

function reenableForeignKeys<TSchema extends Record<string, unknown>>(
  db: SyncSQLiteDatabase<TSchema>,
): void {
  ensureForeignKeysEnabled({
    enableForeignKeysPragma() {
      db.run(sql`PRAGMA foreign_keys = ON`);
    },
    readForeignKeysPragma() {
      const rows = db.values<[unknown]>(sql`PRAGMA foreign_keys`);
      const value = rows[0]?.[0];
      return typeof value === 'number' ? value : undefined;
    },
  });
}

/**
 * Run pending Drizzle SQL migrations atomically inside a transaction.
 * - Tracks applied migrations by tag (not timestamp) so out-of-order branch merges are not skipped.
 * - Rejects databases containing unknown applied tags (e.g. downgraded app) without modifying data.
 * - Disables PRAGMA foreign_keys before BEGIN so parent table rebuilds preserve child rows,
 *   runs PRAGMA foreign_key_check before COMMIT, and always re-enables foreign_keys = 1.
 * Works identically across expo-sqlite (mobile) and better-sqlite3 (Vitest).
 */
export function runMigrations<TSchema extends Record<string, unknown>>(
  db: SyncSQLiteDatabase<TSchema>,
  bundle: MigrationBundle,
): void {
  const allMigrations = parseMigrationBundle(bundle);
  const knownTags = new Set(allMigrations.map((m) => m.tag));

  db.run(sql`
    CREATE TABLE IF NOT EXISTS ${sql.identifier(MIGRATIONS_TABLE)} (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at numeric
    )
  `);

  const appliedRows = db.values<[unknown]>(
    sql`SELECT hash FROM ${sql.identifier(MIGRATIONS_TABLE)}`,
  );
  const appliedTags = new Set<string>();
  for (const row of appliedRows) {
    const tag = String(row[0]);
    if (!knownTags.has(tag)) {
      throw new Error(`Database contains unknown migration tag: ${tag}`);
    }
    appliedTags.add(tag);
  }

  const pendingMigrations = allMigrations.filter((m) => !appliedTags.has(m.tag));
  if (pendingMigrations.length === 0) {
    return;
  }

  let migrationError: unknown;
  let hasMigrationError = false;
  let reenableError: unknown;
  let hasReenableError = false;

  db.run(sql`PRAGMA foreign_keys = OFF`);
  try {
    db.run(sql`BEGIN`);
    try {
      for (const migration of pendingMigrations) {
        for (const statement of migration.statements) {
          db.run(sql.raw(statement));
        }
        db.run(
          sql`INSERT INTO ${sql.identifier(MIGRATIONS_TABLE)} ("hash", "created_at") VALUES (${migration.tag}, ${migration.folderMillis})`,
        );
      }

      const fkViolations = db.values<unknown[]>(sql`PRAGMA foreign_key_check`);
      if (fkViolations.length > 0) {
        throw new Error(`Migration left ${fkViolations.length} foreign key violation(s)`);
      }

      db.run(sql`COMMIT`);
    } catch (error) {
      migrationError = error;
      hasMigrationError = true;
      try {
        db.run(sql`ROLLBACK`);
      } catch {
        // Ignore secondary rollback failure (e.g. SQLite already rolled back) so original error is preserved
      }
    }
  } finally {
    try {
      reenableForeignKeys(db);
    } catch (error) {
      reenableError = error;
      hasReenableError = true;
    }
  }

  if (hasMigrationError) {
    throw migrationError;
  }
  if (hasReenableError) {
    throw reenableError;
  }
}
