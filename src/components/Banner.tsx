/**
 * Inline status banner for errors, warnings and offline notices.
 *
 * Used instead of alerts for non-blocking problems (failed save, stale exchange
 * rates, notifications switched off) so the user keeps their place on screen.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme/ThemeContext';

export type BannerTone = 'error' | 'warning' | 'info';

interface BannerProps {
  tone: BannerTone;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

export function Banner({
  tone,
  message,
  actionLabel,
  onAction,
  onDismiss,
}: BannerProps) {
  const theme = useTheme();

  const tones = {
    error: {
      bg: theme.colors.dangerMuted,
      fg: theme.colors.danger,
      icon: 'alert-circle' as const,
    },
    warning: {
      bg: theme.colors.warningMuted,
      fg: theme.colors.warning,
      icon: 'warning' as const,
    },
    info: {
      bg: theme.colors.primaryMuted,
      fg: theme.colors.primary,
      icon: 'information-circle' as const,
    },
  };
  const style = tones[tone];

  return (
    <View
      style={[styles.wrapper, { backgroundColor: style.bg }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name={style.icon} size={18} color={style.fg} />
      <Text style={[styles.message, { color: style.fg }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
        >
          <Text style={[styles.action, { color: style.fg }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss message"
          hitSlop={8}
        >
          <Ionicons name="close" size={18} color={style.fg} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  message: { flex: 1, fontSize: 13, lineHeight: 18 },
  action: { fontSize: 13, fontWeight: '700' },
});
