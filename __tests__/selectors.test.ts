/**
 * Derived list views, formatting and form validation.
 *
 * These drive what the user actually sees on Home, Upcoming and Insights, so
 * filtering, sorting and the "cannot convert this currency" path all matter.
 */

import type { Subscription, SubscriptionDraft } from '../src/types';
import {
  filterSubscriptions,
  groupByHorizon,
  summariseSpend,
  summariseUrgency,
  totalsByCategory,
} from '../src/utils/selectors';
import {
  formatCountdown,
  formatLeadTime,
  formatMoney,
  initialsOf,
} from '../src/utils/format';
import { hasErrors, parseCost, validateDraft } from '../src/utils/validation';

const NOW = new Date('2026-06-01T00:00:00.000Z');

function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: Math.random().toString(36).slice(2),
    name: 'Service',
    cost: 10,
    currency: 'GBP',
    cycle: 'monthly',
    renewalDate: '2026-06-20T00:00:00.000Z',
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

/** Identity conversion — everything is already in the home currency. */
const identity = (amount: number) => amount;

describe('filterSubscriptions', () => {
  const items = [
    makeSubscription({ id: '1', name: 'Netflix', status: 'active' }),
    makeSubscription({ id: '2', name: 'Spotify', status: 'trial' }),
    makeSubscription({ id: '3', name: 'Old Gym', status: 'cancelled' }),
  ];

  it('hides cancelled entries under the default filter', () => {
    const result = filterSubscriptions(items, 'all', '', NOW);
    expect(result.map((item) => item.id).sort()).toEqual(['1', '2']);
  });

  it('shows only trials', () => {
    expect(filterSubscriptions(items, 'trials', '', NOW)).toHaveLength(1);
  });

  it('shows only cancelled entries', () => {
    expect(filterSubscriptions(items, 'cancelled', '', NOW)[0].name).toBe('Old Gym');
  });

  it('matches the search term case-insensitively', () => {
    expect(filterSubscriptions(items, 'all', 'NETF', NOW)).toHaveLength(1);
  });

  it('searches notes as well as names', () => {
    const withNote = [makeSubscription({ name: 'Thing', notes: 'cancel via website' })];
    expect(filterSubscriptions(withNote, 'all', 'website', NOW)).toHaveLength(1);
  });

  it('returns nothing when the search matches nothing', () => {
    expect(filterSubscriptions(items, 'all', 'zzz', NOW)).toHaveLength(0);
  });

  it('sorts by soonest renewal first', () => {
    const unsorted = [
      makeSubscription({ id: 'late', renewalDate: '2026-08-01T00:00:00.000Z' }),
      makeSubscription({ id: 'early', renewalDate: '2026-06-05T00:00:00.000Z' }),
    ];
    expect(filterSubscriptions(unsorted, 'all', '', NOW)[0].id).toBe('early');
  });
});

describe('summariseUrgency', () => {
  it('splits imminent from later-this-week', () => {
    const items = [
      makeSubscription({ id: 'now', renewalDate: '2026-06-02T00:00:00.000Z' }),
      makeSubscription({ id: 'week', renewalDate: '2026-06-05T00:00:00.000Z' }),
      makeSubscription({ id: 'far', renewalDate: '2026-07-05T00:00:00.000Z' }),
    ];
    const result = summariseUrgency(items, NOW);
    expect(result.imminent.map((i) => i.id)).toEqual(['now']);
    expect(result.thisWeek.map((i) => i.id)).toEqual(['week']);
  });

  it('ignores cancelled entries', () => {
    const items = [
      makeSubscription({ renewalDate: '2026-06-02T00:00:00.000Z', status: 'cancelled' }),
    ];
    expect(summariseUrgency(items, NOW).imminent).toHaveLength(0);
  });
});

describe('groupByHorizon', () => {
  it('buckets renewals into time horizons and drops empty ones', () => {
    const items = [
      makeSubscription({ renewalDate: '2026-06-02T00:00:00.000Z' }),
      makeSubscription({ renewalDate: '2026-06-20T00:00:00.000Z' }),
    ];
    const groups = groupByHorizon(items, NOW);
    expect(groups.map((group) => group.title)).toEqual(['Next 48 hours', 'This month']);
  });

  it('returns nothing when there is nothing to show', () => {
    expect(groupByHorizon([], NOW)).toEqual([]);
  });
});

describe('summariseSpend', () => {
  it('totals monthly and yearly commitment', () => {
    const items = [
      makeSubscription({ cost: 10, cycle: 'monthly' }),
      makeSubscription({ cost: 120, cycle: 'yearly' }),
    ];
    const result = summariseSpend(items, identity);
    expect(result.monthly).toBeCloseTo(20, 0);
    expect(result.yearly).toBeCloseTo(240, 0);
  });

  it('counts what trials will cost once they convert', () => {
    const items = [makeSubscription({ status: 'trial', cost: 15 })];
    expect(summariseSpend(items, identity).trialExposure).toBe(15);
  });

  it('excludes cancelled entries', () => {
    const items = [makeSubscription({ cost: 10, status: 'cancelled' })];
    expect(summariseSpend(items, identity).monthly).toBe(0);
  });

  it('skips — rather than misreports — entries it cannot convert', () => {
    const items = [
      makeSubscription({ cost: 10, currency: 'GBP' }),
      makeSubscription({ cost: 10, currency: 'JPY' }),
    ];
    const result = summariseSpend(items, (amount, currency) =>
      currency === 'GBP' ? amount : null,
    );
    expect(result.skipped).toBe(1);
    expect(result.monthly).toBeCloseTo(10, 5);
  });
});

describe('totalsByCategory', () => {
  it('aggregates per category with shares that sum to one', () => {
    const items = [
      makeSubscription({ category: 'streaming', cost: 30 }),
      makeSubscription({ category: 'streaming', cost: 10 }),
      makeSubscription({ category: 'music', cost: 10 }),
    ];
    const { totals } = totalsByCategory(items, identity);

    expect(totals[0].category).toBe('streaming');
    expect(totals[0].count).toBe(2);
    expect(totals[0].monthly).toBeCloseTo(40, 0);
    expect(totals.reduce((sum, entry) => sum + entry.share, 0)).toBeCloseTo(1, 5);
  });

  it('reports how many entries were skipped for lack of a rate', () => {
    const { totals, skipped } = totalsByCategory(
      [makeSubscription({ currency: 'JPY' })],
      () => null,
    );
    expect(totals).toHaveLength(0);
    expect(skipped).toBe(1);
  });
});

describe('formatting', () => {
  it('formats money with the right symbol', () => {
    expect(formatMoney(10.5, 'GBP')).toBe('£10.50');
    expect(formatMoney(10.5, 'USD')).toBe('$10.50');
  });

  it('formats yen without decimals', () => {
    expect(formatMoney(1500, 'JPY')).toBe('¥1500');
  });

  it('describes lead times in the largest sensible unit', () => {
    expect(formatLeadTime(48)).toBe('2 days before');
    expect(formatLeadTime(24)).toBe('1 day before');
    expect(formatLeadTime(12)).toBe('12 hours before');
  });

  it('produces a human countdown', () => {
    expect(formatCountdown(new Date('2026-06-02T00:00:00.000Z'), NOW)).toBe('tomorrow');
    expect(formatCountdown(new Date('2026-06-04T00:00:00.000Z'), NOW)).toBe('in 3 days');
    expect(formatCountdown(new Date('2026-06-01T05:00:00.000Z'), NOW)).toBe(
      'in 5 hours',
    );
    expect(formatCountdown(new Date('2026-05-30T00:00:00.000Z'), NOW)).toBe(
      '2 days ago',
    );
  });

  it('builds initials from a name', () => {
    expect(initialsOf('Netflix')).toBe('NE');
    expect(initialsOf('Amazon Prime')).toBe('AP');
    expect(initialsOf('   ')).toBe('?');
  });
});

describe('validateDraft', () => {
  function makeDraft(overrides: Partial<SubscriptionDraft> = {}): SubscriptionDraft {
    return {
      name: 'Netflix',
      cost: '10.99',
      currency: 'GBP',
      cycle: 'monthly',
      customIntervalDays: '30',
      renewalDate: '2026-07-01T00:00:00.000Z',
      status: 'trial',
      category: 'streaming',
      notes: '',
      reminderLeadHours: null,
      autoRenew: true,
      ...overrides,
    };
  }

  it('accepts a valid draft', () => {
    expect(hasErrors(validateDraft(makeDraft()))).toBe(false);
  });

  it('rejects an empty name', () => {
    expect(validateDraft(makeDraft({ name: '   ' })).name).toBeDefined();
  });

  it('rejects a missing cost', () => {
    expect(validateDraft(makeDraft({ cost: '' })).cost).toBeDefined();
  });

  it('rejects a non-numeric cost', () => {
    expect(validateDraft(makeDraft({ cost: 'ten' })).cost).toBeDefined();
  });

  it('rejects a negative cost', () => {
    expect(validateDraft(makeDraft({ cost: '-5' })).cost).toBeDefined();
  });

  it('accepts a zero cost, which a free trial legitimately has', () => {
    expect(validateDraft(makeDraft({ cost: '0' })).cost).toBeUndefined();
  });

  it('rejects a bad custom interval only when the cycle is custom', () => {
    expect(
      validateDraft(makeDraft({ cycle: 'monthly', customIntervalDays: 'abc' }))
        .customIntervalDays,
    ).toBeUndefined();
    expect(
      validateDraft(makeDraft({ cycle: 'custom', customIntervalDays: 'abc' }))
        .customIntervalDays,
    ).toBeDefined();
  });

  it('rejects an invalid renewal date', () => {
    expect(validateDraft(makeDraft({ renewalDate: 'nope' })).renewalDate).toBeDefined();
  });

  it('rejects over-long notes', () => {
    expect(validateDraft(makeDraft({ notes: 'x'.repeat(501) })).notes).toBeDefined();
  });
});

describe('parseCost', () => {
  it('parses a plain decimal', () => expect(parseCost('10.99')).toBe(10.99));
  it('accepts a comma decimal separator', () => expect(parseCost('10,99')).toBe(10.99));
  it('rounds to two places', () => expect(parseCost('10.999')).toBe(11));
  it('returns zero for nonsense', () => expect(parseCost('abc')).toBe(0));
});
