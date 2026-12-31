import type { z } from 'zod';
import type {
  accountTypeSchema,
  categoryIconSchema,
  categoryKindSchema,
  createAccountSchema,
  createCategorySchema,
  currencyCodeSchema,
  minorUnitsSchema,
  sqliteMinorUnitsSchema,
  sqliteTransactionAmountSchema,
  transactionAmountSchema,
  transactionTypeSchema,
  updateAccountSchema,
  updateCategorySchema,
} from '../schemas/index.js';

export type AccountType = z.infer<typeof accountTypeSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type CategoryKind = z.infer<typeof categoryKindSchema>;
export type CategoryIcon = z.infer<typeof categoryIconSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CurrencyCode = z.infer<typeof currencyCodeSchema>;
export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type MinorUnits = z.infer<typeof minorUnitsSchema>;
export type TransactionAmount = z.infer<typeof transactionAmountSchema>;
export type SqliteMinorUnits = z.infer<typeof sqliteMinorUnitsSchema>;
export type SqliteTransactionAmount = z.infer<typeof sqliteTransactionAmountSchema>;
