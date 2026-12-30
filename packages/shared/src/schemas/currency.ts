import { z } from 'zod';
import { CURRENCY_CODES } from '../constants/currencies.js';

export const currencyCodeSchema = z.enum(CURRENCY_CODES);
