/**
 * Local notification scheduling (expo-notifications, SDK 57).
 *
 * The app's core promise is a heads-up before money leaves the user's account,
 * so this module owns the whole lifecycle: permission, the Android channel, and
 * scheduling / cancelling one reminder per subscription.
 *
 * Only *local* notifications are used — no push server, no device tokens. That
 * keeps the app fully offline and means it works in Expo Go on both platforms.
 *
 * Every exported function is defensive: notification failures must never take
 * the app down, they degrade to "reminder not set" and the UI says so.
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { NOTIFICATION_CHANNEL_ID } from '../constants';
import type { Settings, Subscription } from '../types';
import {
  computeReminderDate,
  effectiveRenewalDate,
  resolveLeadHours,
} from '../utils/billing';
import { formatMoney } from '../utils/format';

/** Notifications are unsupported on web; every entry point checks this. */
const isSupported = Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * Foreground presentation. Without this, a notification that fires while the
 * app is open is delivered silently and the user misses the warning.
 */
export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Creates the Android channel. Required on Android 8+ for the notification to
 * be visible at all, and it must exist before anything is scheduled.
 */
export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'Renewal reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4338CA',
      description: 'Alerts before a free trial converts or a subscription renews.',
    });
  } catch (error) {
    console.warn('[notifications] could not create Android channel', error);
  }
}

/** Asks for permission, returning whether reminders can actually be delivered. */
export async function requestPermission(): Promise<boolean> {
  if (!isSupported) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    // `canAskAgain === false` means the user permanently denied it in OS settings.
    if (!current.canAskAgain) return false;
    const requested = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    });
    return requested.granted;
  } catch (error) {
    console.warn('[notifications] permission request failed', error);
    return false;
  }
}

export async function hasPermission(): Promise<boolean> {
  if (!isSupported) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    return current.granted;
  } catch {
    return false;
  }
}

/**
 * Builds the notification copy. Pure and exported so the wording is unit tested
 * without touching the native module.
 */
export function buildReminderContent(
  sub: Subscription,
  renewalDate: Date,
  leadHours: number,
): { title: string; body: string } {
  const when =
    leadHours % 24 === 0 && leadHours >= 24
      ? `${leadHours / 24} day${leadHours / 24 === 1 ? '' : 's'}`
      : `${leadHours} hours`;

  if (sub.status === 'trial') {
    return {
      title: `${sub.name} trial ends in ${when}`,
      body:
        sub.cost > 0
          ? `You will be charged ${formatMoney(sub.cost, sub.currency)} on ${renewalDate.toLocaleDateString()}. Cancel now if you do not want it.`
          : `Your free trial converts on ${renewalDate.toLocaleDateString()}. Cancel now if you do not want it.`,
    };
  }

  return {
    title: `${sub.name} renews in ${when}`,
    body: `${formatMoney(sub.cost, sub.currency)} is due on ${renewalDate.toLocaleDateString()}.`,
  };
}

/**
 * Schedules the reminder for one subscription.
 *
 * Returns the notification id to store on the subscription, or `null` when no
 * reminder was scheduled (cancelled entry, notifications off, no permission, or
 * the reminder moment has already passed).
 */
export async function scheduleReminder(
  sub: Subscription,
  settings: Settings,
  now: Date = new Date(),
): Promise<string | null> {
  if (!isSupported) return null;
  if (!settings.notificationsEnabled) return null;
  if (sub.status === 'cancelled') return null;

  const granted = await hasPermission();
  if (!granted) return null;

  const renewalDate = effectiveRenewalDate(sub, now);
  const leadHours = resolveLeadHours(sub, settings.defaultLeadHours);
  const fireAt = computeReminderDate(
    renewalDate,
    leadHours,
    settings.reminderTimeOfDay,
    now,
  );
  if (!fireAt) return null;

  try {
    const content = buildReminderContent(sub, renewalDate, leadHours);
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: content.title,
        body: content.body,
        // Lets a tap on the notification deep-link to the right detail screen.
        data: { subscriptionId: sub.id },
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireAt,
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL_ID } : {}),
      },
    });
  } catch (error) {
    console.warn(`[notifications] failed to schedule for ${sub.name}`, error);
    return null;
  }
}

/** Cancels a previously scheduled reminder. Safe to call with a stale id. */
export async function cancelReminder(notificationId?: string | null): Promise<void> {
  if (!isSupported || !notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.warn('[notifications] failed to cancel', error);
  }
}

/**
 * Cancels then re-creates the reminder for one subscription.
 * Used after any edit that can move the charge date.
 */
export async function rescheduleReminder(
  sub: Subscription,
  settings: Settings,
  now: Date = new Date(),
): Promise<string | null> {
  await cancelReminder(sub.notificationId);
  return scheduleReminder(sub, settings, now);
}

/**
 * Rebuilds every reminder from scratch.
 *
 * Needed after changes with global reach (toggling notifications, changing the
 * default lead time or reminder hour) and on cold start, because a recurring
 * subscription's next charge may have rolled over while the app was closed.
 *
 * Returns a map of subscription id -> new notification id so the caller can
 * write the ids back into state.
 */
export async function rescheduleAll(
  subscriptions: Subscription[],
  settings: Settings,
  now: Date = new Date(),
): Promise<Record<string, string | null>> {
  const result: Record<string, string | null> = {};
  if (!isSupported) return result;

  try {
    // One bulk cancel is cheaper and cannot leave orphans behind from ids that
    // were lost (e.g. app data restored from a backup).
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('[notifications] bulk cancel failed', error);
  }

  for (const sub of subscriptions) {
    // Pass a subscription with no stale id so `scheduleReminder` starts clean.
    result[sub.id] = await scheduleReminder({ ...sub, notificationId: null }, settings, now);
  }
  return result;
}

/** Diagnostic used by the Settings screen to prove reminders are queued. */
export async function getScheduledCount(): Promise<number> {
  if (!isSupported) return 0;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.length;
  } catch {
    return 0;
  }
}

/**
 * Fires a notification a few seconds from now so the user can confirm the
 * permission/channel setup works on their device without waiting 48 hours.
 */
export async function sendTestReminder(): Promise<boolean> {
  if (!isSupported) return false;
  const granted = await requestPermission();
  if (!granted) return false;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'TrialGuard test reminder',
        body: 'Reminders are working. Real alerts arrive before you are charged.',
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        repeats: false,
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL_ID } : {}),
      },
    });
    return true;
  } catch (error) {
    console.warn('[notifications] test reminder failed', error);
    return false;
  }
}
