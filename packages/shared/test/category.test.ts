import { describe, expect, it } from 'vitest';
import {
  CATEGORY_ICON_KEYS,
  CATEGORY_KINDS,
  CATEGORY_NAME_MAX_LENGTH,
  categoryIconSchema,
  categoryKindSchema,
  createCategorySchema,
  DEFAULT_CATEGORIES,
  updateCategorySchema,
} from '../src/index.js';

describe('category constants & schemas', () => {
  it('defines the exact 15 default categories (10 expense, 5 income) and all pass createCategorySchema', () => {
    expect(DEFAULT_CATEGORIES).toHaveLength(15);
    expect(DEFAULT_CATEGORIES.filter((c) => c.kind === 'expense')).toHaveLength(10);
    expect(DEFAULT_CATEGORIES.filter((c) => c.kind === 'income')).toHaveLength(5);

    for (const item of DEFAULT_CATEGORIES) {
      expect(createCategorySchema.parse(item)).toEqual(item);
    }
  });

  it('validates category kinds and semantic icon keys', () => {
    for (const kind of CATEGORY_KINDS) {
      expect(categoryKindSchema.parse(kind)).toBe(kind);
    }
    expect(categoryKindSchema.safeParse('transfer').success).toBe(false);

    for (const icon of CATEGORY_ICON_KEYS) {
      expect(categoryIconSchema.parse(icon)).toBe(icon);
    }
    expect(categoryIconSchema.safeParse('🍔').success).toBe(false);
    expect(categoryIconSchema.safeParse('unknown-icon').success).toBe(false);
  });

  it('trims category name and enforces 1..50 character length', () => {
    expect(
      createCategorySchema.parse({
        name: '  Makan & Minum  ',
        kind: 'expense',
        icon: 'food',
      }).name,
    ).toBe('Makan & Minum');

    const exactMax = 'a'.repeat(CATEGORY_NAME_MAX_LENGTH);
    expect(
      createCategorySchema.parse({
        name: exactMax,
        kind: 'income',
        icon: 'salary',
      }).name,
    ).toBe(exactMax);

    for (const badName of ['', '   ', '\t\n', 'a'.repeat(CATEGORY_NAME_MAX_LENGTH + 1)]) {
      expect(
        createCategorySchema.safeParse({
          name: badName,
          kind: 'expense',
          icon: 'other',
        }).success,
        `expected invalid name: "${badName}"`,
      ).toBe(false);
    }
  });

  it('rejects color, isDefault, and unknown fields on create', () => {
    expect(
      createCategorySchema.safeParse({
        name: 'Kopi',
        kind: 'expense',
        icon: 'food',
        color: '#ff0000',
      }).success,
    ).toBe(false);

    expect(
      createCategorySchema.safeParse({
        name: 'Kopi',
        kind: 'expense',
        icon: 'food',
        isDefault: true,
      }).success,
    ).toBe(false);

    expect(
      createCategorySchema.safeParse({
        name: 'Kopi',
        kind: 'expense',
        icon: 'food',
        extra: 1,
      }).success,
    ).toBe(false);
  });

  it('allows partial updates, rejects kind changes, color, isDefault, unknown fields, and empty/undefined updates', () => {
    expect(updateCategorySchema.parse({ name: '  Jajan  ' })).toEqual({ name: 'Jajan' });
    expect(updateCategorySchema.parse({ icon: 'shopping' })).toEqual({ icon: 'shopping' });

    // Kind cannot be changed after creation
    expect(updateCategorySchema.safeParse({ kind: 'income' }).success).toBe(false);
    expect(updateCategorySchema.safeParse({ name: 'Jajan', kind: 'expense' }).success).toBe(false);

    // Color, isDefault, unknown fields, empty/undefined rejected
    expect(updateCategorySchema.safeParse({ color: '#000000' }).success).toBe(false);
    expect(updateCategorySchema.safeParse({ isDefault: false }).success).toBe(false);
    expect(updateCategorySchema.safeParse({ unknown: true }).success).toBe(false);
    expect(updateCategorySchema.safeParse({}).success).toBe(false);
    expect(updateCategorySchema.safeParse({ name: undefined }).success).toBe(false);
    expect(updateCategorySchema.safeParse({ name: undefined, icon: undefined }).success).toBe(
      false,
    );
  });
});
