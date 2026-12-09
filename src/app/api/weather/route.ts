import { auth } from '@/auth';
import { isVatsimSession } from '@/lib/auth-policy';
import { airports } from '@/lib/data';
import { parseMetar } from '@/lib/metar';
import { airportMetar, metarSource } from '@/lib/metar-service';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export async function GET(request: Request) {
  if (!isVatsimSession(await auth())) return NextResponse.json({ error: 'VATSIM sign-in required.' }, { status: 401 });
  const airport = new URL(request.url).searchParams.get('airport')?.toUpperCase();
  if (!airports.some(value => value.id === airport)) return NextResponse.json({ error: 'Select a supported airport.' }, { status: 400 });
  try {
    const report = parseMetar(await airportMetar(airport!), airport);
    return NextResponse.json({ ...report, source: metarSource(airport!), retrievedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'VATSIM METAR is unavailable. Retry or check the original report.' }, { status: 502 });
  }
}
