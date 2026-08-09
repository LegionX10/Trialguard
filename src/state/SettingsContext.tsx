/**
 * App-wide preferences (Context API + useReducer).
 *
 * Settings live in their own provider because they are read by almost every
 * screen but change rarely — keeping them separate from the subscription list
 * avoids re-rendering the whole app when a single subscription is edited.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react';

import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../services/storage';
import type { Settings } from '../types';

interface SettingsState {
  settings: Settings;
  loading: boolean;
  error: string | null;
}

type SettingsAction =
  | { type: 'HYDRATE_SUCCESS'; settings: Settings }
  | { type: 'HYDRATE_FAILURE'; message: string }
  | { type: 'PATCH'; patch: Partial<Settings> }
  | { type: 'RESET' };

const initialState: SettingsState = {
  settings: DEFAULT_SETTINGS,
  loading: true,
  error: null,
};

export function settingsReducer(
  state: SettingsState,
  action: SettingsAction,
): SettingsState {
  switch (action.type) {
    case 'HYDRATE_SUCCESS':
      return { settings: action.settings, loading: false, error: null };
    case 'HYDRATE_FAILURE':
      // Fall back to defaults so the app is still usable.
      return { settings: DEFAULT_SETTINGS, loading: false, error: action.message };
    case 'PATCH':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'RESET':
      return { ...state, settings: DEFAULT_SETTINGS };
    default:
      return state;
  }
}

interface SettingsContextValue {
  settings: Settings;
  loading: boolean;
  error: string | null;
  /** Merges a partial update and persists it. */
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(settingsReducer, initialState);

  // Hydrate once on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await loadSettings();
        if (!cancelled) dispatch({ type: 'HYDRATE_SUCCESS', settings: stored });
      } catch (error) {
        console.warn('[settings] hydration failed', error);
        if (!cancelled) {
          dispatch({
            type: 'HYDRATE_FAILURE',
            message: 'Could not load your preferences; defaults are in use.',
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist after every change, but never before hydration finishes (that would
  // write the defaults over the user's saved settings).
  useEffect(() => {
    if (state.loading) return;
    saveSettings(state.settings).catch((error) => {
      console.warn('[settings] save failed', error);
    });
  }, [state.settings, state.loading]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    dispatch({ type: 'PATCH', patch });
  }, []);

  const resetSettings = useCallback(() => {
    dispatch({ type: 'RESET' });
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings: state.settings,
      loading: state.loading,
      error: state.error,
      updateSettings,
      resetSettings,
    }),
    [state.settings, state.loading, state.error, updateSettings, resetSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used inside a <SettingsProvider>.');
  }
  return context;
}
