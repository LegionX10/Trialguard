/**
 * Foreign-exchange rates for the Insights screen.
 *
 * The app is local-first, but subscriptions are often billed in different
 * currencies, so totals need a common denominator. Rates come from a free,
 * key-less public API (open.er-api.com).
 *
 * Network handling requirements this module satisfies:
 *  - a timeout, so a hanging request cannot leave a spinner on screen forever
 *  - HTTP and payload validation, not just `try/catch`
 *  - an AsyncStorage cache that is served first when fresh, and served as a
 *    *stale* fallback when the network fails, so the screen still works offline
 *  - a `stale` flag so the UI can be honest about where the numbers came from
 */

import { FX_CACHE_TTL_MS, FX_ENDPOINT, FX_TIMEOUT_MS } from '../constants';
import type { AsyncState, FxRates } from '../types';
import { loadCachedRates, saveCachedRates } from './storage';

export class FxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FxError';
  }
}

/** Wraps `fetch` with an abort-based timeout. */
async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** True when a cached payload is still inside its TTL. */
export function isFresh(rates: FxRates | null, now: number = Date.now()): boolean {
  if (!rates) return false;
  return now - rates.fetchedAt < FX_CACHE_TTL_MS;
}

/** Performs the network call and validates the response shape. */
export async function fetchRates(): Promise<FxRates> {
  let response: Response;
  try {
    response = await fetchWithTimeout(FX_ENDPOINT, FX_TIMEOUT_MS);
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new FxError(
      aborted
        ? 'The exchange-rate service took too long to respond.'
        : 'No internet connection.',
    );
  }

  if (!response.ok) {
    throw new FxError(`Exchange-rate service returned ${response.status}.`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new FxError('Exchange-rate response was not valid JSON.');
  }

  const body = payload as { result?: string; base_code?: string; rates?: unknown };
  if (body.result !== 'success' || typeof body.rates !== 'object' || body.rates === null) {
    throw new FxError('Exchange-rate response was in an unexpected format.');
  }

  const rates: Record<string, number> = {};
  for (const [code, value] of Object.entries(body.rates as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      rates[code] = value;
    }
  }
  if (Object.keys(rates).length === 0) {
    throw new FxError('Exchange-rate response contained no usable rates.');
  }

  return { base: body.base_code ?? 'USD', rates, fetchedAt: Date.now() };
}

/**
 * Returns rates for the Insights screen.
 *
 * @param forceRefresh skip the freshness check (pull-to-refresh / retry button)
 */
export async function getRates(forceRefresh = false): Promise<AsyncState<FxRates>> {
  let cached: FxRates | null = null;
  try {
    cached = await loadCachedRates();
  } catch {
    cached = null; // a broken cache is not fatal, just refetch
  }

  if (!forceRefresh && isFresh(cached)) {
    return { data: cached, loading: false, error: null, stale: false };
  }

  try {
    const fresh = await fetchRates();
    try {
      await saveCachedRates(fresh);
    } catch {
      // Failing to cache is harmless — we still have the rates in memory.
    }
    return { data: fresh, loading: false, error: null, stale: false };
  } catch (error) {
    const message =
      error instanceof FxError ? error.message : 'Could not load exchange rates.';
    if (cached) {
      // Offline but usable: show the old numbers and label them as such.
      return { data: cached, loading: false, error: message, stale: true };
    }
    return { data: null, loading: false, error: message, stale: false };
  }
}

/**
 * Converts between two currencies using USD-based rates.
 *
 * `rates[X]` is "how many X per 1 USD", so cross-rates are
 * `amount / rates[from] * rates[to]`.
 * Returns `null` when either currency is missing from the table, which lets the
 * caller show "—" instead of a silently wrong number.
 */
export function convert(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>,
): number | null {
  if (from === to) return amount;
  const fromRate = rates[from];
  const toRate = rates[to];
  if (!fromRate || !toRate) return null;
  return (amount / fromRate) * toRate;
}
