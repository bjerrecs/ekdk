'use client';

import { useEffect, useRef } from 'react';
import { ChevronLeft, ExternalLink, FileText, Info, Maximize, Minus, Pin, Plus, RotateCw } from 'lucide-react';
import PdfDocument from '@/components/pdf-document';
import useCharts from '@/components/use-charts';
import { Button } from '@/components/ui/button';
import { SourceLink } from './parts';
import type { Airport, Item, ViewerState } from './types';
import { defaultViewer, type Workspace } from './use-workspace';

/** Charts are the only documents: each keeps its own zoom, rotation and scroll position while open. */
export function ChartViewer({ ws, item, airport, active }: { ws: Workspace; item: Item; airport: Airport; active: boolean }) {
  const viewport = useRef<HTMLDivElement>(null);
  const { charts, loading, error, retry } = useCharts(airport.id);
  const chart = charts.find(value => value.name === item.chartName);
  const state = ws.workspace.viewers[item.id] || defaultViewer;
  const update = (next: ViewerState) => ws.updateViewer(item.id, next);
  const pinned = ws.isPinned(item);
  useEffect(() => {
    if (active && viewport.current) { viewport.current.scrollLeft = state.left; viewport.current.scrollTop = state.top; }
  }, [active]);
  const zoom = (amount: number) => update({ ...state, zoom: Math.min(250, Math.max(50, state.zoom + amount)) });
  return <section hidden={!active} className="flex min-h-0 flex-1 flex-col">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b bg-card px-3 py-2">
      <Button variant="ghost" size="sm" onClick={() => ws.openAirport(airport, 'charts')}><ChevronLeft data-icon="inline-start" />{airport.id} charts</Button>
      <span aria-hidden className="h-5 w-px bg-border" />
      <h1 className="flex min-w-40 flex-1 items-center gap-2 truncate text-sm font-semibold"><FileText className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{item.label}</span></h1>
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="outline" size="icon-sm" aria-label="Zoom out" disabled={state.zoom <= 50} onClick={() => zoom(-25)}><Minus /></Button>
        <span className="w-12 text-center text-xs tabular-nums">{state.zoom}%</span>
        <Button variant="outline" size="icon-sm" aria-label="Zoom in" disabled={state.zoom >= 250} onClick={() => zoom(25)}><Plus /></Button>
        <Button variant="outline" size="sm" onClick={() => update(defaultViewer)}><Maximize data-icon="inline-start" />Fit</Button>
        <Button variant="outline" size="sm" onClick={() => update({ ...state, rotation: (state.rotation + 90) % 360 })}><RotateCw data-icon="inline-start" />Rotate</Button>
        <Button variant={pinned ? 'secondary' : 'outline'} size="sm" aria-pressed={pinned} onClick={() => ws.togglePin(item)}><Pin data-icon="inline-start" />{pinned ? 'Pinned' : 'Pin'}</Button>
        <SourceLink type="charts" size="sm">Source portal</SourceLink>
      </div>
    </div>
    <div className="flex flex-wrap gap-x-6 gap-y-1 border-b bg-card px-4 py-1.5 text-xs text-muted-foreground"><span>Source: NAVIAIR · AIP Denmark</span><span>{chart?.name || 'Resolving current document…'}</span><span>Version effective: {chart?.effective || 'Unavailable'}</span></div>
    <div ref={viewport} tabIndex={0} aria-label="Chart document viewport" className="chart-viewport min-h-0 flex-1 overflow-auto overscroll-contain bg-muted p-3 outline-none md:p-5" onScroll={event => { if (active) update({ ...state, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop }); }}>
      <div className="mx-auto min-w-70 shrink-0" style={{ width: `${state.zoom}%` }}>
        {chart ? <PdfDocument icao={airport.id} name={chart.name} rotation={state.rotation} /> : <div className="flex min-h-96 flex-col items-center justify-center gap-4 p-6 text-center text-sm text-muted-foreground">
          <FileText className="size-7" />
          <p className="max-w-md">{loading ? 'Resolving official Naviair chart…' : error || 'Choose a current chart from the airport chart library.'}</p>
          {error && <Button variant="outline" size="sm" onClick={retry}>Retry catalogue</Button>}
        </div>}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t bg-card px-4 py-2 text-xs text-muted-foreground">
      <Info className="size-3.5 shrink-0" /><span>Official source PDF · verify chart revision and applicability before use.</span>
      {chart && <a className="ml-auto inline-flex items-center gap-1 font-medium text-accent-foreground underline-offset-4 hover:underline" href={chart.url} target="_blank" rel="noreferrer">Open original source<ExternalLink className="size-3" /></a>}
    </div>
  </section>;
}
