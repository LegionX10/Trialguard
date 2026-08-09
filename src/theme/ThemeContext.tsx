/**
 * Theme provider.
 *
 * Resolves the user's `themeMode` preference ('system' | 'light' | 'dark')
 * against the OS colour scheme and exposes the resulting token set to every
 * component via `useTheme()`.
 */

import React, { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '../state/SettingsContext';
import { buildTheme, type Theme } from './index';

const ThemeContext = createContext<Theme | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const { settings } = useSettings();

  const theme = useMemo(() => {
    const dark =
      settings.themeMode === 'system'
        ? systemScheme === 'dark'
        : settings.themeMode === 'dark';
    return buildTheme(dark);
  }, [settings.themeMode, systemScheme]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used inside a <ThemeProvider>.');
  }
  return theme;
}
