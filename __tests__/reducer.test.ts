/**
 * State-management tests.
 *
 * The reducer is the single source of truth for the subscription list, so every
 * action is exercised here — including the undo path and the guarantee that
 * reducers never mutate the state they are handed.
 */

import {
  initialSubscriptionsState,
  subscriptionsReducer,
  type SubscriptionsState,
} from '../src/state/subscriptionsReducer';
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

function stateWith(items: Subscription[]): SubscriptionsState {
  return { ...initialSubscriptionsState, items, loading: false };
}

describe('hydration', () => {
  it('populates items and clears the loading flag on success', () => {
    const items = [makeSubscription()];
    const next = subscriptionsReducer(initialSubscriptionsState, {
      type: 'HYDRATE_SUCCESS',
      items,
    });
    expect(next.items).toEqual(items);
    expect(next.loading).toBe(false);
    expect(next.error).toBeNull();
  });

  it('falls back to an empty list and records the error on failure', () => {
    const next = subscriptionsReducer(initialSubscriptionsState, {
      type: 'HYDRATE_FAILURE',
      message: 'disk unreadable',
    });
    expect(next.items).toEqual([]);
    expect(next.loading).toBe(false);
    expect(next.error).toBe('disk unreadable');
  });
});

describe('ADD', () => {
  it('appends the new item', () => {
    const next = subscriptionsReducer(stateWith([]), {
      type: 'ADD',
      item: makeSubscription(),
    });
    expect(next.items).toHaveLength(1);
    expect(next.items[0].name).toBe('Netflix');
  });

  it('does not mutate the previous state', () => {
    const previous = stateWith([]);
    subscriptionsReducer(previous, { type: 'ADD', item: makeSubscription() });
    expect(previous.items).toHaveLength(0);
  });

  it('clears any pending undo', () => {
    const previous: SubscriptionsState = {
      ...stateWith([]),
      lastDeleted: makeSubscription({ id: 'gone' }),
    };
    const next = subscriptionsReducer(previous, {
      type: 'ADD',
      item: makeSubscription({ id: 'b' }),
    });
    expect(next.lastDeleted).toBeNull();
  });
});

describe('UPDATE', () => {
  it('replaces the matching item only', () => {
    const previous = stateWith([
      makeSubscription({ id: 'a' }),
      makeSubscription({ id: 'b', name: 'Spotify' }),
    ]);
    const next = subscriptionsReducer(previous, {
      type: 'UPDATE',
      item: makeSubscription({ id: 'b', name: 'Spotify Duo', cost: 16.99 }),
    });
    expect(next.items[0].name).toBe('Netflix');
    expect(next.items[1].name).toBe('Spotify Duo');
    expect(next.items[1].cost).toBe(16.99);
  });

  it('refreshes updatedAt', () => {
    const next = subscriptionsReducer(stateWith([makeSubscription()]), {
      type: 'UPDATE',
      item: makeSubscription({ name: 'Netflix Standard' }),
    });
    expect(next.items[0].updatedAt).not.toBe('2026-01-01T00:00:00.000Z');
  });

  it('is a no-op when the id is unknown', () => {
    const next = subscriptionsReducer(stateWith([makeSubscription({ id: 'a' })]), {
      type: 'UPDATE',
      item: makeSubscription({ id: 'missing' }),
    });
    expect(next.items).toHaveLength(1);
    expect(next.items[0].id).toBe('a');
  });
});

describe('DELETE and UNDO_DELETE', () => {
  it('removes the item and remembers it for undo', () => {
    const previous = stateWith([
      makeSubscription({ id: 'a' }),
      makeSubscription({ id: 'b' }),
    ]);
    const next = subscriptionsReducer(previous, { type: 'DELETE', id: 'a' });
    expect(next.items).toHaveLength(1);
    expect(next.items[0].id).toBe('b');
    expect(next.lastDeleted?.id).toBe('a');
  });

  it('restores the remembered item on undo', () => {
    const deleted = subscriptionsReducer(stateWith([makeSubscription({ id: 'a' })]), {
      type: 'DELETE',
      id: 'a',
    });
    const restored = subscriptionsReducer(deleted, { type: 'UNDO_DELETE' });
    expect(restored.items).toHaveLength(1);
    expect(restored.items[0].id).toBe('a');
    expect(restored.lastDeleted).toBeNull();
  });

  it('does nothing when there is no deletion to undo', () => {
    const previous = stateWith([makeSubscription()]);
    expect(subscriptionsReducer(previous, { type: 'UNDO_DELETE' })).toBe(previous);
  });

  it('clears the undo buffer when the snackbar times out', () => {
    const deleted = subscriptionsReducer(stateWith([makeSubscription({ id: 'a' })]), {
      type: 'DELETE',
      id: 'a',
    });
    expect(subscriptionsReducer(deleted, { type: 'CLEAR_UNDO' }).lastDeleted).toBeNull();
  });

  it('returns the same object when CLEAR_UNDO has nothing to clear', () => {
    const previous = stateWith([makeSubscription()]);
    expect(subscriptionsReducer(previous, { type: 'CLEAR_UNDO' })).toBe(previous);
  });
});

describe('SET_STATUS', () => {
  it('stamps cancelledAt when cancelling', () => {
    const next = subscriptionsReducer(stateWith([makeSubscription({ id: 'a' })]), {
      type: 'SET_STATUS',
      id: 'a',
      status: 'cancelled',
    });
    expect(next.items[0].status).toBe('cancelled');
    expect(next.items[0].cancelledAt).not.toBeNull();
  });

  it('clears cancelledAt when reactivating', () => {
    const cancelled = subscriptionsReducer(stateWith([makeSubscription({ id: 'a' })]), {
      type: 'SET_STATUS',
      id: 'a',
      status: 'cancelled',
    });
    const reactivated = subscriptionsReducer(cancelled, {
      type: 'SET_STATUS',
      id: 'a',
      status: 'active',
    });
    expect(reactivated.items[0].status).toBe('active');
    expect(reactivated.items[0].cancelledAt).toBeNull();
  });
});

describe('SET_NOTIFICATION_ID', () => {
  it('stores the id returned by the scheduler', () => {
    const next = subscriptionsReducer(stateWith([makeSubscription({ id: 'a' })]), {
      type: 'SET_NOTIFICATION_ID',
      id: 'a',
      notificationId: 'notif-42',
    });
    expect(next.items[0].notificationId).toBe('notif-42');
  });

  it('accepts null when nothing was scheduled', () => {
    const next = subscriptionsReducer(
      stateWith([makeSubscription({ id: 'a', notificationId: 'old' })]),
      { type: 'SET_NOTIFICATION_ID', id: 'a', notificationId: null },
    );
    expect(next.items[0].notificationId).toBeNull();
  });
});

describe('error handling', () => {
  it('sets and clears the error message', () => {
    const withError = subscriptionsReducer(stateWith([]), {
      type: 'SET_ERROR',
      message: 'could not save',
    });
    expect(withError.error).toBe('could not save');
    expect(
      subscriptionsReducer(withError, { type: 'SET_ERROR', message: null }).error,
    ).toBeNull();
  });
});
