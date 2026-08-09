/**
 * Persistence layer.
 *
 * The round trip has to survive real data, and — more importantly — a corrupt
 * store must never stop the app from starting.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '../src/constants';
import {
  DEFAULT_SETTINGS,
  clearAll,
  loadSettings,
  loadSubscriptions,
  saveSettings,
  saveSubscriptions,
} from '../src/services/storage';
import type { Subscription } from '../src/types';

function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'a',
    name: 'Netflix',
    cost: 10.99,
    currency: 'GBP',
    cycle: 'monthly',
    renewalDate: '2026-09-01T00:00:00.000Z',
    status: 'active',
    category: 'streaming',
    reminderLeadHours: null,
    autoRenew: true,
    notificationId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    cancelledAt: null,
    ...overrides,
  };
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('subscriptions', () => {
  it('returns an empty list when nothing has been saved', async () => {
    expect(await loadSubscriptions()).toEqual([]);
  });

  it('round-trips a saved list', async () => {
    await saveSubscriptions([
      makeSubscription(),
      makeSubscription({ id: 'b', name: 'Spotify' }),
    ]);
    const loaded = await loadSubscriptions();
    expect(loaded).toHaveLength(2);
    expect(loaded[1].name).toBe('Spotify');
  });

  it('ignores a stored value that is not an array', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.subscriptions,
      JSON.stringify({ oops: true }),
    );
    expect(await loadSubscriptions()).toEqual([]);
  });

  it('drops unreadable rows but keeps the valid ones', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.subscriptions,
      JSON.stringify([
        makeSubscription({ id: 'good' }),
        { id: 'no-name' },
        { name: 'no-id' },
        { id: 'bad-date', name: 'X', renewalDate: 'not-a-date' },
        null,
      ]),
    );
    const loaded = await loadSubscriptions();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('good');
  });

  it('substitutes defaults for missing optional fields', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.subscriptions,
      JSON.stringify([
        { id: 'x', name: 'Partial', renewalDate: '2026-09-01T00:00:00.000Z' },
      ]),
    );
    const [loaded] = await loadSubscriptions();
    expect(loaded.cost).toBe(0);
    expect(loaded.currency).toBe('GBP');
    expect(loaded.cycle).toBe('monthly');
    expect(loaded.status).toBe('active');
    expect(loaded.autoRenew).toBe(true);
  });

  it('falls back to a known cycle when the stored one is nonsense', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.subscriptions,
      JSON.stringify([
        {
          id: 'x',
          name: 'X',
          renewalDate: '2026-09-01T00:00:00.000Z',
          cycle: 'fortnightly',
        },
      ]),
    );
    const [loaded] = await loadSubscriptions();
    expect(loaded.cycle).toBe('monthly');
  });
});

describe('settings', () => {
  it('returns the defaults when nothing is stored', async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('defaults the warning window to 48 hours, as the app promises', () => {
    expect(DEFAULT_SETTINGS.defaultLeadHours).toBe(48);
  });

  it('round-trips saved settings', async () => {
    await saveSettings({
      ...DEFAULT_SETTINGS,
      homeCurrency: 'USD',
      defaultLeadHours: 24,
    });
    const loaded = await loadSettings();
    expect(loaded.homeCurrency).toBe('USD');
    expect(loaded.defaultLeadHours).toBe(24);
  });

  it('merges a partial stored object over the defaults', async () => {
    // Simulates settings written by an older version that lacked newer keys.
    await AsyncStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ themeMode: 'dark' }),
    );
    const loaded = await loadSettings();
    expect(loaded.themeMode).toBe('dark');
    expect(loaded.defaultLeadHours).toBe(DEFAULT_SETTINGS.defaultLeadHours);
    expect(loaded.notificationsEnabled).toBe(true);
  });
});

describe('clearAll', () => {
  it('removes every key the app owns', async () => {
    await saveSubscriptions([makeSubscription()]);
    await saveSettings({ ...DEFAULT_SETTINGS, homeCurrency: 'USD' });

    await clearAll();

    expect(await loadSubscriptions()).toEqual([]);
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
