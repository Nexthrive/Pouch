import type { z } from 'zod';
import type {
  currencyCodeSchema,
  minorUnitsSchema,
  transactionAmountSchema,
  transactionTypeSchema,
} from '../schemas/index.js';

export type CurrencyCode = z.infer<typeof currencyCodeSchema>;
export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type MinorUnits = z.infer<typeof minorUnitsSchema>;
export type TransactionAmount = z.infer<typeof transactionAmountSchema>;
