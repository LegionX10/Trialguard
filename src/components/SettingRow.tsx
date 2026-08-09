/**
 * A single row inside a settings group: icon, title, optional subtitle and a
 * right-hand control (switch, value text, or chevron).
 */

import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme/ThemeContext';

interface SettingRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  /** Rendered on the right; typically a `Switch` or a value `Text`. */
  right?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
}

export function SettingRow({
  icon,
  title,
  subtitle,
  right,
  onPress,
  destructive = false,
}: SettingRowProps) {
  const theme = useTheme();
  const tint = destructive ? theme.colors.danger : theme.colors.primary;
  const titleColor = destructive ? theme.colors.danger : theme.colors.text;

  const content = (
    <View style={styles.row}>
      <View style={[styles.iconWrap, { backgroundColor: `${tint}1A` }]}>
        <Ionicons name={icon} size={17} color={tint} />
      </View>
      <View style={styles.textWrap}>
        <Text style={[styles.title, { color: titleColor }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ??
        (onPress ? (
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
        ) : null)}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    minHeight: 56,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontWeight: '500' },
  subtitle: { fontSize: 12, lineHeight: 16 },
});
