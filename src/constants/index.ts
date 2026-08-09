import type { BillingCycle } from '../types';

/** Storage keys. Bumping the suffix is how we'd invalidate an old schema. */
export const STORAGE_KEYS = {
  subscriptions: '@trialguard/subscriptions/v1',
  settings: '@trialguard/settings/v1',
  fxRates: '@trialguard/fx-rates/v1',
} as const;

/** Android notification channel id, created on app start. */
export const NOTIFICATION_CHANNEL_ID = 'renewal-reminders';

/** The assessment brief's headline behaviour: warn 48 hours before charging. */
export const DEFAULT_LEAD_HOURS = 48;

/** Lead times offered in the UI, in hours. */
export const LEAD_TIME_OPTIONS = [
  { label: '12 hours', value: 12 },
  { label: '24 hours', value: 24 },
  { label: '48 hours', value: 48 },
  { label: '3 days', value: 72 },
  { label: '7 days', value: 168 },
] as const;

export const CYCLE_OPTIONS: { label: string; value: BillingCycle }[] = [
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Quarterly', value: 'quarterly' },
  { label: 'Yearly', value: 'yearly' },
  { label: 'Custom', value: 'custom' },
];

export interface CategoryDef {
  key: string;
  label: string;
  icon: string;
  color: string;
}

/** Fixed category list keeps insights groupable without free-text noise. */
export const CATEGORIES: CategoryDef[] = [
  { key: 'streaming', label: 'Streaming', icon: 'play-circle-outline', color: '#E11D48' },
  { key: 'music', label: 'Music', icon: 'musical-notes-outline', color: '#7C3AED' },
  { key: 'software', label: 'Software', icon: 'laptop-outline', color: '#2563EB' },
  { key: 'ai', label: 'AI tools', icon: 'sparkles-outline', color: '#0891B2' },
  { key: 'fitness', label: 'Fitness', icon: 'barbell-outline', color: '#059669' },
  { key: 'news', label: 'News', icon: 'newspaper-outline', color: '#D97706' },
  { key: 'gaming', label: 'Gaming', icon: 'game-controller-outline', color: '#DB2777' },
  { key: 'utilities', label: 'Utilities', icon: 'flash-outline', color: '#65A30D' },
  { key: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle-outline', color: '#64748B' },
];

export const DEFAULT_CATEGORY = 'other';

export function getCategory(key: string): CategoryDef {
  return CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[CATEGORIES.length - 1];
}

/** Currencies offered in the picker. Symbols are used for compact display. */
export const CURRENCIES = [
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'SAR', symbol: 'SR', name: 'Saudi Riyal' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham' },
] as const;

export function currencySymbol(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? `${code} `;
}

/** Free, key-less FX endpoint. Base is always fetched as USD and pivoted locally. */
export const FX_ENDPOINT = 'https://open.er-api.com/v6/latest/USD';

/** How long cached rates are considered fresh (12 hours). */
export const FX_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

/** Network timeout for the FX request. */
export const FX_TIMEOUT_MS = 10_000;
