'use client';

import { Cloud, Map, Navigation } from 'lucide-react';
import { airports } from '@/lib/data';
import { MiniWeather } from '@/components/airport-weather';
import RunwayDiagram from '@/components/runway-diagram';
import useRunwayInUse from '@/components/use-runway-in-use';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardIcon, CardTitle } from '@/components/ui/card';
import { PageHeader } from './page-header';
import { page, SourceLink } from './parts';
import type { Airport } from './types';
import type { Workspace } from './use-workspace';

/** Each card is a doorway: the header opens the airport, the footer goes straight to a tab. */
function AirportCard({ value, ws }: { value: Airport; ws: Workspace }) {
  const { data } = useRunwayInUse(value.id);
  return <Card className="gap-0">
    <CardHeader asChild><button type="button" onClick={() => ws.openAirport(value)} className="w-full rounded-t-2xl text-left transition-colors duration-150 hover:bg-sunken focus-visible:-outline-offset-2">
      <CardIcon asChild><span className="w-auto min-w-13 px-2 text-[0.8125rem] font-medium text-foreground tabular-nums">{value.id}</span></CardIcon>
      <span className="min-w-0 flex-1"><CardTitle asChild><span className="block truncate">{value.name}</span></CardTitle>{value.local && <span className="block truncate text-[0.78125rem] text-muted-foreground">{value.local}</span>}</span>
      {data?.arrival && <Badge variant="secondary" title={`${data.source.label} · ${data.source.detail}`}>RWY {data.arrival}</Badge>}
    </button></CardHeader>
    <CardContent className="flex items-center gap-4 py-4">
      <div className="h-40 min-w-0 flex-1 rounded-xl bg-sunken p-2"><RunwayDiagram icao={value.id} className="size-full" /></div>
      <MiniWeather airport={value} className="w-24 shrink-0" />
    </CardContent>
    <CardFooter className="grid grid-cols-3 gap-1 p-1.5">
      <Button variant="ghost" size="sm" onClick={() => ws.openAirport(value, 'charts')}><Map data-icon="inline-start" />Charts</Button>
      <Button variant="ghost" size="sm" onClick={() => ws.openAirport(value, 'approaches')}><Navigation data-icon="inline-start" />Approaches</Button>
      <Button variant="ghost" size="sm" onClick={() => ws.openAirport(value, 'weather')}><Cloud data-icon="inline-start" />Weather</Button>
    </CardFooter>
  </Card>;
}

export function FirOverview({ ws }: { ws: Workspace }) {
  return <div className={page}>
    <PageHeader ws={ws} title="Copenhagen FIR" subtitle={`${airports.length} airports · runway in use and METAR from VATSIM`}><SourceLink type="briefings">Danish airport briefings</SourceLink></PageHeader>
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{airports.map(value => <AirportCard key={value.id} value={value} ws={ws} />)}</div>
  </div>;
}
