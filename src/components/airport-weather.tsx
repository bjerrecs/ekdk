'use client';

import { useEffect, useState } from 'react';
import { Cloud, ExternalLink, Gauge, List, RefreshCw, Target, Thermometer, Wind } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { caption, Panel, Stat } from '@/components/workspace/parts';
import { observationAge } from '@/lib/metar';

type Report = { airport: string; raw: string; observedAt: string | null; wind: string; qnh: string; visibility: string; cloud: string; temperature: string; dewPoint: string; source: string };
const cache = new Map<string, Report>();
const pending = new Map<string, Promise<Report>>();
async function loadReport(airport: string) {
  if (pending.has(airport)) return pending.get(airport)!;
  const request = (async () => {
    const response = await fetch(`/api/weather?airport=${airport}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    const report = await response.json();
    if (!response.ok) throw new Error(report.error || 'METAR could not be loaded.');
    cache.set(airport, report);
    return report as Report;
  })();
  pending.set(airport, request);
  try { return await request; } finally { pending.delete(airport); }
}
export function useWeather(airport: string) {
  const [state, setState] = useState<{ airport: string; report?: Report; error: string; loading: boolean }>({ airport, report: cache.get(airport), error: '', loading: true });
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      setState(previous => ({ airport, report: previous.airport === airport ? previous.report : cache.get(airport), error: '', loading: true }));
      loadReport(airport).then(report => { if (!cancelled) setState({ airport, report, error: '', loading: false }); }).catch(error => { if (!cancelled) setState(previous => ({ ...previous, error: error.message, loading: false })); });
      setNow(Date.now());
    };
    refresh();
    const interval = setInterval(refresh, 60_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [airport, attempt]);
  const report = state.airport === airport ? state.report : undefined;
  return { report, error: state.airport === airport ? state.error : '', loading: state.loading, age: observationAge(report?.observedAt, now), stale: !!report?.observedAt && now - Date.parse(report.observedAt) > 90 * 60_000, retry: () => setAttempt(value => value + 1) };
}
/** Compact wind / QNH / age column for an airport card. */
export function MiniWeather({ airport, className }: { airport: { id: string }; className?: string }) {
  const { report, error, loading, age, stale } = useWeather(airport.id);
  const state = report ? age : loading && !error ? 'Loading' : 'Unavailable';
  const condition = report ? error ? 'Cached' : stale ? 'Stale' : '' : '';
  return <div className={cn('flex flex-col gap-3', className)}>
    <Stat label="Wind" value={report?.wind || '—'} />
    <Stat label="QNH" value={report?.qnh || '—'} />
    <Stat label="METAR" value={<span title={error || 'Source: VATSIM METAR'} className="flex flex-wrap items-center gap-x-1.5 gap-y-1">{state}{condition && <Badge variant="warning">{condition}</Badge>}</span>} />
  </div>;
}

export function WeatherSummary({ airport }: { airport: string }) {
  const { report, error, age } = useWeather(airport);
  const rows = [['Wind', report?.wind || '—'], ['QNH', report?.qnh || '—'], ['Observation age', report ? `${age}${error ? ' · cached' : ''}` : 'Unavailable'], ['Source', 'VATSIM METAR']];
  return <dl className="divide-y">{rows.map(([label, value]) => <div key={label} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium text-foreground tabular-nums">{value}</dd></div>)}</dl>;
}

export function WeatherReport({ airport }: { airport: string }) {
  const { report, error, loading, age, stale, retry } = useWeather(airport);
  const decoded = [{ label: 'Wind', icon: Wind, value: report?.wind }, { label: 'Visibility', icon: Target, value: report?.visibility }, { label: 'Cloud', icon: Cloud, value: report?.cloud }, { label: 'QNH', icon: Gauge, value: report?.qnh }, { label: 'Temperature', icon: Thermometer, value: report?.temperature }, { label: 'Dew point', icon: Thermometer, value: report?.dewPoint }];
  return <>
    <Panel title="METAR observation" icon={Cloud} action={<Button variant="outline" size="sm" disabled={loading} onClick={retry}><RefreshCw data-icon="inline-start" />Refresh</Button>} contentClassName="flex flex-col gap-3">
      <div className={cn(caption, 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1')}><span className="flex flex-wrap items-center gap-1.5 tabular-nums">Age: {age}{stale && <Badge variant="warning">Stale</Badge>}{error && report && <Badge variant="warning">Cached</Badge>}</span><span>Source: VATSIM METAR</span></div>
      {report?.observedAt && <p className={cn(caption, 'tabular-nums')}>Observed {new Date(report.observedAt).toUTCString()}</p>}
      <div className="rounded-xl bg-sunken px-3.5 py-3 break-words text-foreground tabular-nums">{report?.raw || (loading ? 'Loading VATSIM METAR…' : 'No observation available.')}</div>
      {error && <p role="alert" className="text-warning">{error}</p>}
      <Button variant="link" size="sm" className="self-start px-0" asChild><a href={`https://metar.vatsim.net/${airport.toLowerCase()}`} target="_blank" rel="noreferrer">Open original METAR<ExternalLink data-icon="inline-end" /></a></Button>
    </Panel>
    <Panel title="Decoded observation" icon={List} contentClassName="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{decoded.map(({ label, icon: Icon, value }) => <div key={label} className="flex items-center gap-3"><Icon className="size-5 shrink-0 text-ink-4" strokeWidth={1.75} /><Stat label={label} value={value || '—'} /></div>)}</div>
      <p className={caption}>Decoded from the observation portion only. Consult the raw METAR for trends and additional groups. TAF is not supplied by this service.</p>
    </Panel>
  </>;
}
