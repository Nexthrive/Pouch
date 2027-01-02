import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const settings = sqliteTable(
  'settings',
  {
    id: integer('id').primaryKey(),
    defaultCurrency: text('default_currency').notNull().default('IDR'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    check('settings_single_row', sql`${table.id} = 1`),
    check('settings_default_currency_check', sql`${table.defaultCurrency} IN ('IDR', 'USD')`),
  ],
);

export type SettingsRow = typeof settings.$inferSelect;
export type NewSettingsRow = typeof settings.$inferInsert;
