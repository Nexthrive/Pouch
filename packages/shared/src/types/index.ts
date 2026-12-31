import type { z } from 'zod';
import type {
  accountTypeSchema,
  createAccountSchema,
  currencyCodeSchema,
  minorUnitsSchema,
  sqliteMinorUnitsSchema,
  sqliteTransactionAmountSchema,
  transactionAmountSchema,
  transactionTypeSchema,
  updateAccountSchema,
} from '../schemas/index.js';

export type AccountType = z.infer<typeof accountTypeSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type CurrencyCode = z.infer<typeof currencyCodeSchema>;
export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type MinorUnits = z.infer<typeof minorUnitsSchema>;
export type TransactionAmount = z.infer<typeof transactionAmountSchema>;
export type SqliteMinorUnits = z.infer<typeof sqliteMinorUnitsSchema>;
export type SqliteTransactionAmount = z.infer<typeof sqliteTransactionAmountSchema>;
