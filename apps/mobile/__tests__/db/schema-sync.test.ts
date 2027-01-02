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

interface IndexColumnSpec {
  readonly name: string;
  readonly desc: boolean;
}

function parseDrizzleIndexColumn(col: unknown): IndexColumnSpec {
  if (col && typeof col === 'object' && 'name' in col && typeof col.name === 'string') {
    return { name: col.name, desc: false };
  }
  if (col instanceof SQL || isSQLWrapper(col)) {
    const query = dialect.sqlToQuery(col.getSQL());
    expect(query.params, 'Index column expression must not use bind params').toEqual([]);
    const normalized = normalizeSql(query.sql);
    const match = /^(?:"[^"]+"\.)?"([^"]+)"(?:\s+(asc|desc))?$/i.exec(normalized);
    if (!match?.[1]) {
      throw new Error(`Unsupported index column SQL expression: ${normalized}`);
    }
    return {
      name: match[1],
      desc: (match[2] ?? 'asc').toLowerCase() === 'desc',
    };
  }
  throw new Error('Unexpected index column definition in Drizzle schema');
}

function formatIndexColumns(cols: ReadonlyArray<IndexColumnSpec>): string {
  return cols.map((c) => `${c.name}:${c.desc ? 'desc' : 'asc'}`).join(',');
}

describe('TypeScript schema and SQL migrations stay in sync', () => {
  it('matches tables, columns, types, defaults, CHECK expressions & count, composite FKs, unique constraints, and index directions', () => {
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

        // 2. CHECK constraints: exact count AND rendered SQL body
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

        // 3. Foreign keys: grouped per constraint by `id` and ordered by `seq` (distinguishes composite vs single FKs)
        const dbFkRows = sqlite
          .prepare(`PRAGMA foreign_key_list("${config.name}")`)
          .all() as Array<{
          id: number;
          seq: number;
          table: string;
          from: string;
          to: string;
          on_update: string;
          on_delete: string;
        }>;

        const fkGroups = new Map<number, typeof dbFkRows>();
        for (const row of dbFkRows) {
          const list = fkGroups.get(row.id) ?? [];
          list.push(row);
          fkGroups.set(row.id, list);
        }

        const normalizedDbFks = Array.from(fkGroups.values())
          .map((rows) => {
            const ordered = [...rows].sort((a, b) => a.seq - b.seq);
            const first = ordered[0];
            return {
              table: first?.table ?? '',
              from: ordered.map((r) => r.from),
              to: ordered.map((r) => r.to),
              onDelete: (first?.on_delete ?? 'no action').toLowerCase(),
              onUpdate: (first?.on_update ?? 'no action').toLowerCase(),
            };
          })
          .sort((a, b) =>
            `${a.table}:${a.from.join(',')}`.localeCompare(`${b.table}:${b.from.join(',')}`),
          );

        const expectedFks = config.foreignKeys
          .map((fk) => {
            const ref = fk.reference();
            const targetTable = getTableConfig(ref.foreignTable).name;
            return {
              table: targetTable,
              from: ref.columns.map((col) => col.name),
              to: ref.foreignColumns.map((col) => col.name),
              onDelete: (fk.onDelete ?? 'no action').toLowerCase(),
              onUpdate: (fk.onUpdate ?? 'no action').toLowerCase(),
            };
          })
          .sort((a, b) =>
            `${a.table}:${a.from.join(',')}`.localeCompare(`${b.table}:${b.from.join(',')}`),
          );

        expect(normalizedDbFks, `foreign keys mismatch for table ${config.name}`).toEqual(
          expectedFks,
        );

        // 4. Indexes & unique constraints (including column sort direction via PRAGMA index_xinfo)
        const dbAllIndexes = (
          sqlite.prepare(`PRAGMA index_list("${config.name}")`).all() as Array<{
            name: string;
            unique: number;
            origin: string;
          }>
        ).filter((idx) => idx.origin === 'c' || idx.origin === 'u');

        const dbIndexEntries = dbAllIndexes
          .map((idx) => {
            const cols = (
              sqlite.prepare(`PRAGMA index_xinfo("${idx.name}")`).all() as Array<{
                seqno: number;
                name: string | null;
                desc: number;
                key: number;
              }>
            )
              .filter((c) => c.key === 1)
              .sort((a, b) => a.seqno - b.seqno)
              .map(
                (c): IndexColumnSpec => ({
                  name: c.name ?? '',
                  desc: c.desc === 1,
                }),
              );

            for (const col of cols) {
              expect(col.name, `empty column name in index ${idx.name}`).not.toBe('');
            }

            return {
              unique: idx.unique === 1,
              columns: cols,
            };
          })
          .sort((a, b) =>
            `${a.unique}:${formatIndexColumns(a.columns)}`.localeCompare(
              `${b.unique}:${formatIndexColumns(b.columns)}`,
            ),
          );

        const expectedIndexEntries = [
          ...config.indexes.map((idx) => ({
            unique: idx.config.unique,
            columns: idx.config.columns.map((col) => parseDrizzleIndexColumn(col)),
          })),
          ...config.columns
            .filter((col) => col.isUnique)
            .map((col) => ({
              unique: true,
              columns: [{ name: col.name, desc: false }],
            })),
          ...config.uniqueConstraints.map((uc) => ({
            unique: true,
            columns: uc.columns.map((col) => ({ name: col.name, desc: false })),
          })),
        ].sort((a, b) =>
          `${a.unique}:${formatIndexColumns(a.columns)}`.localeCompare(
            `${b.unique}:${formatIndexColumns(b.columns)}`,
          ),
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
