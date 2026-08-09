/**
 * List row for a single tracked service.
 *
 * The left edge is colour-coded by urgency, which is the fastest way for a user
 * scanning the list to spot "this charges me in two days". Colour is never the
 * only signal — the countdown text says the same thing for accessibility.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { getCategory } from '../constants';
import { useTheme } from '../theme/ThemeContext';
import type { Subscription, Urgency } from '../types';
import { effectiveRenewalDate, urgencyOf } from '../utils/billing';
import {
  cycleLabel,
  formatCountdown,
  formatDate,
  formatMoney,
  initialsOf,
} from '../utils/format';

interface SubscriptionCardProps {
  subscription: Subscription;
  onPress: () => void;
  /** Injected so every row on a screen shares one clock tick. */
  now: Date;
}

export function SubscriptionCard({
  subscription,
  onPress,
  now,
}: SubscriptionCardProps) {
  const theme = useTheme();
  const renewal = effectiveRenewalDate(subscription, now);
  const cancelled = subscription.status === 'cancelled';
  const urgency: Urgency = cancelled ? 'later' : urgencyOf(renewal, now);
  const category = getCategory(subscription.category);

  const urgencyColor: Record<Urgency, string> = {
    overdue: theme.colors.textMuted,
    imminent: theme.colors.danger,
    soon: theme.colors.warning,
    later: theme.colors.success,
  };
  const accent = cancelled ? theme.colors.textMuted : urgencyColor[urgency];

  const countdown = cancelled ? 'Cancelled' : formatCountdown(renewal, now);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${subscription.name}, ${formatMoney(
        subscription.cost,
        subscription.currency,
      )} ${cycleLabel(subscription.cycle, subscription.customIntervalDays).toLowerCase()}, ${
        cancelled ? 'cancelled' : `renews ${countdown} on ${formatDate(renewal)}`
      }`}
      accessibilityHint="Opens the subscription details"
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          opacity: pressed ? 0.85 : cancelled ? 0.6 : 1,
        },
      ]}
    >
      <View style={[styles.accent, { backgroundColor: accent }]} />

      <View style={[styles.avatar, { backgroundColor: `${category.color}22` }]}>
        <Text style={[styles.avatarText, { color: category.color }]}>
          {initialsOf(subscription.name)}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
            {subscription.name}
          </Text>
          {subscription.status === 'trial' ? (
            <View style={[styles.badge, { backgroundColor: theme.colors.warningMuted }]}>
              <Text style={[styles.badgeText, { color: theme.colors.warning }]}>
                TRIAL
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={[styles.meta, { color: theme.colors.textMuted }]} numberOfLines={1}>
          {cycleLabel(subscription.cycle, subscription.customIntervalDays)} ·{' '}
          {formatDate(renewal)}
        </Text>

        <View style={styles.countdownRow}>
          <Ionicons
            name={cancelled ? 'close-circle-outline' : 'time-outline'}
            size={13}
            color={accent}
          />
          <Text style={[styles.countdown, { color: accent }]}>{countdown}</Text>
        </View>
      </View>

      <View style={styles.priceColumn}>
        <Text style={[styles.price, { color: theme.colors.text }]}>
          {formatMoney(subscription.cost, subscription.currency)}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    paddingLeft: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '700' },
  body: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  meta: { fontSize: 12 },
  countdownRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  countdown: { fontSize: 12, fontWeight: '600' },
  priceColumn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  price: { fontSize: 15, fontWeight: '700' },
});
