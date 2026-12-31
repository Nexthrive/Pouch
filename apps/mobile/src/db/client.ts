import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { setUuidGenerator } from '@/lib/uuid';
import { runMigrations } from './migrate';
import migrations from './migrations/migrations';
import { ensureForeignKeysEnabled } from './pragma';
import * as schema from './schema';
import { seedInitialData } from './seed';

export const DATABASE_NAME = 'pouch.db';

export type AppDatabase = ExpoSQLiteDatabase<typeof schema>;

let sqliteInstance: SQLiteDatabase | null = null;
let dbInstance: AppDatabase | null = null;

setUuidGenerator(randomUUID);

function openConnection(): { sqlite: SQLiteDatabase; db: AppDatabase } {
  const sqlite = openDatabaseSync(DATABASE_NAME);
  try {
    ensureForeignKeysEnabled({
      enableForeignKeysPragma() {
        sqlite.execSync('PRAGMA foreign_keys = ON;');
      },
      readForeignKeysPragma() {
        return sqlite.getFirstSync<{ foreign_keys: number }>('PRAGMA foreign_keys;')?.foreign_keys;
      },
    });
  } catch (error) {
    sqlite.closeSync();
    throw error;
  }

  return { sqlite, db: drizzle(sqlite, { schema }) };
}

/**
 * Open the local SQLite database (with foreign keys enabled) and apply pending migrations.
 * Only caches the database instance once migrations succeed; never deletes or resets on failure.
 */
export function initializeDatabase(): AppDatabase {
  if (dbInstance) {
    return dbInstance;
  }

  const { sqlite, db } = openConnection();
  try {
    runMigrations(db, migrations);
    seedInitialData(db);
  } catch (error) {
    sqlite.closeSync();
    throw error;
  }

  sqliteInstance = sqlite;
  dbInstance = db;
  return db;
}

export function getDatabase(): AppDatabase {
  if (!dbInstance || !sqliteInstance) {
    throw new Error('Database has not been initialized yet');
  }
  return dbInstance;
}
