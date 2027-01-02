import { z } from 'zod';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  ACCOUNT_NAME_MIN_LENGTH,
  ACCOUNT_TYPES,
} from '../constants/accounts.js';
import { currencyCodeSchema } from './currency.js';
import { sqliteMinorUnitsSchema } from './money.js';

export const accountTypeSchema = z.enum(ACCOUNT_TYPES);

export const accountNameSchema = z
  .string()
  .trim()
  .min(
    ACCOUNT_NAME_MIN_LENGTH,
    `Account name must be at least ${ACCOUNT_NAME_MIN_LENGTH} character`,
  )
  .max(
    ACCOUNT_NAME_MAX_LENGTH,
    `Account name must be at most ${ACCOUNT_NAME_MAX_LENGTH} characters`,
  );

export const createAccountSchema = z.strictObject({
  name: accountNameSchema,
  type: accountTypeSchema,
  currency: currencyCodeSchema,
  initialBalance: sqliteMinorUnitsSchema.default('0'),
});

export const updateAccountSchema = z
  .strictObject({
    name: accountNameSchema.optional(),
    type: accountTypeSchema.optional(),
    initialBalance: sqliteMinorUnitsSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field must be provided to update an account',
  });
