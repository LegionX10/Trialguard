/** Compact figure + caption block used in the Home header and Insights grid. */

import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme/ThemeContext';

interface StatTileProps {
  label: string;
  value: string;
  caption?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'default' | 'danger' | 'warning' | 'success';
  style?: ViewStyle;
}

export function StatTile({
  label,
  value,
  caption,
  icon,
  tone = 'default',
  style,
}: StatTileProps) {
  const theme = useTheme();

  const tones = {
    default: { fg: theme.colors.text, bg: theme.colors.surfaceAlt },
    danger: { fg: theme.colors.danger, bg: theme.colors.dangerMuted },
    warning: { fg: theme.colors.warning, bg: theme.colors.warningMuted },
    success: { fg: theme.colors.success, bg: theme.colors.successMuted },
  };
  const palette = tones[tone];

  return (
    <View
      style={[
        styles.tile,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        style,
      ]}
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${value}${caption ? `, ${caption}` : ''}`}
    >
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: palette.bg }]}>
          <Ionicons name={icon} size={15} color={palette.fg} />
        </View>
      ) : null}
      <Text
        style={[styles.value, { color: palette.fg }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text style={[styles.label, { color: theme.colors.textMuted }]} numberOfLines={2}>
        {label}
      </Text>
      {caption ? (
        <Text
          style={[styles.caption, { color: theme.colors.textMuted }]}
          numberOfLines={1}
        >
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 120,
    gap: 4,
    padding: 14,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  value: { fontSize: 20, fontWeight: '700' },
  label: { fontSize: 12 },
  caption: { fontSize: 11 },
});
