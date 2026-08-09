/**
 * Billing date arithmetic.
 *
 * This is the highest-risk logic in the app: get it wrong and a reminder fires
 * on the wrong day, which is the one thing the app exists to prevent. Every
 * test pins an explicit `now` so results never depend on when the suite runs.
 */

import {
  addCycle,
  addDays,
  addMonthsClamped,
  computeReminderDate,
  cycleLengthInDays,
  daysUntil,
  effectiveRenewalDate,
  hoursUntil,
  monthlyEquivalent,
  nextRenewalOnOrAfter,
  resolveLeadHours,
  urgencyOf,
  yearlyEquivalent,
} from '../src/utils/billing';
import type { Subscription } from '../src/types';

/** Builds a subscription with sensible defaults, overridable per test. */
function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub-1',
    name: 'Test Service',
    cost: 10,
    currency: 'GBP',
    cycle: 'monthly',
    renewalDate: '2026-03-15T12:00:00.000Z',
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

describe('addMonthsClamped', () => {
  it('adds a whole month for a mid-month date', () => {
    const result = addMonthsClamped(new Date(2026, 0, 15), 1);
    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(15);
  });

  it('clamps 31 January to the last day of February', () => {
    const result = addMonthsClamped(new Date(2026, 0, 31), 1);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(28); // 2026 is not a leap year
  });

  it('clamps into a leap February correctly', () => {
    const result = addMonthsClamped(new Date(2028, 0, 31), 1);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(29);
  });

  it('rolls over the year boundary', () => {
    const result = addMonthsClamped(new Date(2026, 11, 10), 1);
    expect(result.getFullYear()).toBe(2027);
    expect(result.getMonth()).toBe(0);
  });

  it('does not mutate its input', () => {
    const original = new Date(2026, 0, 31);
    addMonthsClamped(original, 3);
    expect(original.getDate()).toBe(31);
    expect(original.getMonth()).toBe(0);
  });
});

describe('addCycle', () => {
  const base = new Date(2026, 5, 10); // 10 June 2026

  it('advances a weekly cycle by 7 days', () => {
    expect(addCycle(base, 'weekly').getDate()).toBe(17);
  });

  it('advances a monthly cycle by one month', () => {
    expect(addCycle(base, 'monthly').getMonth()).toBe(6);
  });

  it('advances a quarterly cycle by three months', () => {
    expect(addCycle(base, 'quarterly').getMonth()).toBe(8);
  });

  it('advances a yearly cycle by twelve months', () => {
    expect(addCycle(base, 'yearly').getFullYear()).toBe(2027);
  });

  it('advances a custom cycle by the given number of days', () => {
    const result = addCycle(base, 'custom', 45);
    expect(Math.round((result.getTime() - base.getTime()) / 86_400_000)).toBe(45);
  });

  it('treats a zero or negative custom interval as one day', () => {
    expect(addCycle(base, 'custom', 0).getDate()).toBe(11);
  });
});

describe('nextRenewalOnOrAfter', () => {
  it('leaves a future date untouched', () => {
    const renewal = new Date(2026, 8, 1);
    const now = new Date(2026, 7, 1);
    expect(nextRenewalOnOrAfter(renewal, 'monthly', undefined, now).getTime()).toBe(
      renewal.getTime(),
    );
  });

  it('rolls a past monthly renewal forward to the next future one', () => {
    const renewal = new Date(2026, 0, 15); // 15 Jan
    const now = new Date(2026, 3, 20); // 20 Apr
    const next = nextRenewalOnOrAfter(renewal, 'monthly', undefined, now);
    expect(next.getMonth()).toBe(4); // May
    expect(next.getDate()).toBe(15);
    expect(next.getTime()).toBeGreaterThan(now.getTime());
  });

  it('rolls a yearly renewal forward across several years', () => {
    const renewal = new Date(2020, 2, 1);
    const now = new Date(2026, 5, 1);
    const next = nextRenewalOnOrAfter(renewal, 'yearly', undefined, now);
    expect(next.getFullYear()).toBe(2027);
    expect(next.getMonth()).toBe(2);
  });

  it('terminates rather than looping forever on a degenerate interval', () => {
    const next = nextRenewalOnOrAfter(
      new Date(2000, 0, 1),
      'custom',
      1,
      new Date(2026, 0, 1),
    );
    // The 1000-iteration guard stops before reaching the future here; the point
    // of the test is that the call returns at all.
    expect(next).toBeInstanceOf(Date);
  });
});

describe('effectiveRenewalDate', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');

  it('rolls forward for an auto-renewing subscription', () => {
    const sub = makeSubscription({ renewalDate: '2026-01-15T12:00:00.000Z' });
    expect(effectiveRenewalDate(sub, now).getTime()).toBeGreaterThan(now.getTime());
  });

  it('keeps the original date for a one-off entry so a lapse stays visible', () => {
    const sub = makeSubscription({
      renewalDate: '2026-01-15T12:00:00.000Z',
      autoRenew: false,
    });
    expect(effectiveRenewalDate(sub, now).toISOString()).toBe(
      '2026-01-15T12:00:00.000Z',
    );
  });

  it('keeps the original date for a cancelled subscription', () => {
    const sub = makeSubscription({
      renewalDate: '2026-01-15T12:00:00.000Z',
      status: 'cancelled',
    });
    expect(effectiveRenewalDate(sub, now).toISOString()).toBe(
      '2026-01-15T12:00:00.000Z',
    );
  });
});

describe('daysUntil / hoursUntil', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');

  it('counts whole days ahead', () => {
    expect(daysUntil(new Date('2026-06-04T00:00:00.000Z'), now)).toBe(3);
  });

  it('returns a negative value for a past date', () => {
    expect(daysUntil(new Date('2026-05-30T00:00:00.000Z'), now)).toBe(-2);
  });

  it('counts hours ahead', () => {
    expect(hoursUntil(new Date('2026-06-01T10:30:00.000Z'), now)).toBe(10);
  });
});

describe('computeReminderDate', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');
  const renewal = new Date('2026-06-10T12:00:00.000Z');

  it('fires exactly the lead time before the charge by default', () => {
    const reminder = computeReminderDate(renewal, 48, null, now);
    expect(reminder).not.toBeNull();
    expect(renewal.getTime() - reminder!.getTime()).toBe(48 * 60 * 60 * 1000);
  });

  it('honours a 24-hour lead time', () => {
    const reminder = computeReminderDate(renewal, 24, null, now);
    expect(renewal.getTime() - reminder!.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('moves the reminder to the pinned time of day', () => {
    const reminder = computeReminderDate(renewal, 48, { hour: 9, minute: 0 }, now);
    expect(reminder!.getHours()).toBe(9);
    expect(reminder!.getMinutes()).toBe(0);
  });

  it('never pins the reminder past the charge itself', () => {
    const reminder = computeReminderDate(renewal, 1, { hour: 23, minute: 59 }, now);
    expect(reminder!.getTime()).toBeLessThanOrEqual(renewal.getTime());
  });

  it('returns null when the reminder moment has already passed', () => {
    const soon = new Date('2026-06-01T06:00:00.000Z');
    expect(computeReminderDate(soon, 48, null, now)).toBeNull();
  });

  it('returns null when the charge itself is in the past', () => {
    const past = new Date('2026-05-01T00:00:00.000Z');
    expect(computeReminderDate(past, 48, null, now)).toBeNull();
  });
});

describe('resolveLeadHours', () => {
  it('falls back to the app default when the subscription has none', () => {
    expect(resolveLeadHours(makeSubscription({ reminderLeadHours: null }), 48)).toBe(48);
  });

  it('prefers the per-subscription override', () => {
    expect(resolveLeadHours(makeSubscription({ reminderLeadHours: 12 }), 48)).toBe(12);
  });
});

describe('urgencyOf', () => {
  const now = new Date('2026-06-01T00:00:00.000Z');

  it('flags a past date as overdue', () => {
    expect(urgencyOf(new Date('2026-05-31T00:00:00.000Z'), now)).toBe('overdue');
  });

  it('flags anything inside 48 hours as imminent', () => {
    expect(urgencyOf(new Date('2026-06-02T12:00:00.000Z'), now)).toBe('imminent');
  });

  it('treats exactly 48 hours as still imminent', () => {
    expect(urgencyOf(new Date('2026-06-03T00:00:00.000Z'), now)).toBe('imminent');
  });

  it('flags the rest of the week as soon', () => {
    expect(urgencyOf(new Date('2026-06-05T00:00:00.000Z'), now)).toBe('soon');
  });

  it('flags anything beyond a week as later', () => {
    expect(urgencyOf(new Date('2026-07-01T00:00:00.000Z'), now)).toBe('later');
  });
});

describe('cost normalisation', () => {
  it('leaves a monthly cost unchanged', () => {
    expect(monthlyEquivalent(10, 'monthly')).toBeCloseTo(10, 5);
  });

  it('spreads a yearly cost across twelve months', () => {
    expect(monthlyEquivalent(120, 'yearly')).toBeCloseTo(10, 1);
  });

  it('scales a weekly cost up to a month', () => {
    expect(monthlyEquivalent(5, 'weekly')).toBeCloseTo(21.74, 1);
  });

  it('handles a custom interval', () => {
    expect(monthlyEquivalent(15, 'custom', 15)).toBeCloseTo(30.44, 1);
  });

  it('annualises a monthly cost', () => {
    expect(yearlyEquivalent(10, 'monthly')).toBeCloseTo(120, 0);
  });

  it('leaves a yearly cost unchanged when annualised', () => {
    expect(yearlyEquivalent(99, 'yearly')).toBeCloseTo(99, 5);
  });
});

describe('cycleLengthInDays', () => {
  it('returns 7 for weekly', () => expect(cycleLengthInDays('weekly')).toBe(7));
  it('returns the custom interval for custom', () =>
    expect(cycleLengthInDays('custom', 45)).toBe(45));
  it('never returns less than one day', () =>
    expect(cycleLengthInDays('custom', -5)).toBe(1));
});

describe('addDays', () => {
  it('adds days without mutating the input', () => {
    const original = new Date(2026, 0, 1);
    const result = addDays(original, 10);
    expect(result.getDate()).toBe(11);
    expect(original.getDate()).toBe(1);
  });

  it('subtracts with a negative value', () => {
    expect(addDays(new Date(2026, 0, 10), -9).getDate()).toBe(1);
  });
});
