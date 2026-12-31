import { z } from 'zod';
import {
  STANDARD_TRANSACTION_TYPES,
  TRANSACTION_NOTE_MAX_LENGTH,
  TRANSACTION_NOTE_MIN_LENGTH,
  TRANSACTION_TYPES,
} from '../constants/transactions.js';
import { sqliteTransactionAmountSchema } from './money.js';

export const transactionTypeSchema = z.enum(TRANSACTION_TYPES);

export const standardTransactionTypeSchema = z.enum(STANDARD_TRANSACTION_TYPES);

const trimmedNonEmptyNoteSchema = z
  .string()
  .min(
    TRANSACTION_NOTE_MIN_LENGTH,
    `Transaction note must be at least ${TRANSACTION_NOTE_MIN_LENGTH} character`,
  )
  .max(
    TRANSACTION_NOTE_MAX_LENGTH,
    `Transaction note must be at most ${TRANSACTION_NOTE_MAX_LENGTH} characters`,
  );

export const transactionNoteSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value === undefined || value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .pipe(z.union([trimmedNonEmptyNoteSchema, z.null()]));

const occurredAtSchema = z
  .number()
  .int('Timestamp must be an integer epoch in milliseconds')
  .refine(Number.isSafeInteger, { message: 'Timestamp must be a safe integer' });

export const createTransactionSchema = z.strictObject({
  accountId: z.uuid(),
  categoryId: z.uuid(),
  type: standardTransactionTypeSchema,
  amount: sqliteTransactionAmountSchema,
  occurredAt: occurredAtSchema,
  note: transactionNoteSchema,
});

export const createTransferSchema = z
  .strictObject({
    fromAccountId: z.uuid(),
    toAccountId: z.uuid(),
    amount: sqliteTransactionAmountSchema,
    occurredAt: occurredAtSchema,
    note: transactionNoteSchema,
  })
  .refine((value) => value.fromAccountId !== value.toAccountId, {
    message: 'Source and destination accounts must be different',
    path: ['toAccountId'],
  });
