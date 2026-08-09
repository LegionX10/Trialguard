/**
 * Page shell: themed background + safe-area insets.
 *
 * Every screen renders inside one of these so notch/gesture-bar handling and
 * background colour are defined in exactly one place.
 */

import React, { type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeContext';

interface ScreenProps {
  children: ReactNode;
  /** Screens inside a navigator already get top inset from the header. */
  edges?: { top?: boolean; bottom?: boolean };
  style?: ViewStyle;
}

export function Screen({ children, edges, style }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.colors.background },
        edges?.top ? { paddingTop: insets.top } : null,
        edges?.bottom ? { paddingBottom: insets.bottom } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
