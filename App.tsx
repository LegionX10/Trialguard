/**
 * Application entry point.
 *
 * Provider order matters:
 *   ErrorBoundary          catches render failures anywhere below
 *   SafeAreaProvider       supplies insets to every screen
 *   SettingsProvider       hydrates preferences first…
 *   ThemeProvider          …because the theme is derived from them
 *   SubscriptionsProvider  needs settings to schedule reminders
 */

import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary } from './src/components/ErrorBoundary';
import { RootNavigator } from './src/navigation/RootNavigator';
import {
  configureNotificationHandler,
  ensureAndroidChannel,
} from './src/services/notifications';
import { SettingsProvider } from './src/state/SettingsContext';
import { SubscriptionsProvider } from './src/state/SubscriptionsContext';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';

// Set once at module scope so a notification arriving during the very first
// render is still presented rather than silently swallowed.
configureNotificationHandler();

/** Keeps the OS status bar legible against the active theme. */
function ThemedStatusBar() {
  const theme = useTheme();
  return <StatusBar style={theme.dark ? 'light' : 'dark'} />;
}

export default function App() {
  useEffect(() => {
    // Android requires the channel to exist before anything is scheduled.
    void ensureAndroidChannel();
  }, []);

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <SettingsProvider>
          <ThemeProvider>
            <SubscriptionsProvider>
              <ThemedStatusBar />
              <RootNavigator />
            </SubscriptionsProvider>
          </ThemeProvider>
        </SettingsProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
