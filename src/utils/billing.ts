/**
 * Billing-cycle date arithmetic.
 *
 * These functions are deliberately pure and free of React/Expo imports so they
 * can be unit tested in isolation (see `__tests__/billing.test.ts`). Every
 * function takes an explicit `now` where "today" matters, which keeps tests
 * deterministic.
 */

import type { BillingCycle, Subscription, TimeOfDay, Urgency } from '../types';

export const MS_PER_HOUR = 60 * 60 * 1000;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

/**
 * Adds `months` calendar months, clamping the day-of-month so that
 * 31 Jan + 1 month = 28/29 Feb rather than rolling into March.
 */
export function addMonthsClamped(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const targetDay = result.getDate();
  // Move to the 1st first so the intermediate value can never overflow.
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const daysInTargetMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(targetDay, daysInTargetMonth));
  return result;
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  result.setDate(result.getDate() + days);
  return result;
}

/** Number of days in one period of the given cycle (approximate for months). */
export function cycleLengthInDays(cycle: BillingCycle, customIntervalDays = 30): number {
  switch (cycle) {
    case 'weekly':
      return 7;
    case 'monthly':
      return 30.4375; // average Gregorian month, used only for spend averaging
    case 'quarterly':
      return 91.3125;
    case 'yearly':
      return 365.25;
    case 'custom':
      return Math.max(1, customIntervalDays);
  }
}

/** Advances `date` by exactly one billing period. */
export function addCycle(
  date: Date,
  cycle: BillingCycle,
  customIntervalDays = 30,
): Date {
  switch (cycle) {
    case 'weekly':
      return addDays(date, 7);
    case 'monthly':
      return addMonthsClamped(date, 1);
    case 'quarterly':
      return addMonthsClamped(date, 3);
    case 'yearly':
      return addMonthsClamped(date, 12);
    case 'custom':
      return addDays(date, Math.max(1, Math.round(customIntervalDays)));
  }
}

/**
 * Rolls a renewal date forward until it is in the future.
 *
 * A subscription the user added months ago should show its *next* charge, not a
 * stale one. Guarded with an iteration cap so a pathological interval can never
 * spin forever.
 */
export function nextRenewalOnOrAfter(
  renewalDate: Date,
  cycle: BillingCycle,
  customIntervalDays: number | undefined,
  now: Date,
): Date {
  let next = new Date(renewalDate.getTime());
  let guard = 0;
  while (next.getTime() <= now.getTime() && guard < 1000) {
    next = addCycle(next, cycle, customIntervalDays);
    guard += 1;
  }
  return next;
}

/**
 * The renewal date to display for a subscription.
 * Non-auto-renewing entries (one-off trials) keep their original date even once
 * it has passed, so the user still sees that it lapsed.
 */
export function effectiveRenewalDate(sub: Subscription, now: Date = new Date()): Date {
  const stored = new Date(sub.renewalDate);
  if (!sub.autoRenew || sub.status === 'cancelled') return stored;
  return nextRenewalOnOrAfter(stored, sub.cycle, sub.customIntervalDays, now);
}

/** Whole days between `now` and `date`; negative when `date` is in the past. */
export function daysUntil(date: Date, now: Date = new Date()): number {
  return Math.ceil((date.getTime() - now.getTime()) / MS_PER_DAY);
}

/** Hours between `now` and `date`, rounded down; negative when in the past. */
export function hoursUntil(date: Date, now: Date = new Date()): number {
  return Math.floor((date.getTime() - now.getTime()) / MS_PER_HOUR);
}

/**
 * Computes when the reminder should fire.
 *
 * By default it is exactly `leadHours` before the charge. When the user has
 * pinned a time of day, the reminder is moved to that time on the same calendar
 * day, which avoids notifications arriving at 3am.
 *
 * Returns `null` when the resulting moment is already in the past — there is no
 * point scheduling it.
 */
export function computeReminderDate(
  renewalDate: Date,
  leadHours: number,
  timeOfDay: TimeOfDay | null,
  now: Date = new Date(),
): Date | null {
  let reminder = new Date(renewalDate.getTime() - leadHours * MS_PER_HOUR);

  if (timeOfDay) {
    const pinned = new Date(reminder.getTime());
    pinned.setHours(timeOfDay.hour, timeOfDay.minute, 0, 0);
    // Pinning must never push the alert past the charge itself.
    reminder = pinned.getTime() <= renewalDate.getTime() ? pinned : reminder;
  }

  return reminder.getTime() > now.getTime() ? reminder : null;
}

/** Resolves a subscription's lead time against the app-wide default. */
export function resolveLeadHours(sub: Subscription, defaultLeadHours: number): number {
  return sub.reminderLeadHours ?? defaultLeadHours;
}

/**
 * Buckets a renewal by how close it is, used to colour-code cards.
 * `imminent` deliberately matches the 48-hour default warning window.
 */
export function urgencyOf(date: Date, now: Date = new Date()): Urgency {
  const hours = (date.getTime() - now.getTime()) / MS_PER_HOUR;
  if (hours < 0) return 'overdue';
  if (hours <= 48) return 'imminent';
  if (hours <= 7 * 24) return 'soon';
  return 'later';
}

/** Normalises a per-cycle cost into an average monthly cost. */
export function monthlyEquivalent(
  cost: number,
  cycle: BillingCycle,
  customIntervalDays = 30,
): number {
  const days = cycleLengthInDays(cycle, customIntervalDays);
  return (cost / days) * 30.4375;
}

/** Normalises a per-cycle cost into an average yearly cost. */
export function yearlyEquivalent(
  cost: number,
  cycle: BillingCycle,
  customIntervalDays = 30,
): number {
  const days = cycleLengthInDays(cycle, customIntervalDays);
  return (cost / days) * 365.25;
}

/**
 * Sorts subscriptions by how soon they renew, pushing cancelled ones to the end
 * so the list always leads with what needs attention.
 */
export function byNextRenewal(now: Date = new Date()) {
  return (a: Subscription, b: Subscription): number => {
    if (a.status === 'cancelled' && b.status !== 'cancelled') return 1;
    if (b.status === 'cancelled' && a.status !== 'cancelled') return -1;
    return (
      effectiveRenewalDate(a, now).getTime() - effectiveRenewalDate(b, now).getTime()
    );
  };
}
