import { airports } from './data.js';

const FRESH = 60_000;
const RETRY = 15_000;
const MAX_BACKOFF = 15 * 60_000;
const STALE = 5 * 60_000;

/** @type {{ reports: Map<string, string>, loadedAt: number, retryAt: number, pending: Promise<void> | null }} */
// Route handlers can be bundled separately, so the cache lives on globalThis to stay shared.
const store = globalThis.__ekdkMetarStore ??= { reports: new Map(), loadedAt: 0, retryAt: 0, pending: null };

/**
 * How long to wait before asking again after a failed request: the service's own Retry-After when it
 * sends one (it does when rate-limiting), otherwise a short pause.
 * @param {string | null | undefined} retryAfter seconds, as sent in the Retry-After header
 */
export function backoff(retryAfter) {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.max(seconds * 1000, RETRY), MAX_BACKOFF) : RETRY;
}

export const metarSource = icao => `https://metar.vatsim.net/${icao.toLowerCase()}`;

/**
 * Splits the METAR service's one-report-per-line answer by station.
 * @param {string} text
 * @param {string[]} ids
 */
export function splitMetars(text, ids) {
  const reports = new Map();
  for (const line of text.split(/\r?\n/)) {
    const report = line.trim();
    const id = report.slice(0, 4).toUpperCase();
    if (report[4] === ' ' && ids.includes(id) && !reports.has(id)) reports.set(id, report);
  }
  return reports;
}

async function refresh() {
  const ids = airports.map(airport => airport.id);
  const response = await fetch(metarSource(ids.join(',')), { signal: AbortSignal.timeout(10_000), cache: 'no-store', redirect: 'error' });
  if (!response.ok) {
    store.retryAt = Date.now() + backoff(response.headers.get('retry-after'));
    throw new Error('METAR service unavailable');
  }
  store.reports = splitMetars(await response.text(), ids);
  store.loadedAt = Date.now();
}

/**
 * The current raw METAR for a supported airport.
 *
 * The METAR service rate-limits bursts, and the workspace asks about every airport at once (overview
 * cards, sidebar runway in use, airport status). All of them are therefore served from one upstream
 * request for the whole FIR, refreshed at most once a minute. After a failure it waits before asking
 * again, for as long as the service says when it is rate-limiting.
 * @param {string} icao
 */
export async function airportMetar(icao) {
  const now = Date.now();
  if (now - store.loadedAt > FRESH && now >= (store.retryAt || 0)) {
    store.pending ??= refresh().catch(() => { store.retryAt = Math.max(store.retryAt || 0, Date.now() + RETRY); }).finally(() => { store.pending = null; });
  }
  if (store.pending) await store.pending;
  const report = store.reports.get(icao);
  // The last observations bridge a short outage; after that the outage is reported as one.
  if (!report || Date.now() - store.loadedAt > STALE) throw new Error('METAR service unavailable');
  return report;
}
