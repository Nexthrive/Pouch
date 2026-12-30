export const CURRENCY_CODES = ['IDR', 'USD'] as const;

export interface CurrencyConfig {
  readonly code: (typeof CURRENCY_CODES)[number];
  readonly decimals: number;
  readonly symbol: string;
  readonly thousandsSeparator: string;
  readonly decimalSeparator: string;
}

export const CURRENCIES: Readonly<Record<(typeof CURRENCY_CODES)[number], CurrencyConfig>> = {
  IDR: {
    code: 'IDR',
    // Intentionally 0 per docs/domain/money-rules.md (practical Rupiah usage without sen),
    // differing from ISO 4217 which specifies 2 minor units.
    decimals: 0,
    symbol: 'Rp',
    thousandsSeparator: '.',
    decimalSeparator: ',',
  },
  USD: {
    code: 'USD',
    decimals: 2,
    symbol: '$',
    thousandsSeparator: ',',
    decimalSeparator: '.',
  },
};
