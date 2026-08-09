/**
 * Detail — everything known about one subscription, plus the actions that
 * matter when a charge is imminent: edit, mark cancelled, delete.
 *
 * The "Reminder" card is the important part: it states in plain language
 * whether an alert is scheduled and exactly when it will arrive, so the user
 * never has to trust the app blindly.
 */

import React, { useLayoutEffect, useMemo } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { getCategory } from '../constants';
import { useNow } from '../hooks/useNow';
import {
  notificationsSupported,
  notificationsUnavailableReason,
} from '../services/notifications';
import { useSettings } from '../state/SettingsContext';
import { useSubscriptions } from '../state/SubscriptionsContext';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList } from '../navigation/types';
import {
  computeReminderDate,
  effectiveRenewalDate,
  monthlyEquivalent,
  resolveLeadHours,
  urgencyOf,
  yearlyEquivalent,
} from '../utils/billing';
import {
  cycleLabel,
  formatCountdown,
  formatDate,
  formatDateTime,
  formatLeadTime,
  formatMoney,
} from '../utils/format';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type DetailRoute = RouteProp<RootStackParamList, 'SubscriptionDetail'>;

export function SubscriptionDetailScreen() {
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route = useRoute<DetailRoute>();
  const now = useNow();
  const { items, deleteSubscription, setStatus } = useSubscriptions();
  const { settings } = useSettings();

  const subscription = items.find((item) => item.id === route.params.id);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: subscription?.name ?? 'Details',
      headerRight: subscription
        ? () => (
            <Pressable
              onPress={() =>
                navigation.navigate('EditSubscription', { id: subscription.id })
              }
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Edit subscription"
            >
              <Ionicons name="create-outline" size={22} color={theme.colors.primary} />
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, subscription, theme.colors.primary]);

  const renewal = useMemo(
    () => (subscription ? effectiveRenewalDate(subscription, now) : null),
    [subscription, now],
  );

  const reminderAt = useMemo(() => {
    if (!subscription || !renewal) return null;
    if (!notificationsSupported) return null;
    if (!settings.notificationsEnabled || subscription.status === 'cancelled')
      return null;
    return computeReminderDate(
      renewal,
      resolveLeadHours(subscription, settings.defaultLeadHours),
      settings.reminderTimeOfDay,
      now,
    );
  }, [subscription, renewal, settings, now]);

  // The item can vanish while this screen is mounted (deleted from elsewhere).
  if (!subscription || !renewal) {
    return (
      <Screen>
        <View style={styles.missing}>
          <Ionicons
            name="alert-circle-outline"
            size={40}
            color={theme.colors.textMuted}
          />
          <Text style={[styles.missingText, { color: theme.colors.textMuted }]}>
            This subscription is no longer available.
          </Text>
          <Button label="Go back" variant="secondary" onPress={navigation.goBack} />
        </View>
      </Screen>
    );
  }

  const category = getCategory(subscription.category);
  const urgency = urgencyOf(renewal, now);
  const urgencyColor =
    subscription.status === 'cancelled'
      ? theme.colors.textMuted
      : urgency === 'imminent'
        ? theme.colors.danger
        : urgency === 'soon'
          ? theme.colors.warning
          : theme.colors.success;

  const confirmDelete = () => {
    Alert.alert(
      `Delete ${subscription.name}?`,
      'This removes it from your list and cancels its reminder. You can undo straight afterwards.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteSubscription(subscription.id);
            navigation.goBack();
          },
        },
      ],
    );
  };

  const toggleCancelled = () => {
    if (subscription.status === 'cancelled') {
      void setStatus(subscription.id, 'active');
      return;
    }
    Alert.alert(
      `Mark ${subscription.name} as cancelled?`,
      'It stays in your history for the savings figure on Insights, but stops generating reminders.',
      [
        { text: 'Not yet', style: 'cancel' },
        {
          text: 'Mark cancelled',
          onPress: () => void setStatus(subscription.id, 'cancelled'),
        },
      ],
    );
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Hero */}
        <Card style={styles.hero}>
          <View
            style={[styles.categoryPill, { backgroundColor: `${category.color}1F` }]}
          >
            <Ionicons
              name={category.icon as keyof typeof Ionicons.glyphMap}
              size={14}
              color={category.color}
            />
            <Text style={[styles.categoryText, { color: category.color }]}>
              {category.label}
            </Text>
          </View>

          <Text style={[styles.amount, { color: theme.colors.text }]}>
            {formatMoney(subscription.cost, subscription.currency)}
          </Text>
          <Text style={[styles.amountCaption, { color: theme.colors.textMuted }]}>
            {cycleLabel(subscription.cycle, subscription.customIntervalDays)}
            {subscription.status === 'trial' ? ' after the trial ends' : ''}
          </Text>

          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

          <View style={styles.renewalRow}>
            <Ionicons name="calendar-outline" size={16} color={urgencyColor} />
            <Text style={[styles.renewalText, { color: theme.colors.text }]}>
              {subscription.status === 'trial' ? 'Trial converts' : 'Next charge'} on{' '}
              {formatDate(renewal)}
            </Text>
            <Text style={[styles.renewalCountdown, { color: urgencyColor }]}>
              {subscription.status === 'cancelled'
                ? 'Cancelled'
                : formatCountdown(renewal, now)}
            </Text>
          </View>
        </Card>

        {/* Reminder status — the core promise of the app */}
        <Card style={styles.reminderCard}>
          <View style={styles.cardTitleRow}>
            <Ionicons
              name={reminderAt ? 'notifications' : 'notifications-off-outline'}
              size={17}
              color={reminderAt ? theme.colors.success : theme.colors.textMuted}
            />
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
              Reminder
            </Text>
          </View>

          {reminderAt ? (
            <>
              <Text style={[styles.reminderMain, { color: theme.colors.text }]}>
                {formatDateTime(reminderAt)}
              </Text>
              <Text style={[styles.reminderSub, { color: theme.colors.textMuted }]}>
                {formatLeadTime(
                  resolveLeadHours(subscription, settings.defaultLeadHours),
                )}{' '}
                the charge
                {subscription.reminderLeadHours === null
                  ? ' (using your default)'
                  : ' (set for this subscription)'}
                .
              </Text>
            </>
          ) : (
            <Text style={[styles.reminderSub, { color: theme.colors.textMuted }]}>
              {!notificationsSupported
                ? notificationsUnavailableReason
                : subscription.status === 'cancelled'
                  ? 'Cancelled subscriptions do not generate reminders.'
                  : !settings.notificationsEnabled
                    ? 'Reminders are switched off in Settings.'
                    : 'The reminder time for this charge has already passed.'}
            </Text>
          )}
        </Card>

        {/* Facts */}
        <Card style={styles.factsCard}>
          <DetailRow label="Status" value={statusLabel(subscription.status)} />
          <DetailRow
            label="Billing cycle"
            value={cycleLabel(subscription.cycle, subscription.customIntervalDays)}
          />
          <DetailRow
            label="Cost per month"
            value={formatMoney(
              monthlyEquivalent(
                subscription.cost,
                subscription.cycle,
                subscription.customIntervalDays,
              ),
              subscription.currency,
            )}
          />
          <DetailRow
            label="Cost per year"
            value={formatMoney(
              yearlyEquivalent(
                subscription.cost,
                subscription.cycle,
                subscription.customIntervalDays,
              ),
              subscription.currency,
            )}
          />
          <DetailRow
            label="Repeats"
            value={subscription.autoRenew ? 'Yes, rolls forward' : 'No, one-off'}
          />
          <DetailRow
            label="Added"
            value={formatDate(new Date(subscription.createdAt))}
          />
          {subscription.notes ? (
            <DetailRow label="Notes" value={subscription.notes} multiline />
          ) : null}
        </Card>

        <View style={styles.actions}>
          <Button
            label="Edit"
            icon="create-outline"
            fullWidth
            onPress={() =>
              navigation.navigate('EditSubscription', { id: subscription.id })
            }
          />
          <Button
            label={
              subscription.status === 'cancelled'
                ? 'Reactivate subscription'
                : 'Mark as cancelled'
            }
            icon={
              subscription.status === 'cancelled'
                ? 'refresh-outline'
                : 'close-circle-outline'
            }
            variant="secondary"
            fullWidth
            onPress={toggleCancelled}
          />
          <Button
            label="Delete"
            icon="trash-outline"
            variant="danger"
            fullWidth
            onPress={confirmDelete}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

function statusLabel(status: string): string {
  switch (status) {
    case 'trial':
      return 'Free trial';
    case 'active':
      return 'Active subscription';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

function DetailRow({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value: string;
  multiline?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[styles.detailRow, multiline && styles.detailRowStacked]}
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text style={[styles.detailLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <Text
        style={[
          styles.detailValue,
          { color: theme.colors.text },
          multiline && styles.detailValueStacked,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 32,
  },
  missingText: { fontSize: 15, textAlign: 'center' },

  hero: { gap: 6 },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 6,
  },
  categoryText: { fontSize: 12, fontWeight: '700' },
  amount: { fontSize: 34, fontWeight: '700', letterSpacing: -0.5 },
  amountCaption: { fontSize: 13 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 14 },
  renewalRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  renewalText: { flex: 1, fontSize: 14 },
  renewalCountdown: { fontSize: 13, fontWeight: '700' },

  reminderCard: { gap: 5 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  reminderMain: { fontSize: 17, fontWeight: '600' },
  reminderSub: { fontSize: 12, lineHeight: 17 },

  factsCard: { gap: 2 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 9,
  },
  detailRowStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  detailLabel: { fontSize: 13 },
  detailValue: { fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  detailValueStacked: { textAlign: 'left', fontWeight: '400', lineHeight: 19 },

  actions: { gap: 10, marginTop: 4 },
});
