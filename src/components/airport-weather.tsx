'use client';

import { useEffect, useState } from 'react';
import { Cloud, ExternalLink, Gauge, RefreshCw, Target, Thermometer, Wind } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Panel, Stat } from '@/components/workspace/parts';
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
  const state = error ? report ? `${age} · cached` : 'Unavailable' : report ? `${age}${stale ? ' · stale' : ''}` : loading ? 'Loading' : 'Unavailable';
  return <div className={cn('flex flex-col gap-3', className)}>
    <Stat label="Wind" value={report?.wind || '—'} />
    <Stat label="QNH" value={report?.qnh || '—'} />
    <Stat label="METAR" value={<span title={error || 'Source: VATSIM METAR'} className={cn('font-medium', (stale || error) && 'text-warning')}>{state}</span>} />
  </div>;
}

export function WeatherSummary({ airport }: { airport: string }) {
  const { report, error, age } = useWeather(airport);
  const rows = [['Wind', report?.wind || '—'], ['QNH', report?.qnh || '—'], ['Observation age', report ? `${age}${error ? ' · cached' : ''}` : 'Unavailable'], ['Source', 'VATSIM METAR']];
  return <dl className="divide-y text-sm">{rows.map(([label, value]) => <div key={label} className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{value}</dd></div>)}</dl>;
}

export function WeatherReport({ airport }: { airport: string }) {
  const { report, error, loading, age, stale, retry } = useWeather(airport);
  const decoded = [{ label: 'Wind', icon: Wind, value: report?.wind }, { label: 'Visibility', icon: Target, value: report?.visibility }, { label: 'Cloud', icon: Cloud, value: report?.cloud }, { label: 'QNH', icon: Gauge, value: report?.qnh }, { label: 'Temperature', icon: Thermometer, value: report?.temperature }, { label: 'Dew point', icon: Thermometer, value: report?.dewPoint }];
  return <>
    <Panel title="METAR observation" icon={Cloud} action={<Button variant="outline" size="sm" disabled={loading} onClick={retry}><RefreshCw data-icon="inline-start" />Refresh</Button>} contentClassName="flex flex-col gap-3">
      <div className="flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground"><span className={cn((stale || (error && report)) && 'text-warning')}>Age: {age}{stale && ' · stale'}{error && report && ' · cached'}</span><span>Source: VATSIM METAR</span></div>
      {report?.observedAt && <p className="text-xs text-muted-foreground">Observed {new Date(report.observedAt).toUTCString()}</p>}
      <div className="rounded-md border bg-muted px-3 py-2.5 font-mono text-sm break-words">{report?.raw || (loading ? 'Loading VATSIM METAR…' : 'No observation available.')}</div>
      {error && <p role="alert" className="text-sm text-warning">{error}</p>}
      <Button variant="link" size="sm" className="self-start px-0" asChild><a href={`https://metar.vatsim.net/${airport.toLowerCase()}`} target="_blank" rel="noreferrer">Open original METAR<ExternalLink data-icon="inline-end" /></a></Button>
    </Panel>
    <Panel title="Decoded observation" contentClassName="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{decoded.map(({ label, icon: Icon, value }) => <div key={label} className="flex items-center gap-3"><Icon className="size-5 shrink-0 text-muted-foreground" /><Stat label={label} value={value || '—'} /></div>)}</div>
      <p className="text-xs text-muted-foreground">Decoded from the observation portion only. Consult the raw METAR for trends and additional groups. TAF is not supplied by this service.</p>
    </Panel>
  </>;
}
