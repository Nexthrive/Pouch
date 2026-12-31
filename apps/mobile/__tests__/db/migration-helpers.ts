import type { MigrationBundle, MigrationJournalEntry } from '../../src/db/migrate';
import journal from '../../src/db/migrations/meta/_journal.json';

type RawGlobImportMeta = ImportMeta & {
  glob<T>(
    pattern: string,
    options: { query: '?raw'; import: 'default'; eager: true },
  ): Record<string, T>;
};

const rawSqlModules = (import.meta as RawGlobImportMeta).glob<string>(
  '../../src/db/migrations/*.sql',
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

function sqlForEntry(entry: MigrationJournalEntry): string {
  const expectedSuffix = `/${entry.tag}.sql`;
  for (const [path, content] of Object.entries(rawSqlModules)) {
    if (path.endsWith(expectedSuffix)) {
      return content;
    }
  }
  throw new Error(`Missing SQL file for journal entry: ${entry.tag}`);
}

export function loadRealMigrations(): MigrationBundle {
  const migrations: Record<string, string> = {};
  for (const entry of journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, '0')}`;
    migrations[key] = sqlForEntry(entry);
  }
  return {
    journal,
    migrations,
  };
}

export function loadRealMigrationsUpTo(tag: string): MigrationBundle {
  const idx = journal.entries.findIndex((entry) => entry.tag === tag);
  if (idx === -1) {
    throw new Error(`Unknown journal tag: ${tag}`);
  }
  const entries = journal.entries.slice(0, idx + 1);
  const migrations: Record<string, string> = {};
  for (const entry of entries) {
    const key = `m${entry.idx.toString().padStart(4, '0')}`;
    migrations[key] = sqlForEntry(entry);
  }
  return {
    journal: { entries },
    migrations,
  };
}

export interface TestMigrationSpec {
  readonly tagSuffix: string;
  readonly sql: string;
  readonly whenOffset?: number;
}

export function appendTestMigrations(
  base: MigrationBundle,
  extra: ReadonlyArray<TestMigrationSpec>,
): MigrationBundle {
  const entries: MigrationJournalEntry[] = [...base.journal.entries];
  const migrations: Record<string, string> = { ...base.migrations };

  let nextIdx = entries.length > 0 ? (entries[entries.length - 1]?.idx ?? -1) + 1 : 0;
  const baseWhen = entries.length > 0 ? (entries[entries.length - 1]?.when ?? 0) : 0;

  for (let i = 0; i < extra.length; i += 1) {
    const spec = extra[i];
    if (!spec) continue;
    const padded = nextIdx.toString().padStart(4, '0');
    const tag = `${padded}_${spec.tagSuffix}`;
    const when = baseWhen + (spec.whenOffset ?? (i + 1) * 1000);
    entries.push({
      idx: nextIdx,
      version: '6',
      when,
      tag,
      breakpoints: true,
    });
    migrations[`m${padded}`] = spec.sql;
    nextIdx += 1;
  }

  return {
    journal: { entries },
    migrations,
  };
}
