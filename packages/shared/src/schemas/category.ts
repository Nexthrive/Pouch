import { z } from 'zod';
import {
  CATEGORY_ICON_KEYS,
  CATEGORY_KINDS,
  CATEGORY_NAME_MAX_LENGTH,
  CATEGORY_NAME_MIN_LENGTH,
} from '../constants/categories.js';

export const categoryKindSchema = z.enum(CATEGORY_KINDS);

export const categoryIconSchema = z.enum(CATEGORY_ICON_KEYS);

export const categoryNameSchema = z
  .string()
  .trim()
  .min(
    CATEGORY_NAME_MIN_LENGTH,
    `Category name must be at least ${CATEGORY_NAME_MIN_LENGTH} character`,
  )
  .max(
    CATEGORY_NAME_MAX_LENGTH,
    `Category name must be at most ${CATEGORY_NAME_MAX_LENGTH} characters`,
  );

export const createCategorySchema = z.strictObject({
  name: categoryNameSchema,
  kind: categoryKindSchema,
  icon: categoryIconSchema,
});

export const updateCategorySchema = z
  .strictObject({
    name: categoryNameSchema.optional(),
    icon: categoryIconSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field must be provided to update a category',
  });
