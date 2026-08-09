/**
 * Exchange-rate service.
 *
 * The happy path matters least here — what matters is that every network
 * failure mode degrades predictably: timeout, non-200, malformed JSON, and
 * offline-with-cache.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '../src/constants';
import { convert, fetchRates, getRates, isFresh, FxError } from '../src/services/fx';
import type { FxRates } from '../src/types';

const OK_PAYLOAD = {
  result: 'success',
  base_code: 'USD',
  rates: { USD: 1, GBP: 0.75, EUR: 0.9, JPY: 150 },
};

function mockFetchOnce(implementation: () => Promise<unknown>) {
  (global as unknown as { fetch: jest.Mock }).fetch = jest.fn(implementation);
}

function jsonResponse(body: unknown, ok = true, status = 200) {
  return Promise.resolve({ ok, status, json: () => Promise.resolve(body) });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe('convert', () => {
  const rates = OK_PAYLOAD.rates;

  it('returns the amount unchanged for the same currency', () => {
    expect(convert(10, 'GBP', 'GBP', rates)).toBe(10);
  });

  it('converts through the USD base correctly', () => {
    // 7.50 GBP -> 10 USD -> 9 EUR
    expect(convert(7.5, 'GBP', 'EUR', rates)).toBeCloseTo(9, 5);
  });

  it('converts from the base currency', () => {
    expect(convert(10, 'USD', 'GBP', rates)).toBeCloseTo(7.5, 5);
  });

  it('returns null when the source currency is unknown', () => {
    expect(convert(10, 'XYZ', 'GBP', rates)).toBeNull();
  });

  it('returns null when the target currency is unknown', () => {
    expect(convert(10, 'GBP', 'XYZ', rates)).toBeNull();
  });
});

describe('isFresh', () => {
  it('is false for null', () => {
    expect(isFresh(null)).toBe(false);
  });

  it('is true inside the cache window', () => {
    const rates: FxRates = { base: 'USD', rates: {}, fetchedAt: 1_000_000 };
    expect(isFresh(rates, 1_000_000 + 60_000)).toBe(true);
  });

  it('is false once the cache window has passed', () => {
    const rates: FxRates = { base: 'USD', rates: {}, fetchedAt: 0 };
    expect(isFresh(rates, 13 * 60 * 60 * 1000)).toBe(false);
  });
});

describe('fetchRates', () => {
  it('parses a successful response', async () => {
    mockFetchOnce(() => jsonResponse(OK_PAYLOAD));
    const result = await fetchRates();
    expect(result.base).toBe('USD');
    expect(result.rates.GBP).toBe(0.75);
  });

  it('drops non-numeric rate entries rather than trusting them', async () => {
    mockFetchOnce(() =>
      jsonResponse({
        ...OK_PAYLOAD,
        rates: { GBP: 0.75, BAD: 'nonsense', ZERO: 0, NEG: -1 },
      }),
    );
    expect((await fetchRates()).rates).toEqual({ GBP: 0.75 });
  });

  it('throws on a non-200 response', async () => {
    mockFetchOnce(() => jsonResponse({}, false, 503));
    await expect(fetchRates()).rejects.toThrow(FxError);
    await expect(fetchRates()).rejects.toThrow(/503/);
  });

  it('throws when the body is not JSON', async () => {
    mockFetchOnce(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('bad')),
      }),
    );
    await expect(fetchRates()).rejects.toThrow(/not valid JSON/);
  });

  it('throws when the payload reports a failure result', async () => {
    mockFetchOnce(() => jsonResponse({ result: 'error', rates: {} }));
    await expect(fetchRates()).rejects.toThrow(/unexpected format/);
  });

  it('throws when no usable rates are present', async () => {
    mockFetchOnce(() => jsonResponse({ ...OK_PAYLOAD, rates: { BAD: 'x' } }));
    await expect(fetchRates()).rejects.toThrow(/no usable rates/);
  });

  it('reports a connection problem when fetch rejects', async () => {
    mockFetchOnce(() => Promise.reject(new TypeError('Network request failed')));
    await expect(fetchRates()).rejects.toThrow(/No internet connection/);
  });

  it('reports a timeout when the request is aborted', async () => {
    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    mockFetchOnce(() => Promise.reject(abortError));
    await expect(fetchRates()).rejects.toThrow(/took too long/);
  });
});

describe('getRates', () => {
  it('returns fresh network data and caches it', async () => {
    mockFetchOnce(() => jsonResponse(OK_PAYLOAD));
    const result = await getRates();

    expect(result.error).toBeNull();
    expect(result.stale).toBe(false);
    expect(result.data?.rates.GBP).toBe(0.75);
    expect(await AsyncStorage.getItem(STORAGE_KEYS.fxRates)).not.toBeNull();
  });

  it('serves the cache without a network call while it is fresh', async () => {
    mockFetchOnce(() => jsonResponse(OK_PAYLOAD));
    await getRates();

    const fetchSpy = (global as unknown as { fetch: jest.Mock }).fetch;
    fetchSpy.mockClear();

    const second = await getRates();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(second.data?.rates.GBP).toBe(0.75);
    expect(second.stale).toBe(false);
  });

  it('refetches when forced, even with a fresh cache', async () => {
    mockFetchOnce(() => jsonResponse(OK_PAYLOAD));
    await getRates();

    const fetchSpy = (global as unknown as { fetch: jest.Mock }).fetch;
    fetchSpy.mockClear();

    await getRates(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back to stale cache when the network fails', async () => {
    mockFetchOnce(() => jsonResponse(OK_PAYLOAD));
    await getRates();

    mockFetchOnce(() => Promise.reject(new TypeError('offline')));
    const result = await getRates(true);

    expect(result.data?.rates.GBP).toBe(0.75); // still usable
    expect(result.stale).toBe(true);
    expect(result.error).toMatch(/No internet connection/);
  });

  it('reports an error with no data when the network fails and nothing is cached', async () => {
    mockFetchOnce(() => Promise.reject(new TypeError('offline')));
    const result = await getRates();

    expect(result.data).toBeNull();
    expect(result.stale).toBe(false);
    expect(result.error).toMatch(/No internet connection/);
  });
});
