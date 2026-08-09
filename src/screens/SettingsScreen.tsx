/**
 * Settings — reminder behaviour, appearance, currency, and data management.
 *
 * Every control here writes straight through the settings context to
 * AsyncStorage. Changes that affect *when* alerts fire (the toggle, the default
 * lead time, the reminder hour) also rebuild the whole notification queue, so
 * what the user sees on Upcoming always matches what the OS will deliver.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ChipGroup } from '../components/ChipGroup';
import { Screen } from '../components/Screen';
import { SettingRow } from '../components/SettingRow';
import { CURRENCIES, LEAD_TIME_OPTIONS } from '../constants';
import {
  getScheduledCount,
  notificationsUnavailableReason,
  requestPermission,
  sendTestReminder,
} from '../services/notifications';
import { clearAll } from '../services/storage';
import { useSettings } from '../state/SettingsContext';
import { useSubscriptions } from '../state/SubscriptionsContext';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList } from '../navigation/types';
import type { Settings, ThemeMode } from '../types';
import { formatLeadTime, formatTime } from '../utils/format';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export function SettingsScreen() {
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const { settings, updateSettings, resetSettings } = useSettings();
  const { items, refreshAllReminders } = useSubscriptions();

  const [scheduledCount, setScheduledCount] = useState<number | null>(null);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshDiagnostics = useCallback(async () => {
    setScheduledCount(await getScheduledCount());
  }, []);

  useEffect(() => {
    void refreshDiagnostics();
  }, [refreshDiagnostics, settings, items]);

  /**
   * Applies a settings change and rebuilds every reminder from it.
   * The merged settings are passed straight to the scheduler rather than read
   * back from context, so scheduling never races the re-render.
   */
  const applyAndReschedule = useCallback(
    async (patch: Partial<Settings>) => {
      const next = { ...settings, ...patch };
      updateSettings(patch);
      setBusy(true);
      await refreshAllReminders(next);
      await refreshDiagnostics();
      setBusy(false);
    },
    [settings, updateSettings, refreshAllReminders, refreshDiagnostics],
  );

  const onToggleNotifications = async (enabled: boolean) => {
    if (enabled) {
      const granted = await requestPermission();
      if (!granted) {
        setNotice(
          'Your device declined notification permission. Enable it for TrialGuard in your system settings, then try again.',
        );
        return;
      }
    }
    await applyAndReschedule({ notificationsEnabled: enabled });
  };

  const onTimeChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowTimePicker(false);
    if (event.type === 'dismissed' || !selected) return;
    void applyAndReschedule({
      reminderTimeOfDay: { hour: selected.getHours(), minute: selected.getMinutes() },
    });
  };

  const onTestReminder = async () => {
    const sent = await sendTestReminder();
    setNotice(
      sent
        ? 'Test reminder scheduled — it will arrive in about five seconds.'
        : 'Could not send a test reminder. Check that notifications are allowed for TrialGuard.',
    );
  };

  const onEraseData = () => {
    Alert.alert(
      'Erase all data?',
      `This permanently deletes all ${items.length} tracked subscription${
        items.length === 1 ? '' : 's'
      }, cancels every reminder, and restores default settings. It cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Erase everything',
          style: 'destructive',
          onPress: async () => {
            await clearAll();
            resetSettings();
            setNotice('All data erased. Restart the app to start fresh.');
          },
        },
      ],
    );
  };

  const timeValue = new Date();
  timeValue.setHours(
    settings.reminderTimeOfDay?.hour ?? 9,
    settings.reminderTimeOfDay?.minute ?? 0,
    0,
    0,
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {notice ? (
          <Banner tone="info" message={notice} onDismiss={() => setNotice(null)} />
        ) : null}

        {notificationsUnavailableReason ? (
          <Banner tone="warning" message={notificationsUnavailableReason} />
        ) : null}

        {/* Reminders */}
        <Text style={[styles.groupTitle, { color: theme.colors.textMuted }]}>
          REMINDERS
        </Text>
        <Card style={styles.group}>
          <SettingRow
            icon="notifications-outline"
            title="Reminders"
            subtitle="Warn me before a trial converts or a subscription renews"
            right={
              <Switch
                value={settings.notificationsEnabled}
                onValueChange={onToggleNotifications}
                accessibilityLabel="Enable reminders"
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              />
            }
          />

          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

          <View style={styles.leadSection}>
            <Text style={[styles.leadLabel, { color: theme.colors.text }]}>
              Default warning time
            </Text>
            <Text style={[styles.leadHint, { color: theme.colors.textMuted }]}>
              Applies to every subscription that does not set its own. 48 hours gives
              you two clear days to cancel.
            </Text>
            <ChipGroup
              options={LEAD_TIME_OPTIONS.map((option) => ({
                label: option.label,
                value: option.value as number,
              }))}
              value={settings.defaultLeadHours}
              onChange={(defaultLeadHours) =>
                void applyAndReschedule({ defaultLeadHours })
              }
            />
          </View>

          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

          <SettingRow
            icon="time-outline"
            title="Deliver at a set time"
            subtitle={
              settings.reminderTimeOfDay
                ? `Reminders arrive at ${formatTime(
                    settings.reminderTimeOfDay.hour,
                    settings.reminderTimeOfDay.minute,
                  )} instead of the exact hour offset`
                : 'Reminders arrive exactly at the offset, which can mean the middle of the night'
            }
            right={
              <Switch
                value={settings.reminderTimeOfDay !== null}
                onValueChange={(on) =>
                  void applyAndReschedule({
                    reminderTimeOfDay: on ? { hour: 9, minute: 0 } : null,
                  })
                }
                accessibilityLabel="Deliver reminders at a set time"
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
              />
            }
          />

          {settings.reminderTimeOfDay ? (
            <SettingRow
              icon="alarm-outline"
              title="Delivery time"
              subtitle="Tap to change"
              right={
                <Text style={[styles.value, { color: theme.colors.textMuted }]}>
                  {formatTime(
                    settings.reminderTimeOfDay.hour,
                    settings.reminderTimeOfDay.minute,
                  )}
                </Text>
              }
              onPress={() => setShowTimePicker(true)}
            />
          ) : null}

          {showTimePicker ? (
            <DateTimePicker
              value={timeValue}
              mode="time"
              is24Hour
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onTimeChange}
            />
          ) : null}
        </Card>

        {/* Diagnostics — evidence the scheduling actually works */}
        <Text style={[styles.groupTitle, { color: theme.colors.textMuted }]}>
          DIAGNOSTICS
        </Text>
        <Card style={styles.group}>
          <SettingRow
            icon="list-outline"
            title="Reminders queued with the OS"
            subtitle={`Default is ${formatLeadTime(settings.defaultLeadHours)} the charge`}
            right={
              <Text style={[styles.value, { color: theme.colors.textMuted }]}>
                {scheduledCount === null ? '…' : scheduledCount}
              </Text>
            }
          />
          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
          <View style={styles.buttonRow}>
            <Button
              label="Send a test"
              icon="paper-plane-outline"
              variant="secondary"
              onPress={onTestReminder}
              style={styles.flexButton}
            />
            <Button
              label="Rebuild"
              icon="refresh-outline"
              variant="secondary"
              loading={busy}
              onPress={async () => {
                setBusy(true);
                await refreshAllReminders();
                await refreshDiagnostics();
                setBusy(false);
                setNotice('Reminder queue rebuilt from your current subscriptions.');
              }}
              style={styles.flexButton}
            />
          </View>
        </Card>

        {/* Appearance & currency */}
        <Text style={[styles.groupTitle, { color: theme.colors.textMuted }]}>
          APPEARANCE
        </Text>
        <Card style={styles.group}>
          <View style={styles.leadSection}>
            <Text style={[styles.leadLabel, { color: theme.colors.text }]}>Theme</Text>
            <ChipGroup
              options={[
                { label: 'System', value: 'system' as ThemeMode },
                { label: 'Light', value: 'light' as ThemeMode },
                { label: 'Dark', value: 'dark' as ThemeMode },
              ]}
              value={settings.themeMode}
              onChange={(themeMode) => updateSettings({ themeMode })}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

          <View style={styles.leadSection}>
            <Text style={[styles.leadLabel, { color: theme.colors.text }]}>
              Home currency
            </Text>
            <Text style={[styles.leadHint, { color: theme.colors.textMuted }]}>
              Insights converts every subscription into this currency.
            </Text>
            <ChipGroup
              options={CURRENCIES.map((currency) => ({
                label: currency.code,
                value: currency.code as string,
              }))}
              value={settings.homeCurrency}
              onChange={(homeCurrency) => updateSettings({ homeCurrency })}
            />
          </View>
        </Card>

        {/* Data */}
        <Text style={[styles.groupTitle, { color: theme.colors.textMuted }]}>DATA</Text>
        <Card style={styles.group}>
          <SettingRow
            icon="save-outline"
            title="Stored on this device"
            subtitle={`${items.length} subscription${
              items.length === 1 ? '' : 's'
            } saved locally. Nothing is uploaded to a server.`}
          />
          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
          <SettingRow
            icon="information-circle-outline"
            title="About & licences"
            subtitle="Version, open-source libraries, and privacy"
            onPress={() => navigation.navigate('About')}
          />
          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
          <SettingRow
            icon="trash-outline"
            title="Erase all data"
            subtitle="Deletes every subscription and cancels all reminders"
            destructive
            onPress={onEraseData}
          />
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 8 },
  groupTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 12,
    marginLeft: 4,
  },
  group: { paddingVertical: 4 },
  divider: { height: StyleSheet.hairlineWidth },
  leadSection: { gap: 8, paddingVertical: 12 },
  leadLabel: { fontSize: 15, fontWeight: '600' },
  leadHint: { fontSize: 12, lineHeight: 16 },
  value: { fontSize: 15, fontWeight: '600' },
  buttonRow: { flexDirection: 'row', gap: 10, paddingVertical: 12 },
  flexButton: { flex: 1 },
});
