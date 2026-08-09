/**
 * Form validation for the add/edit subscription screen.
 *
 * Returns a map of field -> message so the form can highlight each input
 * individually. Pure, so it is covered directly by unit tests.
 */

import type { SubscriptionDraft } from '../types';

export type DraftErrors = Partial<Record<keyof SubscriptionDraft, string>>;

export function validateDraft(draft: SubscriptionDraft): DraftErrors {
  const errors: DraftErrors = {};

  const name = draft.name.trim();
  if (name.length === 0) {
    errors.name = 'Give the service a name.';
  } else if (name.length > 60) {
    errors.name = 'Keep the name under 60 characters.';
  }

  const costText = draft.cost.trim();
  if (costText.length === 0) {
    errors.cost = 'Enter the amount you will be charged.';
  } else {
    const cost = Number(costText.replace(',', '.'));
    if (!Number.isFinite(cost)) {
      errors.cost = 'That is not a valid number.';
    } else if (cost < 0) {
      errors.cost = 'Cost cannot be negative.';
    } else if (cost > 1_000_000) {
      errors.cost = 'That looks too large — check the amount.';
    }
  }

  if (draft.cycle === 'custom') {
    const days = Number(draft.customIntervalDays);
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      errors.customIntervalDays = 'Enter a whole number of days between 1 and 3650.';
    }
  }

  const renewal = new Date(draft.renewalDate);
  if (Number.isNaN(renewal.getTime())) {
    errors.renewalDate = 'Pick a valid renewal date.';
  }

  if (draft.notes.length > 500) {
    errors.notes = 'Notes are limited to 500 characters.';
  }

  return errors;
}

export function hasErrors(errors: DraftErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Parses the free-text cost field into a number, tolerating a comma decimal. */
export function parseCost(text: string): number {
  const value = Number(text.trim().replace(',', '.'));
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
}
