/**
 * Display formatting helpers. Pure functions, unit tested alongside `billing`.
 */

import { currencySymbol } from '../constants';
import { daysUntil, hoursUntil } from './billing';

/** "£9.99" — kept manual rather than Intl so output is identical on every device. */
export function formatMoney(amount: number, currency: string): string {
  const symbol = currencySymbol(currency);
  const rounded = Math.abs(amount) < 0.005 ? 0 : amount;
  // Yen has no minor units in practice; everything else gets 2 decimals.
  const decimals = currency === 'JPY' ? 0 : 2;
  return `${symbol}${rounded.toFixed(decimals)}`;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "12 Mar 2026" */
export function formatDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "Thu 12 Mar, 09:00" */
export function formatDateTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}, ${hh}:${mm}`;
}

/** "09:00" */
export function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Human countdown used on list cards: "in 3 days", "tomorrow", "in 5 hours",
 * "today", or "2 days ago".
 */
export function formatCountdown(date: Date, now: Date = new Date()): string {
  const hours = hoursUntil(date, now);
  if (hours < 0) {
    const daysPast = Math.abs(daysUntil(date, now));
    if (daysPast === 0) return 'earlier today';
    return daysPast === 1 ? 'yesterday' : `${daysPast} days ago`;
  }
  if (hours < 1) return 'within the hour';
  if (hours < 24) return `in ${hours} hour${hours === 1 ? '' : 's'}`;
  const days = daysUntil(date, now);
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

/** "48 hours before" / "2 days before" for the reminder summary line. */
export function formatLeadTime(hours: number): string {
  if (hours % 24 === 0 && hours >= 24) {
    const days = hours / 24;
    return `${days} day${days === 1 ? '' : 's'} before`;
  }
  return `${hours} hour${hours === 1 ? '' : 's'} before`;
}

export function cycleLabel(cycle: string, customIntervalDays?: number): string {
  switch (cycle) {
    case 'weekly':
      return 'Weekly';
    case 'monthly':
      return 'Monthly';
    case 'quarterly':
      return 'Quarterly';
    case 'yearly':
      return 'Yearly';
    case 'custom':
      return `Every ${customIntervalDays ?? 30} days`;
    default:
      return cycle;
  }
}

/** Two-letter monogram used by the avatar tile on list rows. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Converts a `Date` to the `YYYY-MM-DD` form used for date-only comparisons. */
export function toDateKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}
