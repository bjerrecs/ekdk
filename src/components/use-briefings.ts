'use client';

import { useEffect, useState } from 'react';

export type WikiLink = { title: string; url: string; updatedAt: string | null };
export type Briefings = { book: { title: string; url: string }; briefings: Record<string, WikiLink>; general: WikiLink[] };

let cache: { value: Briefings; timestamp: number } | null = null;
let pending: Promise<Briefings> | null = null;

// One list covers every airport, so the whole workspace shares a single request.
async function fetchBriefings() {
  if (cache && Date.now() - cache.timestamp < 15 * 60_000) return cache.value;
  pending ??= (async () => {
    try {
      const response = await fetch('/api/wiki/briefings', { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
      const result = await response.json();
      if (!response.ok || !result.briefings) throw new Error(result.error || 'The wiki links could not be loaded.');
      cache = { value: result, timestamp: Date.now() };
      return result as Briefings;
    } finally { pending = null; }
  })();
  return pending;
}

/** Links to the VATSIM Scandinavia airport briefings and charts. */
export default function useBriefings() {
  const [state, setState] = useState<{ data?: Briefings; loading: boolean; error: string }>({ data: cache?.value, loading: !cache, error: '' });
  useEffect(() => {
    let cancelled = false;
    fetchBriefings().then(data => { if (!cancelled) setState({ data, loading: false, error: '' }); }).catch(error => { if (!cancelled) setState(previous => ({ data: previous.data, loading: false, error: error instanceof Error ? error.message : 'The wiki links could not be loaded.' })); });
    return () => { cancelled = true; };
  }, []);
  return state;
}
