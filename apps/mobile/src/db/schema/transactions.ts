import {
  CURRENCY_CODES,
  STANDARD_TRANSACTION_TYPES,
  TRANSACTION_NOTE_MAX_LENGTH,
  TRANSACTION_NOTE_MIN_LENGTH,
  TRANSACTION_TYPES,
} from '@pouch/shared';
import { desc, sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

import { moneyInteger, SQLITE_SAFE_MAX_AMOUNT } from '../columns/money';
import { accounts } from './accounts';
import { categories } from './categories';
import { sqlStringList } from './sql-helpers';

const transactionTypeListSql = sql.raw(sqlStringList(TRANSACTION_TYPES));
const standardTypeListSql = sql.raw(sqlStringList(STANDARD_TRANSACTION_TYPES));
const transferTypeListSql = sql.raw(
  sqlStringList(TRANSACTION_TYPES.filter((t) => t === 'transfer_out' || t === 'transfer_in')),
);
const currencyListSql = sql.raw(sqlStringList(CURRENCY_CODES));
const safeMaxSql = sql.raw(SQLITE_SAFE_MAX_AMOUNT.toString());
const noteMinSql = sql.raw(String(TRANSACTION_NOTE_MIN_LENGTH));
const noteMaxSql = sql.raw(String(TRANSACTION_NOTE_MAX_LENGTH));

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    categoryId: text('category_id'),
    type: text('type').notNull(),
    amount: moneyInteger('amount').notNull(),
    currency: text('currency').notNull(),
    occurredAt: integer('occurred_at').notNull(),
    note: text('note'),
    transferId: text('transfer_id'),
    deletedAt: integer('deleted_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    foreignKey({
      name: 'transactions_account_currency_fk',
      columns: [table.accountId, table.currency],
      foreignColumns: [accounts.id, accounts.currency],
    }),
    foreignKey({
      name: 'transactions_category_type_fk',
      columns: [table.categoryId, table.type],
      foreignColumns: [categories.id, categories.kind],
    }),
    index('transactions_occurred_at_desc_idx').on(desc(table.occurredAt)),
    index('transactions_account_id_idx').on(table.accountId),
    index('transactions_category_occurred_at_idx').on(table.categoryId, table.occurredAt),
    uniqueIndex('transactions_transfer_id_type_unique').on(table.transferId, table.type),
    check('transactions_type_check', sql`${table.type} IN (${transactionTypeListSql})`),
    check('transactions_currency_check', sql`${table.currency} IN (${currencyListSql})`),
    check(
      'transactions_amount_check',
      sql`typeof(${table.amount}) = 'integer' AND ${table.amount} BETWEEN 1 AND ${safeMaxSql}`,
    ),
    check(
      'transactions_shape_check',
      sql`(${table.type} IN (${transferTypeListSql}) AND ${table.transferId} IS NOT NULL AND ${table.categoryId} IS NULL) OR (${table.type} IN (${standardTypeListSql}) AND ${table.transferId} IS NULL AND ${table.categoryId} IS NOT NULL)`,
    ),
    check('transactions_occurred_at_check', sql`typeof(${table.occurredAt}) = 'integer'`),
    check(
      'transactions_note_check',
      sql`${table.note} IS NULL OR (typeof(${table.note}) = 'text' AND ${table.note} = trim(${table.note}) AND length(${table.note}) BETWEEN ${noteMinSql} AND ${noteMaxSql})`,
    ),
  ],
);

export type TransactionRow = typeof transactions.$inferSelect;
export type NewTransactionRow = typeof transactions.$inferInsert;
