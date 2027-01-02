import { describe, expect, it } from 'vitest';

import { ensureForeignKeysEnabled } from '../../src/db/pragma';
import { createTestDb } from './test-db';

describe('SQLite foreign keys enforcement', () => {
  it('enables foreign_keys pragma and rejects invalid foreign key references', () => {
    const { sqlite } = createTestDb();
    try {
      const pragmaValue = sqlite.pragma('foreign_keys', { simple: true });
      expect(pragmaValue).toBe(1);

      sqlite.exec(`
        CREATE TABLE parents (id TEXT PRIMARY KEY NOT NULL);
        CREATE TABLE children (
          id TEXT PRIMARY KEY NOT NULL,
          parent_id TEXT NOT NULL REFERENCES parents(id)
        );
      `);

      sqlite.prepare('INSERT INTO parents (id) VALUES (?)').run('p1');
      sqlite.prepare('INSERT INTO children (id, parent_id) VALUES (?, ?)').run('c1', 'p1');

      expect(() =>
        sqlite.prepare('INSERT INTO children (id, parent_id) VALUES (?, ?)').run('c2', 'missing'),
      ).toThrow(/FOREIGN KEY constraint failed/);
    } finally {
      sqlite.close();
    }
  });

  it('throws if PRAGMA foreign_keys does not read back as 1', () => {
    expect(() =>
      ensureForeignKeysEnabled({
        enableForeignKeysPragma() {
          // Simulates PRAGMA foreign_keys called inside a transaction (no-op)
        },
        readForeignKeysPragma() {
          return 0;
        },
      }),
    ).toThrow(/foreign_keys/);
  });
});
