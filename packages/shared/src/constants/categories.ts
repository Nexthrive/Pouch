export const CATEGORY_KINDS = ['income', 'expense'] as const;

export const CATEGORY_NAME_MIN_LENGTH = 1;
export const CATEGORY_NAME_MAX_LENGTH = 50;

export const CATEGORY_ICON_KEYS = [
  'food',
  'transport',
  'shopping',
  'bills',
  'subscription',
  'installment',
  'education',
  'health',
  'entertainment',
  'salary',
  'allowance',
  'bonus',
  'gift',
  'other',
] as const;

export interface DefaultCategoryDefinition {
  readonly name: string;
  readonly kind: (typeof CATEGORY_KINDS)[number];
  readonly icon: (typeof CATEGORY_ICON_KEYS)[number];
}

export const DEFAULT_CATEGORIES: ReadonlyArray<DefaultCategoryDefinition> = [
  // Expense (10)
  { name: 'Makan & Minum', kind: 'expense', icon: 'food' },
  { name: 'Transportasi', kind: 'expense', icon: 'transport' },
  { name: 'Belanja', kind: 'expense', icon: 'shopping' },
  { name: 'Tagihan', kind: 'expense', icon: 'bills' },
  { name: 'Langganan', kind: 'expense', icon: 'subscription' },
  { name: 'Cicilan', kind: 'expense', icon: 'installment' },
  { name: 'Pendidikan', kind: 'expense', icon: 'education' },
  { name: 'Kesehatan', kind: 'expense', icon: 'health' },
  { name: 'Hiburan', kind: 'expense', icon: 'entertainment' },
  { name: 'Lainnya', kind: 'expense', icon: 'other' },
  // Income (5)
  { name: 'Gaji', kind: 'income', icon: 'salary' },
  { name: 'Uang Saku', kind: 'income', icon: 'allowance' },
  { name: 'Bonus', kind: 'income', icon: 'bonus' },
  { name: 'Hadiah', kind: 'income', icon: 'gift' },
  { name: 'Lainnya', kind: 'income', icon: 'other' },
];
