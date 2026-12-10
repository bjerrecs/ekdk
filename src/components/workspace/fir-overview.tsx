'use client';

import { ChevronRight, Cloud, Map, Navigation } from 'lucide-react';
import { airports } from '@/lib/data';
import { MiniWeather } from '@/components/airport-weather';
import RunwayDiagram from '@/components/runway-diagram';
import useRunwayInUse from '@/components/use-runway-in-use';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { PageHeading, SourceLink } from './parts';
import type { Airport } from './types';
import type { Workspace } from './use-workspace';

/** Each card is a doorway: the heading opens the airport, the footer goes straight to a tab. */
function AirportCard({ value, ws }: { value: Airport; ws: Workspace }) {
  const { data } = useRunwayInUse(value.id);
  return <Card className="gap-0 py-0">
    <button type="button" onClick={() => ws.openAirport(value)} className="group/open flex h-16 items-center gap-3 rounded-t-xl px-4 pt-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex h-9 min-w-16 items-center justify-center rounded-md bg-primary px-2 font-mono text-sm font-bold text-primary-foreground">{value.id}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold tracking-tight">{value.name}</span>{value.local && <span className="block truncate text-xs text-muted-foreground">{value.local}</span>}</span>
      {data?.arrival && <Badge variant="secondary" title={`${data.source.label} · ${data.source.detail}`}>RWY {data.arrival}</Badge>}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/open:translate-x-0.5" />
    </button>
    <CardContent className="flex items-center gap-4 py-3">
      <div className="h-40 min-w-0 flex-1"><RunwayDiagram icao={value.id} className="size-full" /></div>
      <MiniWeather airport={value} className="w-24 shrink-0 border-l pl-4" />
    </CardContent>
    <CardFooter className="grid grid-cols-3 gap-1 p-1.5">
      <Button variant="ghost" size="sm" onClick={() => ws.openAirport(value, 'charts')}><Map data-icon="inline-start" />Charts</Button>
      <Button variant="ghost" size="sm" onClick={() => ws.openAirport(value, 'approaches')}><Navigation data-icon="inline-start" />Approaches</Button>
      <Button variant="ghost" size="sm" onClick={() => ws.openAirport(value, 'weather')}><Cloud data-icon="inline-start" />Weather</Button>
    </CardFooter>
  </Card>;
}

export function FirOverview({ ws }: { ws: Workspace }) {
  return <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 md:p-6">
    <PageHeading title="Copenhagen FIR" description={`${airports.length} airports · runway in use and METAR from VATSIM`}><SourceLink type="briefings" size="sm">Danish airport briefings</SourceLink></PageHeading>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{airports.map(value => <AirportCard key={value.id} value={value} ws={ws} />)}</div>
  </div>;
}
