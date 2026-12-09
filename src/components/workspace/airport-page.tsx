'use client';

import { BookOpen, ChevronRight, Cloud, FileText, Map, Maximize, Navigation, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { chartGroup } from '@/lib/chart-policy';
import { sources } from '@/lib/data';
import { useWeather, WeatherReport, WeatherSummary } from '@/components/airport-weather';
import useBriefings from '@/components/use-briefings';
import RunwayDiagram, { groundLayout } from '@/components/runway-diagram';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApproachMatrix } from './approach-matrix';
import { ChartRows, Panel, Row, SourceLink, Stat, Unavailable } from './parts';
import { airportTabs, airportTopics, type AirportTab } from './types';
import type { Workspace } from './use-workspace';

const chartGroups = ['Aerodrome', 'Approaches', 'Arrivals', 'Departures', 'References'];
const columns = 'grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]';

/** Live figures that stay in view on every tab of the airport. */
function AirportStatus({ ws }: { ws: Workspace }) {
  const { report, error, age, stale } = useWeather(ws.airport!.id);
  const inUse = ws.runwayInUse;
  const runways = inUse?.arrival ? inUse.departure && inUse.departure !== inUse.arrival ? `${inUse.arrival} arr · ${inUse.departure} dep` : inUse.arrival : '—';
  return <div title={ws.runwaySource} className="flex flex-wrap items-start gap-x-6 gap-y-2 rounded-lg border bg-card px-4 py-2 md:ml-auto">
    <Stat label="Runway in use" value={runways} detail={inUse ? inUse.source.label : 'Checking VATSIM ATIS…'} />
    <Stat label="Wind" value={report?.wind || '—'} />
    <Stat label="QNH" value={report?.qnh || '—'} />
    <Stat label="METAR" value={report ? age : 'Unavailable'} detail={error && report ? 'cached' : stale ? 'stale' : undefined} tone="warning" />
  </div>;
}

function LayoutCard({ ws, ground = false }: { ws: Workspace; ground?: boolean }) {
  const airport = ws.airport!;
  const taxiways = ground ? groundLayout(airport.id) : undefined;
  const label = taxiways ? taxiways.source.kind === 'osm' ? 'Taxiways and runway pavement © OpenStreetMap contributors · not for navigation' : 'Runways and taxiways derived from Naviair ADC · not for navigation' : 'Chart-derived runway schematic · not for navigation';
  return <Card className="gap-0 py-0">
    <div className={cn('relative bg-(--diagram-surface) p-4', ground ? 'min-h-96' : 'h-80')}>
      <RunwayDiagram icao={airport.id} ground={ground} className={ground ? 'h-auto w-full' : 'size-full'} />
      <Button variant="outline" size="sm" className="absolute top-3 right-3 bg-card" onClick={() => ws.aerodromeChart ? ws.openChart(airport, ws.aerodromeChart) : ws.openAirport(airport, 'charts')}><Maximize data-icon="inline-start" />Official ADC</Button>
    </div>
    <p className="border-t px-4 py-2 text-xs text-muted-foreground">{label}</p>
  </Card>;
}

function RunwayTable({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  return <Panel title="Runway details" icon={Navigation} contentClassName="flex flex-col gap-3 px-0">
    <Table>
      <TableHeader><TableRow><TableHead className="pl-4">Runway</TableHead><TableHead>Length</TableHead><TableHead>Surface</TableHead><TableHead className="pr-4 text-right">Reference</TableHead></TableRow></TableHeader>
      <TableBody>{airport.runways.map(runway => {
        const threshold = ws.layout?.thresholds.find(value => value.runway === runway);
        return <TableRow key={runway}>
          <TableCell className="pl-4 font-medium">{runway}{runway === ws.runwayInUse?.arrival && <Badge variant="secondary" className="ml-2">In use</Badge>}</TableCell>
          <TableCell className="tabular-nums">{threshold ? `${threshold.length.toLocaleString()} m` : 'Unavailable'}</TableCell>
          <TableCell>{threshold?.surface || 'Unavailable'}</TableCell>
          <TableCell className="pr-4 text-right"><Button variant="link" size="sm" className="px-0" onClick={() => ws.openApproach(airport, runway)}>Approach<ChevronRight data-icon="inline-end" /></Button></TableCell>
        </TableRow>;
      })}</TableBody>
    </Table>
    <p className="px-4 text-xs text-muted-foreground">Source: NAVIAIR AIP AD 2 runway physical characteristics; threshold geometry cross-checked against ADC.</p>
  </Panel>;
}

function ConfigurationCard({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  return <Panel title="Working configuration" icon={Settings} contentClassName="flex flex-col gap-3">
    {(['arrivals', 'departures'] as const).map(field => <div key={field} className="flex items-center justify-between gap-4">
      <label htmlFor={`configuration-${field}`} className="text-sm capitalize">{field}</label>
      <Select value={ws.configuration?.[field] || ''} onValueChange={value => ws.configure(field, value)}>
        <SelectTrigger id={`configuration-${field}`} className="w-28"><SelectValue /></SelectTrigger>
        <SelectContent>{airport.runways.map(runway => <SelectItem key={runway} value={runway}>{runway}</SelectItem>)}</SelectContent>
      </Select>
    </div>)}
    <p className="text-xs text-muted-foreground">{ws.manualConfiguration ? <>Set manually · <button type="button" className="font-medium text-accent-foreground underline-offset-4 hover:underline" onClick={ws.resetConfiguration}>Use runway in use</button></> : ws.runwaySource}</p>
  </Panel>;
}

const wikiDate = (value: string | null) => value ? ` · updated ${value.slice(0, 10)}` : '';

function LocalReferences({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  const briefing = useBriefings().data?.briefings[airport.id];
  return <Panel title="Local references" icon={Map}><div className="-mx-2 flex flex-col">
    {briefing && <Row icon={BookOpen} title="Airport briefing & charts" detail={`VATSIM Scandinavia wiki${wikiDate(briefing.updatedAt)}`} href={briefing.url} />}
    {airportTopics.map(topic => <Row key={topic} title={topic} onClick={() => ws.openReference(`${airport.id} ${topic}`)} />)}
  </div></Panel>;
}

/** The VATSIM Scandinavia briefing for this airport, from the wiki's "Danish Airports & Charts" book. */
function BriefingPanel({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  const { data, loading, error } = useBriefings();
  const briefing = data?.briefings[airport.id];
  return <Panel title="VATSIM Scandinavia briefing & charts" icon={BookOpen} contentClassName="flex flex-col gap-3">
    {loading && !data ? <p role="status" className="text-sm text-muted-foreground">Loading wiki links…</p> : <>
      {error && !data && <Unavailable>{error}</Unavailable>}
      {data && !briefing && <Unavailable>The wiki has no briefing page for {airport.id}.</Unavailable>}
      <div className="-mx-2 flex flex-col">
        {briefing && <Row icon={BookOpen} title={briefing.title} detail={`Airport briefing and charts${wikiDate(briefing.updatedAt)}`} href={briefing.url} />}
        <Row icon={Map} title={data?.book.title || 'Danish Airports & Charts'} detail="All Danish airport briefings on the VATSIM Scandinavia wiki" href={data?.book.url || sources.briefings} />
      </div>
    </>}
  </Panel>;
}

/** Everything about one airport, under one heading: the tabs replace the old airport-dependent sidebar sections. */
export function AirportPage({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  const taxiways = groundLayout(airport.id);
  const openChart = (chart: Parameters<Workspace['openChart']>[1]) => ws.openChart(airport, chart);
  return <Tabs value={ws.tab} onValueChange={value => ws.openAirport(airport, value as AirportTab)} className="gap-0">
    <div className="sticky top-0 z-10 border-b bg-background px-4 pt-4 md:px-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="flex h-11 min-w-20 items-center justify-center rounded-md bg-primary px-3 font-mono text-lg font-bold text-primary-foreground">{airport.id}</span>
        <div className="min-w-0"><h1 className="truncate text-2xl font-semibold tracking-tight">{airport.name}</h1><p className="truncate text-sm text-muted-foreground">{[airport.local, 'Copenhagen FIR'].filter(Boolean).join(' · ')}</p></div>
        <AirportStatus ws={ws} />
      </div>
      <TabsList variant="line" aria-label={`${airport.name} sections`} className="mt-3 mb-1 max-w-full justify-start overflow-x-auto">{airportTabs.map(({ value, label }) => <TabsTrigger key={value} value={value} className="flex-none px-2.5">{label}</TabsTrigger>)}</TabsList>
    </div>
    <div className="mx-auto w-full max-w-[1500px] p-4 md:p-6">
      <TabsContent value="summary" className={columns}>
        <div className="flex min-w-0 flex-col gap-4"><LayoutCard ws={ws} /><RunwayTable ws={ws} /></div>
        <div className="flex min-w-0 flex-col gap-4">
          <ConfigurationCard ws={ws} />
          <Panel title="Weather" icon={Cloud} action={<Button variant="ghost" size="sm" onClick={() => ws.openAirport(airport, 'weather')}>Details<ChevronRight data-icon="inline-end" /></Button>}><WeatherSummary airport={airport.id} /></Panel>
          <LocalReferences ws={ws} />
        </div>
      </TabsContent>
      <TabsContent value="charts" className="flex flex-col gap-4">
        <BriefingPanel ws={ws} />
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Official Naviair chart library. Open charts stay in quick access with their zoom and position.</p><SourceLink type="charts" size="sm" /></div>
        {ws.chartsLoading || ws.chartsError
          ? <Card><CardContent><ChartRows charts={ws.charts} loading={ws.chartsLoading} error={ws.chartsError} retry={ws.retryCharts} open={openChart} /></CardContent></Card>
          : <div className="grid items-start gap-4 lg:grid-cols-2">{chartGroups.filter(group => ws.charts.some(chart => chartGroup(chart) === group)).map(group => <Panel key={group} title={group} icon={group === 'Aerodrome' ? Map : FileText}><ChartRows charts={ws.charts.filter(chart => chartGroup(chart) === group)} loading={false} error="" retry={ws.retryCharts} open={openChart} /></Panel>)}</div>}
        {!ws.chartsLoading && !ws.chartsError && !ws.charts.length && <Unavailable>No applicable chart was found in the current Naviair catalogue.</Unavailable>}
      </TabsContent>
      <TabsContent value="approaches"><ApproachMatrix ws={ws} /></TabsContent>
      <TabsContent value="weather" className={columns}>
        <div className="flex min-w-0 flex-col gap-4"><WeatherReport airport={airport.id} /></div>
        <ConfigurationCard ws={ws} />
      </TabsContent>
      <TabsContent value="ground" className={taxiways?.info?.length ? columns : 'flex flex-col gap-4'}>
        <LayoutCard ws={ws} ground />
        {taxiways?.info?.length ? <Panel title="Taxiways" icon={Navigation} contentClassName="flex flex-col gap-3">
          {taxiways.info.map(section => <div key={section.label} className="grid grid-cols-[6rem_1fr] gap-3 border-b pb-3 text-sm last-of-type:border-0"><span className="text-muted-foreground">{section.label}</span><div className="flex flex-col">{section.lines.map(line => <span key={line}>{line.replace(/\bTWY\s+/g, '')}</span>)}</div></div>)}
          <p className="text-xs text-muted-foreground">Source: Naviair {airport.id} ADC · AIP Denmark</p>
        </Panel> : !taxiways && <Unavailable>A reviewed taxiway layout has not been connected for {airport.id}. Open the official ADC for ground movement.</Unavailable>}
      </TabsContent>
      <TabsContent value="procedures" className="grid items-start gap-4 lg:grid-cols-2">
        <LocalReferences ws={ws} />
        <Panel title="Local procedures" icon={BookOpen} contentClassName="flex flex-col items-start gap-3">
          <Unavailable>Reviewed {airport.id} local procedures have not been connected.</Unavailable>
          <p className="text-sm text-muted-foreground">Use the controller reference source to verify current procedures before your session.</p>
          <SourceLink type="procedures" size="sm" />
        </Panel>
      </TabsContent>
    </div>
  </Tabs>;
}
