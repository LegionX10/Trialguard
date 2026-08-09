/**
 * Notification scheduling.
 *
 * expo-notifications is mocked (see jest.setup.js), so these tests assert on
 * the *decisions* the service makes: when to schedule, what date it hands the
 * OS, what wording it uses, and when it correctly declines to schedule at all.
 */

import * as Notifications from 'expo-notifications';

import {
  buildReminderContent,
  cancelReminder,
  rescheduleAll,
  scheduleReminder,
} from '../src/services/notifications';
import { DEFAULT_SETTINGS } from '../src/services/storage';
import type { Settings, Subscription } from '../src/types';

const NOW = new Date('2026-06-01T00:00:00.000Z');

function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub-1',
    name: 'Netflix',
    cost: 10.99,
    currency: 'GBP',
    cycle: 'monthly',
    renewalDate: '2026-06-10T12:00:00.000Z',
    status: 'active',
    category: 'streaming',
    reminderLeadHours: null,
    autoRenew: true,
    notificationId: null,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    cancelledAt: null,
    ...overrides,
  };
}

const settings: Settings = { ...DEFAULT_SETTINGS, reminderTimeOfDay: null };

beforeEach(() => {
  jest.clearAllMocks();
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
    canAskAgain: true,
    status: 'granted',
  });
  (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
    'notification-id',
  );
});

describe('buildReminderContent', () => {
  const renewal = new Date('2026-06-10T12:00:00.000Z');

  it('warns that a trial is ending', () => {
    const content = buildReminderContent(
      makeSubscription({ status: 'trial' }),
      renewal,
      48,
    );
    expect(content.title).toBe('Netflix trial ends in 2 days');
    expect(content.body).toMatch(/£10.99/);
    expect(content.body).toMatch(/Cancel now/);
  });

  it('states a renewal for a paid subscription', () => {
    const content = buildReminderContent(makeSubscription(), renewal, 48);
    expect(content.title).toBe('Netflix renews in 2 days');
    expect(content.body).toMatch(/£10.99/);
  });

  it('expresses sub-day lead times in hours', () => {
    expect(buildReminderContent(makeSubscription(), renewal, 12).title).toBe(
      'Netflix renews in 12 hours',
    );
  });

  it('omits the amount for a zero-cost trial', () => {
    const content = buildReminderContent(
      makeSubscription({ status: 'trial', cost: 0 }),
      renewal,
      24,
    );
    expect(content.body).toMatch(/free trial converts/);
  });
});

describe('scheduleReminder', () => {
  it('schedules a DATE trigger 48 hours before the charge', async () => {
    const id = await scheduleReminder(makeSubscription(), settings, NOW);

    expect(id).toBe('notification-id');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);

    const request = (Notifications.scheduleNotificationAsync as jest.Mock).mock
      .calls[0][0];
    expect(request.trigger.type).toBe('date');
    expect((request.trigger.date as Date).toISOString()).toBe(
      '2026-06-08T12:00:00.000Z',
    );
    expect(request.content.data.subscriptionId).toBe('sub-1');
  });

  it('honours a per-subscription lead time over the default', async () => {
    await scheduleReminder(makeSubscription({ reminderLeadHours: 24 }), settings, NOW);
    const request = (Notifications.scheduleNotificationAsync as jest.Mock).mock
      .calls[0][0];
    expect((request.trigger.date as Date).toISOString()).toBe(
      '2026-06-09T12:00:00.000Z',
    );
  });

  it('does not schedule for a cancelled subscription', async () => {
    const id = await scheduleReminder(
      makeSubscription({ status: 'cancelled' }),
      settings,
      NOW,
    );
    expect(id).toBeNull();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('does not schedule when reminders are switched off', async () => {
    const id = await scheduleReminder(
      makeSubscription(),
      { ...settings, notificationsEnabled: false },
      NOW,
    );
    expect(id).toBeNull();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('does not schedule without permission', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: false,
      canAskAgain: false,
      status: 'denied',
    });
    const id = await scheduleReminder(makeSubscription(), settings, NOW);
    expect(id).toBeNull();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('returns null when the reminder moment has already passed', async () => {
    // Charge is in 6 hours, so a 48-hour warning is no longer possible.
    const id = await scheduleReminder(
      makeSubscription({ renewalDate: '2026-06-01T06:00:00.000Z', autoRenew: false }),
      settings,
      NOW,
    );
    expect(id).toBeNull();
  });

  it('uses the next occurrence for a recurring subscription whose date has passed', async () => {
    await scheduleReminder(
      makeSubscription({ renewalDate: '2026-01-10T12:00:00.000Z' }),
      settings,
      NOW,
    );
    const request = (Notifications.scheduleNotificationAsync as jest.Mock).mock
      .calls[0][0];
    expect((request.trigger.date as Date).getTime()).toBeGreaterThan(NOW.getTime());
  });

  it('returns null instead of throwing when the OS call fails', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockRejectedValueOnce(
      new Error('scheduling unavailable'),
    );
    await expect(scheduleReminder(makeSubscription(), settings, NOW)).resolves.toBeNull();
  });
});

describe('cancelReminder', () => {
  it('cancels a known id', async () => {
    await cancelReminder('notif-1');
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      'notif-1',
    );
  });

  it('does nothing when there is no id', async () => {
    await cancelReminder(null);
    await cancelReminder(undefined);
    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('swallows a failure from the OS', async () => {
    (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockRejectedValueOnce(
      new Error('unknown identifier'),
    );
    await expect(cancelReminder('stale')).resolves.toBeUndefined();
  });
});

describe('rescheduleAll', () => {
  it('clears the queue then rebuilds one reminder per schedulable item', async () => {
    const items = [
      makeSubscription({ id: 'a' }),
      makeSubscription({ id: 'b', renewalDate: '2026-07-01T12:00:00.000Z' }),
      makeSubscription({ id: 'c', status: 'cancelled' }),
    ];

    const result = await rescheduleAll(items, settings, NOW);

    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    expect(result.a).toBe('notification-id');
    expect(result.b).toBe('notification-id');
    expect(result.c).toBeNull();
  });

  it('returns an entry for every subscription, even the unschedulable ones', async () => {
    const result = await rescheduleAll(
      [makeSubscription({ id: 'a', status: 'cancelled' })],
      settings,
      NOW,
    );
    expect(Object.keys(result)).toEqual(['a']);
  });
});
