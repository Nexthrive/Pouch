import { DEFAULT_CATEGORIES } from '@pouch/shared';
import { eq } from 'drizzle-orm';

import { nowUtcMs } from '../lib/clock';
import { generateUuid } from '../lib/uuid';
import type { SyncSQLiteDatabase } from './migrate';
import type * as schema from './schema';
import { categories, settings } from './schema';

/**
 * Seed the initial `settings` row (default_currency = 'IDR') and the 15 default categories
 * in a single atomic transaction. Uses the presence of `settings` (id = 1) as the marker
 * so user renames/archives are never overwritten on subsequent app launches.
 *
 * Returns `true` if initial data was seeded, or `false` if already seeded.
 */
export function seedInitialData(db: SyncSQLiteDatabase<typeof schema>): boolean {
  return db.transaction((tx) => {
    const existing = tx.select({ id: settings.id }).from(settings).where(eq(settings.id, 1)).all();

    if (existing.length > 0) {
      return false;
    }

    const now = nowUtcMs();

    tx.insert(settings)
      .values({
        id: 1,
        defaultCurrency: 'IDR',
        createdAt: now,
        updatedAt: now,
      })
      .run();

    for (const item of DEFAULT_CATEGORIES) {
      tx.insert(categories)
        .values({
          id: generateUuid(),
          name: item.name,
          kind: item.kind,
          icon: item.icon,
          color: null,
          isDefault: true,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }

    return true;
  });
}
