/**
 * Insights — what all of this actually costs.
 *
 * This is the screen that talks to the network. Subscriptions can be billed in
 * different currencies, so totals are converted into the user's home currency
 * using live rates from a public API. It demonstrates the full async lifecycle:
 *
 *   loading → success | (network error + cached fallback) | (error + retry)
 *
 * When rates cannot be fetched and nothing is cached, the screen still renders:
 * it falls back to counting only entries already in the home currency and says
 * so, rather than showing a wrong number or a blank page.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { Screen } from '../components/Screen';
import { StatTile } from '../components/StatTile';
import { getCategory } from '../constants';
import { convert, getRates } from '../services/fx';
import { useSettings } from '../state/SettingsContext';
import { useSubscriptions } from '../state/SubscriptionsContext';
import { useTheme } from '../theme/ThemeContext';
import type { AsyncState, FxRates } from '../types';
import { yearlyEquivalent } from '../utils/billing';
import { formatDateTime, formatMoney } from '../utils/format';
import { summariseSpend, totalsByCategory } from '../utils/selectors';

export function InsightsScreen() {
  const theme = useTheme();
  const { items } = useSubscriptions();
  const { settings } = useSettings();

  const [fx, setFx] = useState<AsyncState<FxRates>>({
    data: null,
    loading: true,
    error: null,
    stale: false,
  });

  const loadRates = useCallback(async (force = false) => {
    setFx((current) => ({ ...current, loading: true }));
    const result = await getRates(force);
    setFx(result);
  }, []);

  useEffect(() => {
    void loadRates(false);
  }, [loadRates]);

  /**
   * Converts an amount into the home currency.
   * Without rates, only amounts already in the home currency can be counted —
   * returning null for the rest keeps the totals honest.
   */
  const convertToHome = useCallback(
    (amount: number, currency: string): number | null => {
      if (currency === settings.homeCurrency) return amount;
      if (!fx.data) return null;
      return convert(amount, currency, settings.homeCurrency, fx.data.rates);
    },
    [fx.data, settings.homeCurrency],
  );

  const spend = useMemo(
    () => summariseSpend(items, convertToHome),
    [items, convertToHome],
  );

  const { totals, skipped } = useMemo(
    () => totalsByCategory(items, convertToHome),
    [items, convertToHome],
  );

  const activeCount = items.filter((item) => item.status !== 'cancelled').length;
  const trialCount = items.filter((item) => item.status === 'trial').length;
  const cancelledCount = items.filter((item) => item.status === 'cancelled').length;

  /** Money saved by everything the user has cancelled, per year. */
  const cancelledSavings = useMemo(
    () =>
      items
        .filter((item) => item.status === 'cancelled')
        .reduce((sum, item) => {
          const yearly = yearlyEquivalent(
            item.cost,
            item.cycle,
            item.customIntervalDays,
          );
          return sum + (convertToHome(yearly, item.currency) ?? 0);
        }, 0),
    [items, convertToHome],
  );

  if (items.length === 0) {
    return (
      <Screen>
        <EmptyState
          icon="stats-chart-outline"
          title="Nothing to analyse yet"
          message="Add a few subscriptions and this screen will show what they cost per month and per year, broken down by category."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={fx.loading}
            onRefresh={() => loadRates(true)}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* Network status: honest about where the numbers came from. */}
        {fx.loading && !fx.data ? (
          <Card style={styles.loadingCard}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={[styles.loadingText, { color: theme.colors.textMuted }]}>
              Fetching today's exchange rates…
            </Text>
          </Card>
        ) : null}

        {fx.error && fx.stale ? (
          <Banner
            tone="warning"
            message={`${fx.error} Showing rates cached ${
              fx.data ? formatDateTime(new Date(fx.data.fetchedAt)) : 'earlier'
            }.`}
            actionLabel="Retry"
            onAction={() => loadRates(true)}
          />
        ) : null}

        {fx.error && !fx.data ? (
          <Banner
            tone="error"
            message={`${fx.error} Totals below only include subscriptions billed in ${settings.homeCurrency}.`}
            actionLabel="Retry"
            onAction={() => loadRates(true)}
          />
        ) : null}

        {!fx.error && fx.data && !fx.loading ? (
          <Text style={[styles.ratesNote, { color: theme.colors.textMuted }]}>
            Converted to {settings.homeCurrency} using rates from{' '}
            {formatDateTime(new Date(fx.data.fetchedAt))}. Pull down to refresh.
          </Text>
        ) : null}

        <View style={styles.statRow}>
          <StatTile
            label="Per month"
            value={formatMoney(spend.monthly, settings.homeCurrency)}
            caption={`${activeCount} active`}
            icon="calendar-outline"
          />
          <StatTile
            label="Per year"
            value={formatMoney(spend.yearly, settings.homeCurrency)}
            caption="at current prices"
            icon="trending-up-outline"
          />
        </View>

        <View style={styles.statRow}>
          <StatTile
            label="Trial exposure"
            value={formatMoney(spend.trialExposure, settings.homeCurrency)}
            caption={`${trialCount} trial${trialCount === 1 ? '' : 's'} will convert`}
            icon="hourglass-outline"
            tone={spend.trialExposure > 0 ? 'warning' : 'success'}
          />
          <StatTile
            label="Saved by cancelling"
            value={formatMoney(cancelledSavings, settings.homeCurrency)}
            caption={`${cancelledCount} cancelled, per year`}
            icon="checkmark-circle-outline"
            tone="success"
          />
        </View>

        {spend.skipped > 0 ? (
          <Text style={[styles.skippedNote, { color: theme.colors.textMuted }]}>
            {spend.skipped} subscription{spend.skipped === 1 ? '' : 's'} excluded — no
            exchange rate available for {settings.homeCurrency}.
          </Text>
        ) : null}

        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Where the money goes
        </Text>

        {totals.length === 0 ? (
          <Card>
            <Text style={[styles.emptyBreakdown, { color: theme.colors.textMuted }]}>
              No category totals available yet
              {skipped > 0 ? ' — exchange rates are needed first.' : '.'}
            </Text>
            {skipped > 0 ? (
              <Button
                label="Load exchange rates"
                variant="secondary"
                onPress={() => loadRates(true)}
                style={styles.retryButton}
              />
            ) : null}
          </Card>
        ) : (
          <Card style={styles.breakdownCard}>
            {totals.map((entry) => {
              const category = getCategory(entry.category);
              return (
                <View
                  key={entry.category}
                  style={styles.breakdownRow}
                  accessibilityRole="text"
                  accessibilityLabel={`${category.label}: ${formatMoney(
                    entry.monthly,
                    settings.homeCurrency,
                  )} per month, ${Math.round(entry.share * 100)} percent of spend, ${
                    entry.count
                  } item${entry.count === 1 ? '' : 's'}`}
                >
                  <View style={styles.breakdownHeader}>
                    <View style={[styles.dot, { backgroundColor: category.color }]} />
                    <Text style={[styles.breakdownLabel, { color: theme.colors.text }]}>
                      {category.label}
                    </Text>
                    <Text
                      style={[styles.breakdownCount, { color: theme.colors.textMuted }]}
                    >
                      {entry.count}
                    </Text>
                    <Text style={[styles.breakdownValue, { color: theme.colors.text }]}>
                      {formatMoney(entry.monthly, settings.homeCurrency)}
                    </Text>
                  </View>
                  {/* Simple proportional bar — no chart library needed. */}
                  <View
                    style={[
                      styles.barTrack,
                      { backgroundColor: theme.colors.surfaceAlt },
                    ]}
                  >
                    <View
                      style={[
                        styles.barFill,
                        {
                          backgroundColor: category.color,
                          width: `${Math.max(2, entry.share * 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  loadingCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  ratesNote: { fontSize: 11, lineHeight: 15 },
  skippedNote: { fontSize: 11, lineHeight: 15 },
  statRow: { flexDirection: 'row', gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 8 },
  breakdownCard: { gap: 16 },
  breakdownRow: { gap: 7 },
  breakdownHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  breakdownLabel: { flex: 1, fontSize: 14, fontWeight: '600' },
  breakdownCount: { fontSize: 12 },
  breakdownValue: { fontSize: 14, fontWeight: '700' },
  barTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 7, borderRadius: 4 },
  emptyBreakdown: { fontSize: 13, lineHeight: 18 },
  retryButton: { marginTop: 12 },
});
