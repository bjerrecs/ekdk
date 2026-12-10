import { auth } from '@/auth';
import { isVatsimSession } from '@/lib/auth-policy';
import { airports } from '@/lib/data';
import { airportMetar } from '@/lib/metar-service';
import { selectRunways } from '@/lib/runway-selection';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const ATIS_FEED = 'https://data.vatsim.net/v3/afv-atis-data.json';
let atisCache: { entries: unknown[]; timestamp: number } | null = null;
let atisPending: Promise<unknown[]> | null = null;

// The sidebar asks about every airport at once, so concurrent requests share one download of the feed.
async function atisEntries() {
  if (atisCache && Date.now() - atisCache.timestamp < 30_000) return atisCache.entries;
  atisPending ??= (async () => {
    try {
      const response = await fetch(ATIS_FEED, { signal: AbortSignal.timeout(10_000), cache: 'no-store', redirect: 'error' });
      if (!response.ok) throw new Error('VATSIM ATIS feed unavailable');
      const entries = await response.json();
      if (!Array.isArray(entries)) throw new Error('Unexpected VATSIM ATIS feed');
      atisCache = { entries, timestamp: Date.now() };
      return entries as unknown[];
    } finally { atisPending = null; }
  })();
  return atisPending;
}

export async function GET(request: Request) {
  if (!isVatsimSession(await auth())) return NextResponse.json({ error: 'VATSIM sign-in required.' }, { status: 401 });
  const airport = new URL(request.url).searchParams.get('airport')?.toUpperCase();
  if (!airports.some(value => value.id === airport)) return NextResponse.json({ error: 'Select a supported airport.' }, { status: 400 });
  // Either source may fail on its own; the selection falls through to the next priority.
  const [atis, report] = await Promise.allSettled([atisEntries(), airportMetar(airport!)]);
  const result = selectRunways({ airport, atis: atis.status === 'fulfilled' ? atis.value : [], metar: report.status === 'fulfilled' ? report.value : '' });
  return NextResponse.json({ airport, ...result, atisUnavailable: atis.status === 'rejected', retrievedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'private, no-store' } });
}
