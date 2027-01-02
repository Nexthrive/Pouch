import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import { ensureForeignKeysEnabled } from '../../src/db/pragma';
import * as schema from '../../src/db/schema';

export function createTestDb() {
  const sqlite = new Database(':memory:');
  ensureForeignKeysEnabled({
    enableForeignKeysPragma() {
      sqlite.pragma('foreign_keys = ON');
    },
    readForeignKeysPragma() {
      return sqlite.pragma('foreign_keys', { simple: true }) as number;
    },
  });
  const db = drizzle(sqlite, { schema });
  return { sqlite, db };
}
