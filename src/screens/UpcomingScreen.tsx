/**
 * Upcoming — the same data as Home, arranged as a time horizon.
 *
 * Home answers "what am I paying for?"; this screen answers "what is about to
 * hit my account, and when?". It also states, per item, exactly when the
 * reminder will fire, so the app's core promise is verifiable by the user.
 */

import React, { useMemo } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { EmptyState } from '../components/EmptyState';
import { Screen } from '../components/Screen';
import { SubscriptionCard } from '../components/SubscriptionCard';
import { useNow } from '../hooks/useNow';
import { notificationsSupported } from '../services/notifications';
import { useSettings } from '../state/SettingsContext';
import { useSubscriptions } from '../state/SubscriptionsContext';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList } from '../navigation/types';
import {
  computeReminderDate,
  effectiveRenewalDate,
  resolveLeadHours,
} from '../utils/billing';
import { formatDateTime } from '../utils/format';
import { groupByHorizon } from '../utils/selectors';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export function UpcomingScreen() {
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const now = useNow();
  const { items } = useSubscriptions();
  const { settings } = useSettings();

  const sections = useMemo(() => groupByHorizon(items, now), [items, now]);

  /** The moment the reminder for `id` will fire, or null if none is scheduled. */
  const reminderFor = (id: string): Date | null => {
    const sub = items.find((item) => item.id === id);
    if (!sub || !settings.notificationsEnabled || !notificationsSupported) return null;
    return computeReminderDate(
      effectiveRenewalDate(sub, now),
      resolveLeadHours(sub, settings.defaultLeadHours),
      settings.reminderTimeOfDay,
      now,
    );
  };

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              {section.title}
            </Text>
            <View
              style={[styles.countPill, { backgroundColor: theme.colors.surfaceAlt }]}
            >
              <Text style={[styles.countText, { color: theme.colors.textMuted }]}>
                {section.data.length}
              </Text>
            </View>
          </View>
        )}
        renderItem={({ item }) => {
          const reminder = reminderFor(item.id);
          return (
            <View style={styles.itemWrap}>
              <SubscriptionCard
                subscription={item}
                now={now}
                onPress={() =>
                  navigation.navigate('SubscriptionDetail', { id: item.id })
                }
              />
              <View style={styles.reminderRow}>
                <Ionicons
                  name={reminder ? 'notifications-outline' : 'notifications-off-outline'}
                  size={12}
                  color={theme.colors.textMuted}
                />
                <Text style={[styles.reminderText, { color: theme.colors.textMuted }]}>
                  {reminder
                    ? `Reminder ${formatDateTime(reminder)}`
                    : !notificationsSupported
                      ? 'Reminders unavailable on this build'
                      : 'No reminder scheduled — this charge is already inside the warning window'}
                </Text>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="calendar-clear-outline"
            title="No upcoming charges"
            message="Once you add a trial or subscription, its next charge and the reminder that precedes it will appear here."
          />
        }
        SectionSeparatorComponent={() => <View style={styles.sectionGap} />}
        ItemSeparatorComponent={() => <View style={styles.itemGap} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  countPill: {
    minWidth: 22,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    alignItems: 'center',
  },
  countText: { fontSize: 11, fontWeight: '700' },
  itemWrap: { gap: 4 },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 6,
    paddingRight: 12,
  },
  reminderText: { fontSize: 11, flex: 1 },
  itemGap: { height: 12 },
  sectionGap: { height: 18 },
});
