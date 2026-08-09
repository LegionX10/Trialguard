/**
 * About — version, privacy posture, and the open-source licences the app
 * depends on.
 *
 * Shipping a visible licence list is the honest minimum when an app is built on
 * MIT-licensed libraries, and it keeps the attribution requirement satisfied
 * inside the product rather than only in the repository.
 */

import React from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';

import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { useTheme } from '../theme/ThemeContext';

const LIBRARIES = [
  { name: 'React Native 0.86', licence: 'MIT', use: 'Cross-platform UI runtime' },
  { name: 'Expo SDK 57', licence: 'MIT', use: 'Native module layer and tooling' },
  { name: 'React Navigation 7', licence: 'MIT', use: 'Stack and tab navigation' },
  { name: 'expo-notifications', licence: 'MIT', use: 'Local reminder scheduling' },
  {
    name: '@react-native-async-storage/async-storage',
    licence: 'MIT',
    use: 'On-device persistence',
  },
  {
    name: '@react-native-community/datetimepicker',
    licence: 'MIT',
    use: 'Native date and time pickers',
  },
  { name: '@expo/vector-icons (Ionicons)', licence: 'MIT', use: 'Iconography' },
  {
    name: 'open.er-api.com',
    licence: 'Free tier, CC BY-SA 4.0 attribution',
    use: 'Exchange rates',
  },
];

export function AboutScreen() {
  const theme = useTheme();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.headerCard}>
          <View style={[styles.logo, { backgroundColor: theme.colors.primaryMuted }]}>
            <Ionicons name="shield-checkmark" size={30} color={theme.colors.primary} />
          </View>
          <Text style={[styles.title, { color: theme.colors.text }]}>TrialGuard</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
            Free-trial and subscription expiry tracker
          </Text>
          <Text style={[styles.version, { color: theme.colors.textMuted }]}>
            Version {version} · {Platform.OS === 'ios' ? 'iOS' : 'Android'}
          </Text>
        </Card>

        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Privacy</Text>
        <Card>
          <Text style={[styles.body, { color: theme.colors.textMuted }]}>
            Everything you enter stays on this device in local storage. TrialGuard has no
            account, no analytics and no bank connection — it never sees your card or
            statement. The only network request the app makes is an anonymous call for
            public exchange rates, used to total your spending in one currency. Decline
            it and the app still works; only the converted totals are affected.
          </Text>
        </Card>

        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          How reminders work
        </Text>
        <Card>
          <Text style={[styles.body, { color: theme.colors.textMuted }]}>
            Reminders are scheduled locally with the operating system, so they arrive
            even with no internet connection and without a push server. Because the OS
            owns the queue, reminders are rebuilt every time the app starts and whenever
            you change a reminder setting. If you deny notification permission, or force
            stop the app, the system may drop pending alerts.
          </Text>
        </Card>

        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Open-source licences
        </Text>
        <Card style={styles.licenceCard}>
          {LIBRARIES.map((library) => (
            <View key={library.name} style={styles.licenceRow}>
              <Text style={[styles.licenceName, { color: theme.colors.text }]}>
                {library.name}
              </Text>
              <Text style={[styles.licenceMeta, { color: theme.colors.textMuted }]}>
                {library.licence} · {library.use}
              </Text>
            </View>
          ))}
          <Text style={[styles.licenceFooter, { color: theme.colors.textMuted }]}>
            TrialGuard itself is released under the MIT licence. Full text is in LICENSE
            in the project repository.
          </Text>
        </Card>

        <Text
          style={[styles.link, { color: theme.colors.primary }]}
          onPress={() => Linking.openURL('https://www.exchangerate-api.com')}
          accessibilityRole="link"
        >
          Exchange rates by ExchangeRate-API
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  headerCard: { alignItems: 'center', gap: 5, paddingVertical: 24 },
  logo: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: { fontSize: 21, fontWeight: '700' },
  subtitle: { fontSize: 13 },
  version: { fontSize: 12, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginTop: 10 },
  body: { fontSize: 13, lineHeight: 20 },
  licenceCard: { gap: 12 },
  licenceRow: { gap: 2 },
  licenceName: { fontSize: 13, fontWeight: '600' },
  licenceMeta: { fontSize: 11 },
  licenceFooter: { fontSize: 11, lineHeight: 16, marginTop: 4 },
  link: { fontSize: 12, textAlign: 'center', marginTop: 8 },
});
