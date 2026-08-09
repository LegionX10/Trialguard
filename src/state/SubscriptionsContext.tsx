/**
 * The subscription collection (Context API + useReducer) plus the side effects
 * that keep AsyncStorage and the OS notification queue in sync with it.
 *
 * Flow for any mutation:
 *   1. dispatch — state updates immediately, so the UI feels instant
 *   2. a persistence effect writes the new list to AsyncStorage
 *   3. the action handler schedules/cancels the matching local notification and
 *      writes the returned notification id back into state
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';

import {
  cancelReminder,
  rescheduleAll,
  rescheduleReminder,
} from '../services/notifications';
import { loadSubscriptions, saveSubscriptions } from '../services/storage';
import type { Settings, Subscription } from '../types';
import { createId } from '../utils/id';
import {
  initialSubscriptionsState,
  subscriptionsReducer,
  type SubscriptionsState,
} from './subscriptionsReducer';
import { useSettings } from './SettingsContext';

/** Everything the caller supplies when creating an entry. */
export type NewSubscription = Omit<
  Subscription,
  'id' | 'createdAt' | 'updatedAt' | 'notificationId' | 'cancelledAt'
>;

interface SubscriptionsContextValue extends SubscriptionsState {
  addSubscription: (input: NewSubscription) => Promise<Subscription>;
  updateSubscription: (item: Subscription) => Promise<void>;
  deleteSubscription: (id: string) => Promise<void>;
  undoDelete: () => void;
  clearUndo: () => void;
  setStatus: (id: string, status: Subscription['status']) => Promise<void>;
  /**
   * Re-creates every reminder; used after a global settings change.
   * `overrideSettings` lets the caller schedule against a settings value it has
   * just dispatched, without waiting for the provider to re-render.
   */
  refreshAllReminders: (overrideSettings?: Settings) => Promise<void>;
  clearError: () => void;
  getById: (id: string) => Subscription | undefined;
}

const SubscriptionsContext = createContext<SubscriptionsContextValue | undefined>(
  undefined,
);

export function SubscriptionsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(
    subscriptionsReducer,
    initialSubscriptionsState,
  );
  const { settings, loading: settingsLoading } = useSettings();

  /**
   * Effects below need the freshest settings/items without re-subscribing every
   * render, so they read through refs rather than closing over the values.
   */
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const itemsRef = useRef(state.items);
  itemsRef.current = state.items;

  // 1. Hydrate from disk on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await loadSubscriptions();
        if (!cancelled) dispatch({ type: 'HYDRATE_SUCCESS', items: stored });
      } catch (error) {
        console.warn('[subscriptions] hydration failed', error);
        if (!cancelled) {
          dispatch({
            type: 'HYDRATE_FAILURE',
            message: 'Saved subscriptions could not be read. Nothing was deleted.',
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Persist on every change (skipped until hydration completes).
  useEffect(() => {
    if (state.loading) return;
    saveSubscriptions(state.items).catch((error) => {
      console.warn('[subscriptions] save failed', error);
      dispatch({
        type: 'SET_ERROR',
        message: 'Your last change could not be saved to this device.',
      });
    });
  }, [state.items, state.loading]);

  /**
   * 3. Rebuild the notification queue once, after both stores have hydrated.
   * Recurring renewals may have rolled forward while the app was closed, and
   * scheduled notifications do not survive an app reinstall, so a cold-start
   * rebuild is the only reliable way to guarantee the queue matches the data.
   */
  const didInitialSync = useRef(false);
  useEffect(() => {
    if (state.loading || settingsLoading || didInitialSync.current) return;
    didInitialSync.current = true;
    (async () => {
      const ids = await rescheduleAll(itemsRef.current, settingsRef.current);
      for (const [id, notificationId] of Object.entries(ids)) {
        dispatch({ type: 'SET_NOTIFICATION_ID', id, notificationId });
      }
    })();
  }, [state.loading, settingsLoading]);

  const addSubscription = useCallback(async (input: NewSubscription) => {
    const now = new Date().toISOString();
    const item: Subscription = {
      ...input,
      id: createId(),
      notificationId: null,
      cancelledAt: null,
      createdAt: now,
      updatedAt: now,
    };
    dispatch({ type: 'ADD', item });

    const notificationId = await rescheduleReminder(item, settingsRef.current);
    dispatch({ type: 'SET_NOTIFICATION_ID', id: item.id, notificationId });
    return { ...item, notificationId };
  }, []);

  const updateSubscription = useCallback(async (item: Subscription) => {
    dispatch({ type: 'UPDATE', item });
    // Any edit can move the charge date, so always rebuild this one reminder.
    const notificationId = await rescheduleReminder(item, settingsRef.current);
    dispatch({ type: 'SET_NOTIFICATION_ID', id: item.id, notificationId });
  }, []);

  const deleteSubscription = useCallback(async (id: string) => {
    const existing = itemsRef.current.find((item) => item.id === id);
    dispatch({ type: 'DELETE', id });
    await cancelReminder(existing?.notificationId);
  }, []);

  const undoDelete = useCallback(() => {
    const restored = state.lastDeleted;
    dispatch({ type: 'UNDO_DELETE' });
    if (restored) {
      // The reminder was cancelled on delete, so it has to be recreated.
      rescheduleReminder({ ...restored, notificationId: null }, settingsRef.current)
        .then((notificationId) => {
          dispatch({ type: 'SET_NOTIFICATION_ID', id: restored.id, notificationId });
        })
        .catch((error) => console.warn('[subscriptions] undo reschedule failed', error));
    }
  }, [state.lastDeleted]);

  const clearUndo = useCallback(() => dispatch({ type: 'CLEAR_UNDO' }), []);

  const setStatus = useCallback(
    async (id: string, status: Subscription['status']) => {
      const existing = itemsRef.current.find((item) => item.id === id);
      dispatch({ type: 'SET_STATUS', id, status });
      if (!existing) return;

      if (status === 'cancelled') {
        await cancelReminder(existing.notificationId);
        dispatch({ type: 'SET_NOTIFICATION_ID', id, notificationId: null });
      } else {
        const notificationId = await rescheduleReminder(
          { ...existing, status },
          settingsRef.current,
        );
        dispatch({ type: 'SET_NOTIFICATION_ID', id, notificationId });
      }
    },
    [],
  );

  const refreshAllReminders = useCallback(async (overrideSettings?: Settings) => {
    const ids = await rescheduleAll(
      itemsRef.current,
      overrideSettings ?? settingsRef.current,
    );
    for (const [id, notificationId] of Object.entries(ids)) {
      dispatch({ type: 'SET_NOTIFICATION_ID', id, notificationId });
    }
  }, []);

  const clearError = useCallback(
    () => dispatch({ type: 'SET_ERROR', message: null }),
    [],
  );

  const getById = useCallback(
    (id: string) => itemsRef.current.find((item) => item.id === id),
    [],
  );

  const value = useMemo<SubscriptionsContextValue>(
    () => ({
      ...state,
      addSubscription,
      updateSubscription,
      deleteSubscription,
      undoDelete,
      clearUndo,
      setStatus,
      refreshAllReminders,
      clearError,
      getById,
    }),
    [
      state,
      addSubscription,
      updateSubscription,
      deleteSubscription,
      undoDelete,
      clearUndo,
      setStatus,
      refreshAllReminders,
      clearError,
      getById,
    ],
  );

  return (
    <SubscriptionsContext.Provider value={value}>
      {children}
    </SubscriptionsContext.Provider>
  );
}

export function useSubscriptions(): SubscriptionsContextValue {
  const context = useContext(SubscriptionsContext);
  if (!context) {
    throw new Error('useSubscriptions must be used inside a <SubscriptionsProvider>.');
  }
  return context;
}
