import { auth } from '@/auth';
import { isVatsimSession } from '@/lib/auth-policy';
import { airports } from '@/lib/data';
import { briefingBook, summarizeBriefings } from '@/lib/wiki';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

type Briefings = ReturnType<typeof summarizeBriefings>;
let cache: { value: Briefings; timestamp: number } | null = null;
const headers = { 'Cache-Control': 'private, no-store' };

// The API token stays on the server; the browser only ever receives page titles and wiki links.
async function bookstack(base: string, path: string) {
  const response = await fetch(`${base}/api/${path}`, {
    headers: { Authorization: `Token ${process.env.BOOKSTACK_TOKEN_ID}:${process.env.BOOKSTACK_TOKEN_SECRET}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000), cache: 'no-store', redirect: 'error',
  });
  if (!response.ok) throw new Error('Wiki request failed');
  return response.json();
}

export async function GET() {
  if (!isVatsimSession(await auth())) return NextResponse.json({ error: 'VATSIM sign-in required.' }, { status: 401 });
  const base = process.env.BOOKSTACK_URL?.replace(/\/+$/, '');
  if (!base || !process.env.BOOKSTACK_TOKEN_ID || !process.env.BOOKSTACK_TOKEN_SECRET) return NextResponse.json({ error: 'The VATSIM Scandinavia wiki is not connected.' }, { status: 503, headers });
  if (cache && Date.now() - cache.timestamp < 15 * 60_000) return NextResponse.json(cache.value, { headers });
  try {
    const found = await bookstack(base, `books?filter[slug]=${encodeURIComponent(briefingBook)}`);
    const id = found?.data?.[0]?.id;
    if (!Number.isInteger(id)) throw new Error('Briefing book not found');
    const value = summarizeBriefings(await bookstack(base, `books/${id}`), airports.map(airport => airport.id), base);
    cache = { value, timestamp: Date.now() };
    return NextResponse.json(value, { headers });
  } catch {
    // A stale list of links is still useful; say nothing is available only when there is nothing.
    if (cache) return NextResponse.json(cache.value, { headers });
    return NextResponse.json({ error: 'The VATSIM Scandinavia wiki is unavailable. Open the wiki directly.' }, { status: 502, headers });
  }
}
