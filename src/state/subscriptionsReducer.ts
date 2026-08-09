/**
 * Reducer for the subscription collection.
 *
 * Kept in its own module (no React imports) so the whole state machine can be
 * unit tested without rendering anything — see `__tests__/reducer.test.ts`.
 */

import type { Subscription } from '../types';

export interface SubscriptionsState {
  items: Subscription[];
  /** True until the first AsyncStorage read resolves. Drives the splash/skeleton. */
  loading: boolean;
  /** Non-null when hydration or a write failed; surfaced as a dismissible banner. */
  error: string | null;
  /**
   * The most recently deleted item, held briefly so the user can undo.
   * Cleared on the next mutation or when the snackbar times out.
   */
  lastDeleted: Subscription | null;
}

export const initialSubscriptionsState: SubscriptionsState = {
  items: [],
  loading: true,
  error: null,
  lastDeleted: null,
};

export type SubscriptionsAction =
  | { type: 'HYDRATE_SUCCESS'; items: Subscription[] }
  | { type: 'HYDRATE_FAILURE'; message: string }
  | { type: 'ADD'; item: Subscription }
  | { type: 'UPDATE'; item: Subscription }
  | { type: 'DELETE'; id: string }
  | { type: 'UNDO_DELETE' }
  | { type: 'CLEAR_UNDO' }
  | { type: 'SET_STATUS'; id: string; status: Subscription['status'] }
  | { type: 'SET_NOTIFICATION_ID'; id: string; notificationId: string | null }
  | { type: 'REPLACE_ALL'; items: Subscription[] }
  | { type: 'SET_ERROR'; message: string | null };

function touch(item: Subscription): Subscription {
  return { ...item, updatedAt: new Date().toISOString() };
}

export function subscriptionsReducer(
  state: SubscriptionsState,
  action: SubscriptionsAction,
): SubscriptionsState {
  switch (action.type) {
    case 'HYDRATE_SUCCESS':
      return { ...state, items: action.items, loading: false, error: null };

    case 'HYDRATE_FAILURE':
      // Start empty rather than blocking the app — the user can still add items.
      return { ...state, items: [], loading: false, error: action.message };

    case 'ADD':
      return {
        ...state,
        items: [...state.items, action.item],
        lastDeleted: null,
        error: null,
      };

    case 'UPDATE':
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.item.id ? touch(action.item) : item,
        ),
        lastDeleted: null,
      };

    case 'DELETE': {
      const removed = state.items.find((item) => item.id === action.id) ?? null;
      return {
        ...state,
        items: state.items.filter((item) => item.id !== action.id),
        lastDeleted: removed,
      };
    }

    case 'UNDO_DELETE':
      if (!state.lastDeleted) return state;
      return {
        ...state,
        items: [...state.items, state.lastDeleted],
        lastDeleted: null,
      };

    case 'CLEAR_UNDO':
      return state.lastDeleted === null ? state : { ...state, lastDeleted: null };

    case 'SET_STATUS':
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.id
            ? touch({
                ...item,
                status: action.status,
                cancelledAt:
                  action.status === 'cancelled' ? new Date().toISOString() : null,
              })
            : item,
        ),
      };

    case 'SET_NOTIFICATION_ID':
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.id
            ? { ...item, notificationId: action.notificationId }
            : item,
        ),
      };

    case 'REPLACE_ALL':
      return { ...state, items: action.items, lastDeleted: null };

    case 'SET_ERROR':
      return { ...state, error: action.message };

    default:
      return state;
  }
}
