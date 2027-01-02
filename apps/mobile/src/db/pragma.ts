export interface ForeignKeysDriver {
  enableForeignKeysPragma(): void;
  readForeignKeysPragma(): number | undefined;
}

/**
 * Enable SQLite foreign keys on an open connection and verify the pragma reads back as 1.
 * Must be called outside any transaction because PRAGMA foreign_keys is a no-op inside transactions.
 */
export function ensureForeignKeysEnabled(driver: ForeignKeysDriver): void {
  driver.enableForeignKeysPragma();
  const enabled = driver.readForeignKeysPragma();
  if (enabled !== 1) {
    throw new Error(`Failed to enable SQLite foreign_keys pragma (received ${String(enabled)})`);
  }
}
