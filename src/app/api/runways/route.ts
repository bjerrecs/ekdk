import { auth } from '@/auth';
import { isVatsimSession } from '@/lib/auth-policy';
import { airports } from '@/lib/data';
import { atisEntries } from '@/lib/atis-service';
import { airportMetar } from '@/lib/metar-service';
import { selectRunways } from '@/lib/runway-selection';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  if (!isVatsimSession(await auth())) return NextResponse.json({ error: 'VATSIM sign-in required.' }, { status: 401 });
  const airport = new URL(request.url).searchParams.get('airport')?.toUpperCase();
  if (!airports.some(value => value.id === airport)) return NextResponse.json({ error: 'Select a supported airport.' }, { status: 400 });
  // Either source may fail on its own; the selection falls through to the next priority.
  const [atis, report] = await Promise.allSettled([atisEntries(), airportMetar(airport!)]);
  const result = selectRunways({ airport, atis: atis.status === 'fulfilled' ? atis.value : [], metar: report.status === 'fulfilled' ? report.value : '' });
  return NextResponse.json({ airport, ...result, atisUnavailable: atis.status === 'rejected', retrievedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'private, no-store' } });
}
