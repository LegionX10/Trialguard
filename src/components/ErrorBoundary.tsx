/**
 * Top-level error boundary.
 *
 * A render error anywhere in the tree would otherwise show the user a blank
 * screen (or a red box in development). Catching it here means a crash is
 * recoverable: the user gets an explanation and a way to continue, and the
 * error is logged for debugging.
 *
 * Class component by necessity — `componentDidCatch` has no hook equivalent.
 * Styling is inline because the boundary must not depend on a context provider
 * that may itself be the thing that failed.
 */

import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary] uncaught render error', error, info.componentStack);
  }

  private reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <View style={styles.container}>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.message}>
          TrialGuard hit an unexpected error. Your saved subscriptions are safe on this
          device — try again, and restart the app if it keeps happening.
        </Text>
        <Text style={styles.detail} numberOfLines={4}>
          {error.message}
        </Text>
        <Pressable
          onPress={this.reset}
          style={styles.button}
          accessibilityRole="button"
          accessibilityLabel="Try again"
        >
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
    backgroundColor: '#F5F6F8',
  },
  title: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  message: { fontSize: 14, lineHeight: 20, textAlign: 'center', color: '#5B6675' },
  detail: { fontSize: 11, color: '#94A3B8', textAlign: 'center' },
  button: {
    marginTop: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#4338CA',
  },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});
