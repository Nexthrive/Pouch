import { CATEGORY_KINDS, CATEGORY_NAME_MAX_LENGTH, CATEGORY_NAME_MIN_LENGTH } from '@pouch/shared';
import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import { sqlStringList } from './sql-helpers';

const categoryKindListSql = sql.raw(sqlStringList(CATEGORY_KINDS));
const nameMinSql = sql.raw(String(CATEGORY_NAME_MIN_LENGTH));
const nameMaxSql = sql.raw(String(CATEGORY_NAME_MAX_LENGTH));

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    kind: text('kind').notNull(),
    icon: text('icon').notNull(),
    color: text('color'),
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(sql`0`),
    archivedAt: integer('archived_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('categories_kind_name_unique').on(table.kind, table.name),
    uniqueIndex('categories_id_kind_unique').on(table.id, table.kind),
    check('categories_kind_check', sql`${table.kind} IN (${categoryKindListSql})`),
    check(
      'categories_name_check',
      sql`${table.name} = trim(${table.name}) AND length(${table.name}) BETWEEN ${nameMinSql} AND ${nameMaxSql}`,
    ),
    check('categories_icon_check', sql`length(trim(${table.icon})) > 0`),
    check(
      'categories_is_default_check',
      sql`typeof(${table.isDefault}) = 'integer' AND ${table.isDefault} IN (0, 1)`,
    ),
  ],
);

export type CategoryRow = typeof categories.$inferSelect;
export type NewCategoryRow = typeof categories.$inferInsert;
