/**
 * Core domain types for TrialGuard.
 *
 * Everything the app persists is described here. Dates are stored as ISO-8601
 * strings so that they survive a JSON round-trip through AsyncStorage without
 * losing timezone information.
 */

/** How often a service charges the user. */
export type BillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';

/**
 * Lifecycle of a tracked service.
 * - `trial`     the user is inside a free trial and has not been charged yet
 * - `active`    a normal paid, recurring subscription
 * - `cancelled` kept for history/insights but no longer generates reminders
 */
export type SubscriptionStatus = 'trial' | 'active' | 'cancelled';

/** A single tracked free trial or recurring subscription. */
export interface Subscription {
  id: string;
  /** Service name, e.g. "Netflix". */
  name: string;
  /** Amount charged per billing cycle, in `currency`. Zero is valid for a free trial. */
  cost: number;
  /** ISO-4217 code, e.g. "GBP". */
  currency: string;
  cycle: BillingCycle;
  /** Only meaningful when `cycle === 'custom'`. Number of days between charges. */
  customIntervalDays?: number;
  /** ISO-8601 timestamp of the next charge (or the end of the free trial). */
  renewalDate: string;
  status: SubscriptionStatus;
  /** Category key from `CATEGORIES`. */
  category: string;
  notes?: string;
  /**
   * Hours before `renewalDate` to fire the reminder.
   * `null` means "inherit the app-wide default" (48 hours out of the box).
   */
  reminderLeadHours: number | null;
  /**
   * When false the entry does not roll forward after `renewalDate` passes —
   * used for one-off trials the user does not intend to convert.
   */
  autoRenew: boolean;
  /** Identifier returned by expo-notifications, needed to cancel/reschedule. */
  notificationId?: string | null;
  createdAt: string;
  updatedAt: string;
  cancelledAt?: string | null;
}

/** Shape of the add/edit form before it is validated into a `Subscription`. */
export interface SubscriptionDraft {
  name: string;
  cost: string;
  currency: string;
  cycle: BillingCycle;
  customIntervalDays: string;
  renewalDate: string;
  status: SubscriptionStatus;
  category: string;
  notes: string;
  reminderLeadHours: number | null;
  autoRenew: boolean;
}

export type ThemeMode = 'system' | 'light' | 'dark';

/** Time of day used when the user pins reminders to a fixed hour. */
export interface TimeOfDay {
  hour: number;
  minute: number;
}

/** App-wide preferences, persisted separately from the subscription list. */
export interface Settings {
  /** Default reminder lead time in hours. The brief's requirement: 48. */
  defaultLeadHours: number;
  notificationsEnabled: boolean;
  /**
   * When set, reminders fire at this time of day on the reminder day rather
   * than at the exact lead-hours offset (avoids 3am alerts).
   */
  reminderTimeOfDay: TimeOfDay | null;
  /** Currency all insight totals are converted into. */
  homeCurrency: string;
  themeMode: ThemeMode;
  /** False until the user dismisses the first-run explainer. */
  onboarded: boolean;
}

/** Cached foreign-exchange rates, keyed against `base`. */
export interface FxRates {
  base: string;
  rates: Record<string, number>;
  /** Epoch milliseconds at which the rates were fetched. */
  fetchedAt: number;
}

/** Status envelope used by screens to render loading / error / stale UI. */
export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  /** True when `data` came from cache because the network call failed. */
  stale: boolean;
}

/** How far away a renewal is, used to colour-code the UI. */
export type Urgency = 'overdue' | 'imminent' | 'soon' | 'later';
