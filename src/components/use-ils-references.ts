'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChartDescriptor } from '@/lib/chart-types';

export type IlsValues = { course: string | null; frequency: string | null; identifier: string | null };
export type IlsVariant = IlsValues & { chart: ChartDescriptor; issue: string | null; kind?: string };
export type IlsReference = IlsValues & { variants: IlsVariant[]; conflicts: string[]; checkedAt: string };
export type IlsEntry = { loading: boolean; reference?: IlsReference; error?: string };

/**
 * Course, frequency and identifier for every ILS runway of an airport, read from the current charts.
 *
 * Each runway means downloading and reading its charts on the server, so the runways are asked for one
 * at a time rather than all at once, starting with the one the caller cares about most.
 */
export default function useIlsReferences(airport: string, runways: string[], first?: string) {
  const [state, setState] = useState<{ airport: string; entries: Record<string, IlsEntry> }>({ airport, entries: {} });
  const [attempt, setAttempt] = useState(0);
  const priority = useRef(first);
  priority.current = first;
  const key = runways.join(',');
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const order = key ? key.split(',').sort((a, b) => Number(b === priority.current) - Number(a === priority.current)) : [];
    setState(previous => ({ airport, entries: Object.fromEntries(order.map(runway => [runway, { loading: true, reference: previous.airport === airport ? previous.entries[runway]?.reference : undefined }])) }));
    const settle = (runway: string, entry: IlsEntry) => { if (!cancelled) setState(previous => previous.airport === airport ? { airport, entries: { ...previous.entries, [runway]: entry } } : previous); };
    (async () => {
      for (const runway of order) {
        if (cancelled) return;
        try {
          const response = await fetch(`/api/approaches/ils?airport=${airport}&runway=${runway}`, { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(90_000)]) });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'The ILS reference could not be loaded.');
          settle(runway, { loading: false, reference: result });
        } catch (failure) {
          settle(runway, { loading: false, error: failure instanceof Error ? failure.message : 'ILS extraction failed.' });
        }
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [airport, key, attempt]);
  return { entries: state.airport === airport ? state.entries : {}, loading: Object.values(state.entries).some(entry => entry.loading), refresh: () => setAttempt(value => value + 1) };
}
