/**
 * Derived views over the subscription list.
 *
 * Screens stay declarative by asking for the shape they need instead of doing
 * filtering/aggregation inline. All pure, so they are unit tested directly.
 */

import type { Subscription } from '../types';
import {
  byNextRenewal,
  effectiveRenewalDate,
  monthlyEquivalent,
  urgencyOf,
  yearlyEquivalent,
} from './billing';

export type ListFilter = 'all' | 'trials' | 'active' | 'cancelled';

/** Applies the tab filter, the search box, and the default sort order. */
export function filterSubscriptions(
  items: Subscription[],
  filter: ListFilter,
  query: string,
  now: Date = new Date(),
): Subscription[] {
  const needle = query.trim().toLowerCase();

  return items
    .filter((item) => {
      switch (filter) {
        case 'trials':
          return item.status === 'trial';
        case 'active':
          return item.status === 'active';
        case 'cancelled':
          return item.status === 'cancelled';
        case 'all':
        default:
          // "All" means everything the user still pays for.
          return item.status !== 'cancelled';
      }
    })
    .filter((item) => {
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.category.toLowerCase().includes(needle) ||
        (item.notes ?? '').toLowerCase().includes(needle)
      );
    })
    .sort(byNextRenewal(now));
}

export interface UrgentSummary {
  /** Renewing within the 48-hour warning window. */
  imminent: Subscription[];
  /** Renewing within 7 days (excludes `imminent`). */
  thisWeek: Subscription[];
}

export function summariseUrgency(
  items: Subscription[],
  now: Date = new Date(),
): UrgentSummary {
  const imminent: Subscription[] = [];
  const thisWeek: Subscription[] = [];

  for (const item of items) {
    if (item.status === 'cancelled') continue;
    const urgency = urgencyOf(effectiveRenewalDate(item, now), now);
    if (urgency === 'imminent') imminent.push(item);
    else if (urgency === 'soon') thisWeek.push(item);
  }

  imminent.sort(byNextRenewal(now));
  thisWeek.sort(byNextRenewal(now));
  return { imminent, thisWeek };
}

/** Groups upcoming renewals under human headings for the timeline screen. */
export interface RenewalGroup {
  title: string;
  data: Subscription[];
}

export function groupByHorizon(
  items: Subscription[],
  now: Date = new Date(),
): RenewalGroup[] {
  const buckets: Record<string, Subscription[]> = {
    'Next 48 hours': [],
    'This week': [],
    'This month': [],
    Later: [],
  };

  for (const item of items) {
    if (item.status === 'cancelled') continue;
    const renewal = effectiveRenewalDate(item, now);
    const days = (renewal.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    if (days <= 2) buckets['Next 48 hours'].push(item);
    else if (days <= 7) buckets['This week'].push(item);
    else if (days <= 31) buckets['This month'].push(item);
    else buckets.Later.push(item);
  }

  return Object.entries(buckets)
    .filter(([, data]) => data.length > 0)
    .map(([title, data]) => ({ title, data: data.sort(byNextRenewal(now)) }));
}

export interface CategoryTotal {
  category: string;
  monthly: number;
  count: number;
  /** Share of total monthly spend, 0..1. */
  share: number;
}

/**
 * Aggregates monthly spend per category.
 *
 * `convertToHome` returns `null` when a currency cannot be converted; those
 * entries are skipped rather than counted at the wrong value, and the caller is
 * told how many were skipped.
 */
export function totalsByCategory(
  items: Subscription[],
  convertToHome: (amount: number, currency: string) => number | null,
): { totals: CategoryTotal[]; skipped: number } {
  const map = new Map<string, { monthly: number; count: number }>();
  let skipped = 0;

  for (const item of items) {
    if (item.status === 'cancelled') continue;
    const monthly = monthlyEquivalent(item.cost, item.cycle, item.customIntervalDays);
    const converted = convertToHome(monthly, item.currency);
    if (converted === null) {
      skipped += 1;
      continue;
    }
    const current = map.get(item.category) ?? { monthly: 0, count: 0 };
    map.set(item.category, {
      monthly: current.monthly + converted,
      count: current.count + 1,
    });
  }

  const grandTotal = [...map.values()].reduce((sum, entry) => sum + entry.monthly, 0);

  const totals = [...map.entries()]
    .map(([category, entry]) => ({
      category,
      monthly: entry.monthly,
      count: entry.count,
      share: grandTotal > 0 ? entry.monthly / grandTotal : 0,
    }))
    .sort((a, b) => b.monthly - a.monthly);

  return { totals, skipped };
}

export interface SpendSummary {
  monthly: number;
  yearly: number;
  /** Money committed by trials that will convert unless cancelled. */
  trialExposure: number;
  /** Number of entries whose currency could not be converted. */
  skipped: number;
}

export function summariseSpend(
  items: Subscription[],
  convertToHome: (amount: number, currency: string) => number | null,
): SpendSummary {
  let monthly = 0;
  let yearly = 0;
  let trialExposure = 0;
  let skipped = 0;

  for (const item of items) {
    if (item.status === 'cancelled') continue;

    const monthlyRaw = monthlyEquivalent(item.cost, item.cycle, item.customIntervalDays);
    const yearlyRaw = yearlyEquivalent(item.cost, item.cycle, item.customIntervalDays);
    const monthlyHome = convertToHome(monthlyRaw, item.currency);
    const yearlyHome = convertToHome(yearlyRaw, item.currency);

    if (monthlyHome === null || yearlyHome === null) {
      skipped += 1;
      continue;
    }

    monthly += monthlyHome;
    yearly += yearlyHome;

    if (item.status === 'trial') {
      const firstCharge = convertToHome(item.cost, item.currency);
      if (firstCharge !== null) trialExposure += firstCharge;
    }
  }

  return { monthly, yearly, trialExposure, skipped };
}
