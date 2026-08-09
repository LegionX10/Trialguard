/**
 * Add / edit form.
 *
 * One screen serves both cases: `route.params.id` present means edit, absent
 * means create. Validation runs on submit and again on every keystroke once the
 * user has tried to submit, which avoids shouting at them while they type.
 *
 * On save the context schedules (or reschedules) the local notification, so the
 * reminder is always consistent with what is on screen.
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ChipGroup, type ChipOption } from '../components/ChipGroup';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import {
  CATEGORIES,
  CURRENCIES,
  CYCLE_OPTIONS,
  DEFAULT_CATEGORY,
  LEAD_TIME_OPTIONS,
} from '../constants';
import { requestPermission } from '../services/notifications';
import { useSettings } from '../state/SettingsContext';
import { useSubscriptions } from '../state/SubscriptionsContext';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList } from '../navigation/types';
import type { BillingCycle, SubscriptionDraft, SubscriptionStatus } from '../types';
import { addDays } from '../utils/billing';
import { formatDate, formatLeadTime } from '../utils/format';
import {
  hasErrors,
  parseCost,
  validateDraft,
  type DraftErrors,
} from '../utils/validation';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type EditRoute = RouteProp<RootStackParamList, 'EditSubscription'>;

/** Popular services offered as one-tap starting points when adding. */
const PRESETS = [
  { name: 'Netflix', category: 'streaming', cost: '10.99' },
  { name: 'Spotify', category: 'music', cost: '11.99' },
  { name: 'Disney+', category: 'streaming', cost: '8.99' },
  { name: 'Amazon Prime', category: 'streaming', cost: '8.99' },
  { name: 'ChatGPT Plus', category: 'ai', cost: '20.00' },
  { name: 'Adobe CC', category: 'software', cost: '19.97' },
  { name: 'Gym membership', category: 'fitness', cost: '29.99' },
] as const;

function emptyDraft(defaultCurrency: string): SubscriptionDraft {
  return {
    name: '',
    cost: '',
    currency: defaultCurrency,
    cycle: 'monthly',
    customIntervalDays: '30',
    // Trials are commonly 7 days, so that is the most useful default.
    renewalDate: addDays(new Date(), 7).toISOString(),
    status: 'trial',
    category: DEFAULT_CATEGORY,
    notes: '',
    reminderLeadHours: null,
    autoRenew: true,
  };
}

export function EditSubscriptionScreen() {
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route = useRoute<EditRoute>();
  const { settings } = useSettings();
  const { getById, addSubscription, updateSubscription } = useSubscriptions();

  const editingId = route.params?.id;
  const existing = editingId ? getById(editingId) : undefined;

  const [draft, setDraft] = useState<SubscriptionDraft>(() => {
    if (!existing) return emptyDraft(settings.homeCurrency);
    return {
      name: existing.name,
      cost: String(existing.cost),
      currency: existing.currency,
      cycle: existing.cycle,
      customIntervalDays: String(existing.customIntervalDays ?? 30),
      renewalDate: existing.renewalDate,
      status: existing.status,
      category: existing.category,
      notes: existing.notes ?? '',
      reminderLeadHours: existing.reminderLeadHours,
      autoRenew: existing.autoRenew,
    };
  });

  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [permissionWarning, setPermissionWarning] = useState<string | null>(null);

  // Only surface validation errors after the first save attempt.
  const errors: DraftErrors = useMemo(
    () => (submitted ? validateDraft(draft) : {}),
    [draft, submitted],
  );

  const patch = useCallback(
    (update: Partial<SubscriptionDraft>) =>
      setDraft((current) => ({ ...current, ...update })),
    [],
  );

  const onDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    // Android closes the dialog itself; iOS keeps the inline spinner mounted.
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'dismissed' || !selected) return;
    patch({ renewalDate: selected.toISOString() });
  };

  const handleSave = async () => {
    setSubmitted(true);
    const validation = validateDraft(draft);
    if (hasErrors(validation)) return;

    setSaving(true);
    try {
      // Ask for notification permission at the moment it becomes meaningful,
      // rather than with a cold prompt on first launch.
      if (settings.notificationsEnabled) {
        const granted = await requestPermission();
        if (!granted) {
          setPermissionWarning(
            'Saved, but notification permission was declined — reminders will not appear until you allow them in your device settings.',
          );
        }
      }

      const payload = {
        name: draft.name.trim(),
        cost: parseCost(draft.cost),
        currency: draft.currency,
        cycle: draft.cycle,
        customIntervalDays:
          draft.cycle === 'custom' ? Number(draft.customIntervalDays) : undefined,
        renewalDate: draft.renewalDate,
        status: draft.status,
        category: draft.category,
        notes: draft.notes.trim() || undefined,
        reminderLeadHours: draft.reminderLeadHours,
        autoRenew: draft.autoRenew,
      };

      if (existing) {
        await updateSubscription({ ...existing, ...payload });
      } else {
        await addSubscription(payload);
      }
      navigation.goBack();
    } catch (error) {
      console.warn('[edit] save failed', error);
      Alert.alert(
        'Could not save',
        'Something went wrong while saving this subscription. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const statusOptions: ChipOption<SubscriptionStatus>[] = [
    { label: 'Free trial', value: 'trial' },
    { label: 'Paid', value: 'active' },
    { label: 'Cancelled', value: 'cancelled' },
  ];

  const leadOptions: ChipOption<number>[] = [
    { label: `Default (${formatLeadTime(settings.defaultLeadHours)})`, value: -1 },
    ...LEAD_TIME_OPTIONS.map((option) => ({
      label: option.label,
      value: option.value as number,
    })),
  ];

  const renewalDate = new Date(draft.renewalDate);

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {permissionWarning ? (
            <Banner
              tone="warning"
              message={permissionWarning}
              onDismiss={() => setPermissionWarning(null)}
            />
          ) : null}

          {!existing ? (
            <View style={styles.presetSection}>
              <Text style={[styles.presetLabel, { color: theme.colors.textMuted }]}>
                Quick start
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.presetRow}
              >
                {PRESETS.map((preset) => (
                  <Pressable
                    key={preset.name}
                    onPress={() =>
                      patch({
                        name: preset.name,
                        category: preset.category,
                        cost: preset.cost,
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${preset.name} as a starting point`}
                    style={({ pressed }) => [
                      styles.preset,
                      {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.presetText, { color: theme.colors.text }]}>
                      {preset.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <Card style={styles.card}>
            <TextField
              label="Service name"
              value={draft.name}
              onChangeText={(name) => patch({ name })}
              placeholder="e.g. Netflix"
              error={errors.name}
              maxLength={60}
              autoFocus={!existing}
            />

            <TextField
              label="Cost per cycle"
              value={draft.cost}
              onChangeText={(cost) => patch({ cost })}
              placeholder="0.00"
              keyboardType="decimal-pad"
              error={errors.cost}
            />

            <ChipGroup
              label="Currency"
              options={CURRENCIES.map((currency) => ({
                label: currency.code,
                value: currency.code as string,
              }))}
              value={draft.currency}
              onChange={(currency) => patch({ currency })}
            />
          </Card>

          <Card style={styles.card}>
            <ChipGroup
              label="This is a"
              options={statusOptions}
              value={draft.status}
              onChange={(status) => patch({ status })}
            />

            <ChipGroup
              label="Billing cycle"
              options={CYCLE_OPTIONS.map((option) => ({
                label: option.label,
                value: option.value as BillingCycle,
              }))}
              value={draft.cycle}
              onChange={(cycle) => patch({ cycle })}
            />

            {draft.cycle === 'custom' ? (
              <TextField
                label="Days between charges"
                value={draft.customIntervalDays}
                onChangeText={(customIntervalDays) => patch({ customIntervalDays })}
                keyboardType="number-pad"
                error={errors.customIntervalDays}
              />
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                {draft.status === 'trial' ? 'Trial ends / first charge' : 'Next charge'}
              </Text>
              <Pressable
                onPress={() => setShowPicker(true)}
                accessibilityRole="button"
                accessibilityLabel={`Renewal date, currently ${formatDate(
                  renewalDate,
                )}. Opens a date picker.`}
                style={({ pressed }) => [
                  styles.dateButton,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: errors.renewalDate
                      ? theme.colors.danger
                      : theme.colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={theme.colors.primary}
                />
                <Text style={[styles.dateText, { color: theme.colors.text }]}>
                  {formatDate(renewalDate)}
                </Text>
                <Ionicons name="chevron-down" size={16} color={theme.colors.textMuted} />
              </Pressable>

              {/* Shortcuts for the trial lengths people actually encounter. */}
              <View style={styles.quickDates}>
                {[7, 14, 30].map((days) => (
                  <Pressable
                    key={days}
                    onPress={() =>
                      patch({ renewalDate: addDays(new Date(), days).toISOString() })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Set renewal to ${days} days from today`}
                    style={({ pressed }) => [
                      styles.quickDate,
                      { borderColor: theme.colors.border, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.quickDateText, { color: theme.colors.primary }]}>
                      +{days}d
                    </Text>
                  </Pressable>
                ))}
              </View>

              {errors.renewalDate ? (
                <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                  {errors.renewalDate}
                </Text>
              ) : null}
            </View>

            {showPicker ? (
              <DateTimePicker
                value={renewalDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                minimumDate={addDays(new Date(), -365)}
                onChange={onDateChange}
              />
            ) : null}
          </Card>

          <Card style={styles.card}>
            <ChipGroup
              label="Remind me"
              options={leadOptions}
              value={draft.reminderLeadHours ?? -1}
              onChange={(value) =>
                patch({ reminderLeadHours: value === -1 ? null : value })
              }
            />

            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <Text style={[styles.switchTitle, { color: theme.colors.text }]}>
                  Repeats automatically
                </Text>
                <Text style={[styles.switchSubtitle, { color: theme.colors.textMuted }]}>
                  Roll the date forward each cycle. Turn off for a one-off trial you do
                  not intend to keep.
                </Text>
              </View>
              <Switch
                value={draft.autoRenew}
                onValueChange={(autoRenew) => patch({ autoRenew })}
                accessibilityLabel="Repeats automatically"
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              />
            </View>
          </Card>

          <Card style={styles.card}>
            <ChipGroup
              label="Category"
              wrap
              options={CATEGORIES.map((category) => ({
                label: category.label,
                value: category.key,
              }))}
              value={draft.category}
              onChange={(category) => patch({ category })}
            />

            <TextField
              label="Notes (optional)"
              value={draft.notes}
              onChangeText={(notes) => patch({ notes })}
              placeholder="How to cancel, which card it uses…"
              multiline
              maxLength={500}
              error={errors.notes}
            />
          </Card>

          <View style={styles.actions}>
            <Button
              label={existing ? 'Save changes' : 'Add subscription'}
              icon="checkmark"
              fullWidth
              loading={saving}
              onPress={handleSave}
            />
            <Button
              label="Cancel"
              variant="ghost"
              fullWidth
              onPress={navigation.goBack}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  card: { gap: 16 },
  presetSection: { gap: 8 },
  presetLabel: { fontSize: 13, fontWeight: '600' },
  presetRow: { gap: 8, paddingRight: 8 },
  preset: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  presetText: { fontSize: 13, fontWeight: '600' },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 13, fontWeight: '600' },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  dateText: { flex: 1, fontSize: 15 },
  quickDates: { flexDirection: 'row', gap: 8 },
  quickDate: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  quickDateText: { fontSize: 12, fontWeight: '700' },
  errorText: { fontSize: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchText: { flex: 1, gap: 3 },
  switchTitle: { fontSize: 15, fontWeight: '500' },
  switchSubtitle: { fontSize: 12, lineHeight: 16 },
  actions: { gap: 8, marginTop: 4 },
});
