import {
  ACCOUNT_NAME_MAX_LENGTH,
  ACCOUNT_NAME_MIN_LENGTH,
  ACCOUNT_TYPES,
  CURRENCY_CODES,
} from '@pouch/shared';
import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import { moneyInteger, SQLITE_SAFE_MAX_AMOUNT, SQLITE_SAFE_MIN_AMOUNT } from '../columns/money';
import { sqlStringList } from './sql-helpers';

const accountTypeListSql = sql.raw(sqlStringList(ACCOUNT_TYPES));
const currencyListSql = sql.raw(sqlStringList(CURRENCY_CODES));
const nameMinSql = sql.raw(String(ACCOUNT_NAME_MIN_LENGTH));
const nameMaxSql = sql.raw(String(ACCOUNT_NAME_MAX_LENGTH));
const safeMinSql = sql.raw(SQLITE_SAFE_MIN_AMOUNT.toString());
const safeMaxSql = sql.raw(SQLITE_SAFE_MAX_AMOUNT.toString());

export const accounts = sqliteTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    type: text('type').notNull(),
    currency: text('currency').notNull(),
    initialBalance: moneyInteger('initial_balance').notNull().default(sql`0`),
    archivedAt: integer('archived_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('accounts_id_currency_unique').on(table.id, table.currency),
    check('accounts_type_check', sql`${table.type} IN (${accountTypeListSql})`),
    check('accounts_currency_check', sql`${table.currency} IN (${currencyListSql})`),
    check(
      'accounts_name_check',
      sql`length(trim(${table.name})) BETWEEN ${nameMinSql} AND ${nameMaxSql}`,
    ),
    check(
      'accounts_initial_balance_check',
      sql`typeof(${table.initialBalance}) = 'integer' AND ${table.initialBalance} BETWEEN ${safeMinSql} AND ${safeMaxSql}`,
    ),
  ],
);

export type AccountRow = typeof accounts.$inferSelect;
export type NewAccountRow = typeof accounts.$inferInsert;
