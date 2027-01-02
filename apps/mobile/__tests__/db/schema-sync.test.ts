import { is, isSQLWrapper, SQL } from 'drizzle-orm';
import { getTableConfig, SQLiteSyncDialect, SQLiteTable } from 'drizzle-orm/sqlite-core';
import { describe, expect, it } from 'vitest';

import { runMigrations } from '../../src/db/migrate';
import * as schema from '../../src/db/schema';
import { loadRealMigrations } from './migration-helpers';
import { createTestDb } from './test-db';

const dialect = new SQLiteSyncDialect();

function normalizeSql(text: string): string {
  return text.replace(/[`"]/g, '"').replace(/\s+/g, ' ').trim();
}

function renderDefault(defaultValue: unknown): string | null {
  if (defaultValue === undefined) {
    return null;
  }
  if (defaultValue instanceof SQL || isSQLWrapper(defaultValue)) {
    const query = dialect.sqlToQuery(defaultValue.getSQL());
    expect(query.params, 'Default SQL expression must use literals, not bind params').toEqual([]);
    return normalizeSql(query.sql);
  }
  if (typeof defaultValue === 'string') {
    return `'${defaultValue.replaceAll("'", "''")}'`;
  }
  return String(defaultValue);
}

function getExportedTables(): SQLiteTable[] {
  return (Object.values(schema) as unknown[]).filter((value): value is SQLiteTable =>
    is(value, SQLiteTable),
  );
}

describe('TypeScript schema and SQL migrations stay in sync', () => {
  it('matches tables, columns, types, defaults, CHECK expressions & count, unique constraints, foreign keys, and indexes', () => {
    const { sqlite, db } = createTestDb();
    try {
      runMigrations(db, loadRealMigrations());

      const exportedTables = getExportedTables();
      expect(exportedTables.length).toBeGreaterThan(0);

      const expectedConfigs = exportedTables
        .map((table) => getTableConfig(table))
        .sort((a, b) => a.name.localeCompare(b.name));

      const dbTables = sqlite
        .prepare(
          "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name != '__drizzle_migrations' ORDER BY name",
        )
        .all() as Array<{ name: string; sql: string }>;

      expect(dbTables.map((t) => t.name)).toEqual(expectedConfigs.map((c) => c.name));

      const sqlByTable = new Map(dbTables.map((t) => [t.name, normalizeSql(t.sql)]));

      for (const config of expectedConfigs) {
        // 1. Columns: name, type, notNull, primaryKey, default value
        const dbCols = sqlite.prepare(`PRAGMA table_info("${config.name}")`).all() as Array<{
          name: string;
          type: string;
          notnull: number;
          dflt_value: string | null;
          pk: number;
        }>;

        const expectedCols = config.columns.map((col) => ({
          name: col.name,
          type: col.getSQLType().toLowerCase(),
          notnull: col.notNull ? 1 : 0,
          dflt_value: col.hasDefault ? renderDefault(col.default) : null,
          pk: col.primary ? 1 : 0,
        }));

        expect(
          dbCols.map((c) => ({
            name: c.name,
            type: c.type.toLowerCase(),
            notnull: c.notnull,
            dflt_value: c.dflt_value === null ? null : normalizeSql(c.dflt_value),
            pk: c.pk,
          })),
          `columns mismatch for table ${config.name}`,
        ).toEqual(expectedCols);

        // 2. CHECK constraints: exact count (catches extra/removed CHECKs) AND rendered SQL body
        const tableSql = sqlByTable.get(config.name) ?? '';
        const dbCheckCount = (tableSql.match(/CONSTRAINT "[^"]+" CHECK\(/g) ?? []).length;
        expect(dbCheckCount, `CHECK constraint count mismatch on ${config.name}`).toBe(
          config.checks.length,
        );

        for (const checkConstraint of config.checks) {
          const query = dialect.sqlToQuery(checkConstraint.value);
          expect(
            query.params,
            `CHECK "${checkConstraint.name}" must contain literals, not bind params`,
          ).toEqual([]);
          const expectedClause = normalizeSql(
            `CONSTRAINT "${checkConstraint.name}" CHECK(${query.sql})`,
          );
          expect(tableSql, `CHECK mismatch on ${config.name}.${checkConstraint.name}`).toContain(
            expectedClause,
          );
        }

        // 3. Foreign keys
        const dbFks = sqlite.prepare(`PRAGMA foreign_key_list("${config.name}")`).all() as Array<{
          table: string;
          from: string;
          to: string;
          on_update: string;
          on_delete: string;
        }>;
        const normalizedDbFks = dbFks
          .map((fk) => ({
            table: fk.table,
            from: fk.from,
            to: fk.to,
            onDelete: fk.on_delete.toLowerCase(),
            onUpdate: fk.on_update.toLowerCase(),
          }))
          .sort((a, b) => `${a.from}:${a.table}`.localeCompare(`${b.from}:${b.table}`));

        const expectedFks = config.foreignKeys
          .flatMap((fk) => {
            const ref = fk.reference();
            const targetTable = getTableConfig(ref.foreignTable).name;
            return ref.columns.map((col, idx) => ({
              table: targetTable,
              from: col.name,
              to: ref.foreignColumns[idx]?.name ?? '',
              onDelete: (fk.onDelete ?? 'no action').toLowerCase(),
              onUpdate: (fk.onUpdate ?? 'no action').toLowerCase(),
            }));
          })
          .sort((a, b) => `${a.from}:${a.table}`.localeCompare(`${b.from}:${b.table}`));

        expect(normalizedDbFks, `foreign keys mismatch for table ${config.name}`).toEqual(
          expectedFks,
        );

        // 4. Indexes + unique constraints (explicit indexes, column `.unique()`, table `unique()`)
        const dbAllIndexes = (
          sqlite.prepare(`PRAGMA index_list("${config.name}")`).all() as Array<{
            name: string;
            unique: number;
            origin: string;
          }>
        ).filter((idx) => idx.origin === 'c' || idx.origin === 'u');

        const dbIndexEntries = dbAllIndexes
          .map((idx) => {
            const cols = sqlite.prepare(`PRAGMA index_info("${idx.name}")`).all() as Array<{
              name: string;
            }>;
            return {
              unique: idx.unique === 1,
              columns: cols.map((c) => c.name),
            };
          })
          .sort((a, b) =>
            `${a.unique}:${a.columns.join(',')}`.localeCompare(
              `${b.unique}:${b.columns.join(',')}`,
            ),
          );

        const expectedIndexEntries = [
          ...config.indexes.map((idx) => ({
            unique: idx.config.unique,
            columns: idx.config.columns.map((col) => ('name' in col ? col.name : '')),
          })),
          ...config.columns
            .filter((col) => col.isUnique)
            .map((col) => ({
              unique: true,
              columns: [col.name],
            })),
          ...config.uniqueConstraints.map((uc) => ({
            unique: true,
            columns: uc.columns.map((col) => col.name),
          })),
        ].sort((a, b) =>
          `${a.unique}:${a.columns.join(',')}`.localeCompare(`${b.unique}:${b.columns.join(',')}`),
        );

        expect(dbIndexEntries, `indexes/uniques mismatch for table ${config.name}`).toEqual(
          expectedIndexEntries,
        );
      }
    } finally {
      sqlite.close();
    }
  });
});
