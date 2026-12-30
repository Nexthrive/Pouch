import { z } from 'zod';
import { TRANSACTION_TYPES } from '../constants/transactions.js';

export const transactionTypeSchema = z.enum(TRANSACTION_TYPES);
