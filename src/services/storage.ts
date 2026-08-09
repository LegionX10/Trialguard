/**
 * Persistence layer (AsyncStorage).
 *
 * All reads/writes go through here so the rest of the app never touches
 * AsyncStorage keys directly. Reads are defensive: a corrupt or partially
 * written payload must degrade to a sensible default rather than crash the app
 * on launch.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_LEAD_HOURS, STORAGE_KEYS } from '../constants';
import type { FxRates, Settings, Subscription } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  defaultLeadHours: DEFAULT_LEAD_HOURS,
  notificationsEnabled: true,
  reminderTimeOfDay: { hour: 9, minute: 0 },
  homeCurrency: 'GBP',
  themeMode: 'system',
  onboarded: false,
};

/** Narrow an unknown parsed value into a `Subscription`, or reject it. */
function coerceSubscription(value: unknown): Subscription | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;

  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  if (typeof raw.renewalDate !== 'string') return null;
  if (Number.isNaN(new Date(raw.renewalDate).getTime())) return null;

  const now = new Date().toISOString();
  return {
    id: raw.id,
    name: raw.name,
    cost: typeof raw.cost === 'number' && Number.isFinite(raw.cost) ? raw.cost : 0,
    currency: typeof raw.currency === 'string' ? raw.currency : 'GBP',
    cycle:
      raw.cycle === 'weekly' ||
      raw.cycle === 'monthly' ||
      raw.cycle === 'quarterly' ||
      raw.cycle === 'yearly' ||
      raw.cycle === 'custom'
        ? raw.cycle
        : 'monthly',
    customIntervalDays:
      typeof raw.customIntervalDays === 'number' ? raw.customIntervalDays : undefined,
    renewalDate: raw.renewalDate,
    status:
      raw.status === 'trial' || raw.status === 'active' || raw.status === 'cancelled'
        ? raw.status
        : 'active',
    category: typeof raw.category === 'string' ? raw.category : 'other',
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    reminderLeadHours:
      typeof raw.reminderLeadHours === 'number' ? raw.reminderLeadHours : null,
    autoRenew: typeof raw.autoRenew === 'boolean' ? raw.autoRenew : true,
    notificationId: typeof raw.notificationId === 'string' ? raw.notificationId : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
    cancelledAt: typeof raw.cancelledAt === 'string' ? raw.cancelledAt : null,
  };
}

export async function loadSubscriptions(): Promise<Subscription[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.subscriptions);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  // Drop unreadable rows instead of failing the whole load.
  return parsed
    .map(coerceSubscription)
    .filter((s): s is Subscription => s !== null);
}

export async function saveSubscriptions(subscriptions: Subscription[]): Promise<void> {
  await AsyncStorage.setItem(
    STORAGE_KEYS.subscriptions,
    JSON.stringify(subscriptions),
  );
}

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.settings);
  if (!raw) return DEFAULT_SETTINGS;
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null) return DEFAULT_SETTINGS;
  // Merge over the defaults so settings added in a later version still resolve.
  return { ...DEFAULT_SETTINGS, ...(parsed as Partial<Settings>) };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export async function loadCachedRates(): Promise<FxRates | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.fxRates);
  if (!raw) return null;
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null) return null;
  const candidate = parsed as Partial<FxRates>;
  if (typeof candidate.base !== 'string' || typeof candidate.fetchedAt !== 'number') {
    return null;
  }
  if (typeof candidate.rates !== 'object' || candidate.rates === null) return null;
  return candidate as FxRates;
}

export async function saveCachedRates(rates: FxRates): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.fxRates, JSON.stringify(rates));
}

/** Wipes every key this app owns. Used by Settings → "Erase all data". */
export async function clearAll(): Promise<void> {
  await AsyncStorage.multiRemove([
    STORAGE_KEYS.subscriptions,
    STORAGE_KEYS.settings,
    STORAGE_KEYS.fxRates,
  ]);
}
