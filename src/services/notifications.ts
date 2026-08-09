/**
 * Local notification scheduling (expo-notifications, SDK 57).
 *
 * The app's core promise is a heads-up before money leaves the user's account,
 * so this module owns the whole lifecycle: permission, the Android channel, and
 * scheduling / cancelling one reminder per subscription.
 *
 * Only *local* notifications are used — no push server, no device tokens.
 *
 * ## Why expo-notifications is loaded lazily
 *
 * `expo-notifications/build/index.js` re-exports `DevicePushTokenAutoRegistration.fx`,
 * which registers a device-push-token listener at module scope. That listener
 * calls `warnOfExpoGoPushUsage()`, which on Android **throws** inside Expo Go
 * (remote push was removed from Expo Go in SDK 53). The throw happens while the
 * module is being evaluated, so a plain top-level `import` crashes the whole app
 * on launch — even though this app never touches remote push.
 *
 * The module is therefore `require`d on first use and only on platforms that can
 * actually load it. Everywhere else the app runs normally with reminders
 * reported as unavailable, which the UI states plainly rather than pretending an
 * alert is scheduled.
 *
 * Every exported function is defensive: notification failures must never take
 * the app down, they degrade to "reminder not set" and the UI says so.
 */

import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

import { NOTIFICATION_CHANNEL_ID } from '../constants';
import type { Settings, Subscription } from '../types';
import {
  computeReminderDate,
  effectiveRenewalDate,
  resolveLeadHours,
} from '../utils/billing';
import { formatMoney } from '../utils/format';

type NotificationsModule = typeof import('expo-notifications');

const isNativePlatform = Platform.OS === 'ios' || Platform.OS === 'android';

/** Expo Go on Android cannot even import expo-notifications — see the note above. */
const isExpoGoAndroid = Platform.OS === 'android' && isRunningInExpoGo();

/** True when reminders can actually be scheduled on this build. */
export const notificationsSupported = isNativePlatform && !isExpoGoAndroid;

/** User-facing explanation when `notificationsSupported` is false. */
export const notificationsUnavailableReason: string | null = notificationsSupported
  ? null
  : isExpoGoAndroid
    ? 'Reminders need a development build. Expo Go on Android no longer includes the notification module, so nothing can be scheduled here.'
    : 'Reminders are only available in the Android and iOS apps.';

let cachedModule: NotificationsModule | null = null;

/** Loads expo-notifications on first use, or returns null where unsupported. */
function getNotifications(): NotificationsModule | null {
  if (!notificationsSupported) return null;
  if (!cachedModule) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cachedModule = require('expo-notifications') as NotificationsModule;
    } catch (error) {
      console.warn('[notifications] module unavailable on this build', error);
      return null;
    }
  }
  return cachedModule;
}

/**
 * Foreground presentation. Without this, a notification that fires while the
 * app is open is delivered silently and the user misses the warning.
 */
export function configureNotificationHandler(): void {
  const notifications = getNotifications();
  if (!notifications) return;
  notifications.setNotificationHandler({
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
  const notifications = getNotifications();
  if (!notifications) return;
  try {
    await notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'Renewal reminders',
      importance: notifications.AndroidImportance.HIGH,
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
  const notifications = getNotifications();
  if (!notifications) return false;
  try {
    const current = await notifications.getPermissionsAsync();
    if (current.granted) return true;
    // `canAskAgain === false` means the user permanently denied it in OS settings.
    if (!current.canAskAgain) return false;
    const requested = await notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    });
    return requested.granted;
  } catch (error) {
    console.warn('[notifications] permission request failed', error);
    return false;
  }
}

export async function hasPermission(): Promise<boolean> {
  const notifications = getNotifications();
  if (!notifications) return false;
  try {
    const current = await notifications.getPermissionsAsync();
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
 * reminder was scheduled (unsupported build, cancelled entry, notifications off,
 * no permission, or the reminder moment has already passed).
 */
export async function scheduleReminder(
  sub: Subscription,
  settings: Settings,
  now: Date = new Date(),
): Promise<string | null> {
  const notifications = getNotifications();
  if (!notifications) return null;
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
    return await notifications.scheduleNotificationAsync({
      content: {
        title: content.title,
        body: content.body,
        // Lets a tap on the notification deep-link to the right detail screen.
        data: { subscriptionId: sub.id },
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL_ID } : {}),
      },
      trigger: {
        type: notifications.SchedulableTriggerInputTypes.DATE,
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
  if (!notificationId) return;
  const notifications = getNotifications();
  if (!notifications) return;
  try {
    await notifications.cancelScheduledNotificationAsync(notificationId);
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
  const notifications = getNotifications();
  if (!notifications) return result;

  try {
    // One bulk cancel is cheaper and cannot leave orphans behind from ids that
    // were lost (e.g. app data restored from a backup).
    await notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('[notifications] bulk cancel failed', error);
  }

  for (const sub of subscriptions) {
    // Pass a subscription with no stale id so `scheduleReminder` starts clean.
    result[sub.id] = await scheduleReminder(
      { ...sub, notificationId: null },
      settings,
      now,
    );
  }
  return result;
}

/** Diagnostic used by the Settings screen to prove reminders are queued. */
export async function getScheduledCount(): Promise<number> {
  const notifications = getNotifications();
  if (!notifications) return 0;
  try {
    const scheduled = await notifications.getAllScheduledNotificationsAsync();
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
  const notifications = getNotifications();
  if (!notifications) return false;
  const granted = await requestPermission();
  if (!granted) return false;
  try {
    await notifications.scheduleNotificationAsync({
      content: {
        title: 'TrialGuard test reminder',
        body: 'Reminders are working. Real alerts arrive before you are charged.',
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL_ID } : {}),
      },
      trigger: {
        type: notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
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

/**
 * Subscribes to notification taps so the app can deep-link to the subscription
 * the reminder was about. Returns null where notifications are unsupported.
 */
export function addNotificationResponseListener(
  onSubscriptionTapped: (subscriptionId: string) => void,
): { remove: () => void } | null {
  const notifications = getNotifications();
  if (!notifications) return null;
  try {
    return notifications.addNotificationResponseReceivedListener((response) => {
      const id = response.notification.request.content.data?.subscriptionId;
      if (typeof id === 'string') onSubscriptionTapped(id);
    });
  } catch (error) {
    console.warn('[notifications] could not attach response listener', error);
    return null;
  }
}
