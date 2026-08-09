/**
 * Transient bottom toast with a single action — used for "Deleted. Undo?".
 *
 * Auto-dismisses after `duration`, and animates in so the appearance is not
 * jarring. The timer is cleared on unmount to avoid setting state on a gone
 * component.
 */

import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '../theme/ThemeContext';

interface SnackbarProps {
  visible: boolean;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onTimeout: () => void;
  duration?: number;
  /** Lifted above the tab bar so it never covers navigation. */
  bottomOffset?: number;
}

export function Snackbar({
  visible,
  message,
  actionLabel,
  onAction,
  onTimeout,
  duration = 5000,
  bottomOffset = 24,
}: SnackbarProps) {
  const theme = useTheme();
  const translateY = useRef(new Animated.Value(80)).current;

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: visible ? 0 : 80,
      duration: 200,
      useNativeDriver: true,
    }).start();

    if (!visible) return;
    const timer = setTimeout(onTimeout, duration);
    return () => clearTimeout(timer);
  }, [visible, duration, onTimeout, translateY]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          backgroundColor: theme.dark ? theme.colors.surfaceAlt : '#1F2937',
          bottom: bottomOffset,
          transform: [{ translateY }],
        },
      ]}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.message, { color: '#FFFFFF' }]} numberOfLines={2}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={10}
        >
          <Text
            style={[
              styles.action,
              { color: theme.dark ? theme.colors.primary : '#A5B4FC' },
            ]}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  message: { flex: 1, fontSize: 14 },
  action: { fontSize: 14, fontWeight: '700', textTransform: 'uppercase' },
});
