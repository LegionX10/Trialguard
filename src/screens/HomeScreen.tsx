/**
 * Home — the checklist of everything the user is being charged for.
 *
 * Responsibilities:
 *  - summary tiles (what is about to charge, monthly commitment)
 *  - search + status filter over the list
 *  - loading skeleton while AsyncStorage hydrates, empty state when there is
 *    nothing yet, error banner if a save failed
 *  - undo affordance after a delete
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Banner } from '../components/Banner';
import { ChipGroup, type ChipOption } from '../components/ChipGroup';
import { EmptyState } from '../components/EmptyState';
import { Screen } from '../components/Screen';
import { Snackbar } from '../components/Snackbar';
import { StatTile } from '../components/StatTile';
import { SubscriptionCard } from '../components/SubscriptionCard';
import { useNow } from '../hooks/useNow';
import { notificationsUnavailableReason } from '../services/notifications';
import { useSettings } from '../state/SettingsContext';
import { useSubscriptions } from '../state/SubscriptionsContext';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList } from '../navigation/types';
import { formatMoney } from '../utils/format';
import { monthlyEquivalent } from '../utils/billing';
import {
  filterSubscriptions,
  summariseUrgency,
  type ListFilter,
} from '../utils/selectors';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export function HomeScreen() {
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const now = useNow();
  const { settings } = useSettings();
  const {
    items,
    loading,
    error,
    lastDeleted,
    undoDelete,
    clearUndo,
    clearError,
    refreshAllReminders,
  } = useSubscriptions();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ListFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  const visible = useMemo(
    () => filterSubscriptions(items, filter, query, now),
    [items, filter, query, now],
  );

  const urgency = useMemo(() => summariseUrgency(items, now), [items, now]);

  /**
   * Monthly commitment shown in the header. Currencies are *not* converted here
   * — mixing them would be misleading — so the tile only totals entries that
   * share the user's home currency and says so when some are excluded.
   */
  const monthlyInHomeCurrency = useMemo(() => {
    const matching = items.filter(
      (item) => item.status !== 'cancelled' && item.currency === settings.homeCurrency,
    );
    const total = matching.reduce(
      (sum, item) =>
        sum + monthlyEquivalent(item.cost, item.cycle, item.customIntervalDays),
      0,
    );
    const excluded =
      items.filter((item) => item.status !== 'cancelled').length - matching.length;
    return { total, excluded };
  }, [items, settings.homeCurrency]);

  const filterOptions: ChipOption<ListFilter>[] = useMemo(
    () => [
      {
        label: 'Active',
        value: 'all',
        badge: items.filter((i) => i.status !== 'cancelled').length,
      },
      {
        label: 'Trials',
        value: 'trials',
        badge: items.filter((i) => i.status === 'trial').length,
      },
      {
        label: 'Paid',
        value: 'active',
        badge: items.filter((i) => i.status === 'active').length,
      },
      {
        label: 'Cancelled',
        value: 'cancelled',
        badge: items.filter((i) => i.status === 'cancelled').length,
      },
    ],
    [items],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    // Pull-to-refresh re-syncs the OS notification queue with current data.
    await refreshAllReminders();
    setRefreshing(false);
  }, [refreshAllReminders]);

  const openDetail = useCallback(
    (id: string) => navigation.navigate('SubscriptionDetail', { id }),
    [navigation],
  );

  const openCreate = useCallback(
    () => navigation.navigate('EditSubscription', {}),
    [navigation],
  );

  if (loading) {
    return (
      <Screen>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={[styles.loadingText, { color: theme.colors.textMuted }]}>
            Loading your subscriptions…
          </Text>
        </View>
      </Screen>
    );
  }

  const header = (
    <View style={styles.header}>
      {error ? <Banner tone="error" message={error} onDismiss={clearError} /> : null}

      {notificationsUnavailableReason ? (
        <Banner tone="warning" message={notificationsUnavailableReason} />
      ) : !settings.notificationsEnabled ? (
        <Banner
          tone="warning"
          message="Reminders are switched off, so you will not be warned before a charge."
          actionLabel="Settings"
          onAction={() => navigation.navigate('Tabs', { screen: 'Settings' })}
        />
      ) : null}

      <View style={styles.statRow}>
        <StatTile
          label="Charging within 48h"
          value={String(urgency.imminent.length)}
          caption={
            urgency.imminent.length === 1 ? '1 needs a decision' : 'need a decision'
          }
          icon="alarm-outline"
          tone={urgency.imminent.length > 0 ? 'danger' : 'success'}
        />
        <StatTile
          label={`Monthly (${settings.homeCurrency})`}
          value={formatMoney(monthlyInHomeCurrency.total, settings.homeCurrency)}
          caption={
            monthlyInHomeCurrency.excluded > 0
              ? `+${monthlyInHomeCurrency.excluded} in other currencies`
              : 'across all cycles'
          }
          icon="wallet-outline"
        />
      </View>

      <View
        style={[
          styles.searchBox,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}
      >
        <Ionicons name="search" size={17} color={theme.colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name, category or note"
          placeholderTextColor={theme.colors.textMuted}
          style={[styles.searchInput, { color: theme.colors.text }]}
          accessibilityLabel="Search subscriptions"
          returnKeyType="search"
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery('')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={17} color={theme.colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ChipGroup options={filterOptions} value={filter} onChange={setFilter} />
    </View>
  );

  return (
    <Screen>
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <SubscriptionCard
            subscription={item}
            now={now}
            onPress={() => openDetail(item.id)}
          />
        )}
        ListEmptyComponent={
          items.length === 0 ? (
            <EmptyState
              icon="shield-checkmark-outline"
              title="Nothing tracked yet"
              message="Add the free trials and subscriptions you pay for. TrialGuard reminds you 48 hours before each charge so you can cancel in time."
              actionLabel="Add your first one"
              onAction={openCreate}
            />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No matches"
              message={
                query
                  ? `Nothing matches “${query}” in this filter.`
                  : 'Nothing in this filter yet.'
              }
            />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
        keyboardDismissMode="on-drag"
      />

      <Pressable
        onPress={openCreate}
        accessibilityRole="button"
        accessibilityLabel="Add a subscription"
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: theme.colors.primary, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Ionicons
          name="add"
          size={26}
          color={theme.dark ? theme.colors.textInverse : '#FFFFFF'}
        />
      </Pressable>

      <Snackbar
        visible={lastDeleted !== null}
        message={`${lastDeleted?.name ?? 'Subscription'} deleted`}
        actionLabel="Undo"
        onAction={undoDelete}
        onTimeout={clearUndo}
        bottomOffset={24}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  header: { gap: 12, paddingBottom: 4 },
  statRow: { flexDirection: 'row', gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, fontSize: 15 },
  listContent: { padding: 16, paddingBottom: 110 },
  separator: { height: 10 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
