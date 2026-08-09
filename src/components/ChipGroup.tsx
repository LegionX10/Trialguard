/**
 * Horizontal set of selectable pills.
 *
 * Used for billing cycle, status, category, currency and list filters. Exposes
 * radio semantics so assistive tech announces "selected" correctly.
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';

import { useTheme } from '../theme/ThemeContext';

export interface ChipOption<T extends string | number> {
  label: string;
  value: T;
  /** Optional trailing count, e.g. filter chips showing how many match. */
  badge?: number;
}

interface ChipGroupProps<T extends string | number> {
  label?: string;
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Wrap onto multiple lines instead of scrolling horizontally. */
  wrap?: boolean;
}

export function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  wrap = false,
}: ChipGroupProps<T>) {
  const theme = useTheme();

  const chips = options.map((option) => {
    const selected = option.value === value;
    return (
      <Pressable
        key={String(option.value)}
        onPress={() => onChange(option.value)}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={option.label}
        style={({ pressed }) => [
          styles.chip,
          {
            backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
            borderColor: selected ? theme.colors.primary : theme.colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.chipText,
            {
              color: selected
                ? theme.dark
                  ? theme.colors.textInverse
                  : '#FFFFFF'
                : theme.colors.text,
            },
          ]}
        >
          {option.label}
          {option.badge !== undefined ? `  ${option.badge}` : ''}
        </Text>
      </Pressable>
    );
  });

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Text style={[styles.label, { color: theme.colors.textMuted }]}>{label}</Text>
      ) : null}
      {wrap ? (
        <View style={styles.wrapRow} accessibilityRole="radiogroup">
          {chips}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollRow}
          accessibilityRole="radiogroup"
        >
          {chips}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  label: { fontSize: 13, fontWeight: '600' },
  scrollRow: { gap: 8, paddingRight: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  chipText: { fontSize: 14, fontWeight: '600' },
});
