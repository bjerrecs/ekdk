import { airports } from './data.js';

// The network data feed VATSIM publishes in https://status.vatsim.net/status.json. Its `atis` list
// holds every ATIS station that is online, with the text it broadcasts.
export const atisSource = 'https://data.vatsim.net/v3/vatsim-data.json';

const FRESH = 30_000;
const RETRY = 15_000;
const STALE = 5 * 60_000;

/** @type {{ entries: unknown[], loadedAt: number, retryAt: number, pending: Promise<void> | null }} */
// Route handlers can be bundled separately, so the cache lives on globalThis to stay shared.
const store = globalThis.__ekdkAtisStore ??= { entries: [], loadedAt: 0, retryAt: 0, pending: null };

/**
 * The ATIS stations of the given airports in the VATSIM data feed: `ICAO_ATIS`, or `ICAO_A_ATIS` and
 * `ICAO_D_ATIS` where arrival and departure information are broadcast separately.
 * @param {{ atis?: unknown }} feed the parsed data feed
 * @param {string[]} ids airport ICAO codes
 */
export function airportAtis(feed, ids) {
  if (!Array.isArray(feed?.atis)) throw new Error('Unexpected VATSIM data feed');
  return feed.atis.filter(entry => {
    const callsign = String(entry?.callsign || '').toUpperCase();
    return ids.some(id => callsign === `${id}_ATIS` || callsign === `${id}_A_ATIS` || callsign === `${id}_D_ATIS`);
  });
}

async function refresh() {
  const response = await fetch(atisSource, { signal: AbortSignal.timeout(10_000), cache: 'no-store', redirect: 'error' });
  if (!response.ok) throw new Error('VATSIM data feed unavailable');
  store.entries = airportAtis(await response.json(), airports.map(airport => airport.id));
  store.loadedAt = Date.now();
}

/**
 * The online ATIS stations of the supported airports.
 *
 * The workspace asks about every airport at once, so all requests share one download of the feed,
 * refreshed at most every 30 seconds. The last copy bridges a short outage of the feed; after that the
 * outage is reported as one, and the runway in use falls back to the weather.
 */
export async function atisEntries() {
  const now = Date.now();
  if (now - store.loadedAt > FRESH && now >= store.retryAt) {
    store.pending ??= refresh().catch(() => { store.retryAt = Date.now() + RETRY; }).finally(() => { store.pending = null; });
  }
  if (store.pending) await store.pending;
  if (Date.now() - store.loadedAt > STALE) throw new Error('VATSIM data feed unavailable');
  return store.entries;
}
