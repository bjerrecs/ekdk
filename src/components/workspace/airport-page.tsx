'use client';

import { BookOpen, ChevronRight, Cloud, FileText, Map, Maximize, Navigation, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { chartGroup } from '@/lib/chart-policy';
import { sources } from '@/lib/data';
import { useWeather, WeatherReport, WeatherSummary } from '@/components/airport-weather';
import useBriefings from '@/components/use-briefings';
import GroundDiagram, { GroundLineSample, groundLayout } from '@/components/ground-diagram';
import RunwayDiagram from '@/components/runway-diagram';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApproachMatrix } from './approach-matrix';
import { PageHeader } from './page-header';
import { caption, ChartRows, columns, gutter, Kpi, KpiUnit, Panel, Row, SourceLink, Unavailable } from './parts';
import { airportTabs, airportTopics, type AirportTab } from './types';
import type { Workspace } from './use-workspace';

const chartGroups = ['Aerodrome', 'Approaches', 'Arrivals', 'Departures', 'References'];

/** Live figures that stay in view on every tab of the airport. */
function AirportStatus({ ws }: { ws: Workspace }) {
  const { report, error, age, stale } = useWeather(ws.airport!.id);
  const inUse = ws.runwayInUse;
  const runways = inUse?.arrival ? inUse.departure && inUse.departure !== inUse.arrival ? <>{inUse.arrival}<KpiUnit>arr</KpiUnit><span className="mx-2 text-ink-off">·</span>{inUse.departure}<KpiUnit>dep</KpiUnit></> : inUse.arrival : '—';
  return <div title={ws.runwaySource} className="grid grid-cols-2 gap-x-5 gap-y-4 lg:grid-cols-4">
    <Kpi label="Runway in use" value={runways} chip={<Badge variant="secondary">{inUse ? inUse.source.label : 'Checking VATSIM ATIS…'}</Badge>} />
    <Kpi label="Wind" value={report?.wind || '—'} />
    <Kpi label="QNH" value={report?.qnh || '—'} />
    <Kpi label="METAR" value={report ? age : 'Unavailable'} chip={error && report ? <Badge variant="warning">Cached</Badge> : stale ? <Badge variant="warning">Stale</Badge> : undefined} />
  </div>;
}

function AdcButton({ ws, className }: { ws: Workspace; className?: string }) {
  const airport = ws.airport!;
  return <Button variant="outline" size="sm" className={className} onClick={() => ws.aerodromeChart ? ws.openChart(airport, ws.aerodromeChart) : ws.openAirport(airport, 'charts')}><Maximize data-icon="inline-start" />Official ADC</Button>;
}

function LayoutCard({ ws }: { ws: Workspace }) {
  return <Card size="sm" className="gap-0 pb-0">
    <CardContent>
      <div className="relative h-80 rounded-xl bg-sunken p-4">
        <RunwayDiagram icao={ws.airport!.id} className="size-full" />
        <AdcButton ws={ws} className="absolute top-3 right-3" />
      </div>
    </CardContent>
    <p className={cn(caption, 'px-4 py-3')}>Chart-derived runway schematic · not for navigation</p>
  </Card>;
}

/** The simplified taxiway schematic. Its labels stay readable down to 32rem, so a narrower card scrolls sideways; the top band of the frame is kept clear for the chart button. */
function GroundCard({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  const legend = groundLayout(airport.id)?.legend;
  return <Card size="sm" className="gap-0 pb-0">
    <CardContent>
      <div className="relative rounded-xl bg-sunken p-4">
        <div className="overflow-x-auto"><GroundDiagram icao={airport.id} className="h-auto w-full min-w-[32rem]" /></div>
        <AdcButton ws={ws} className="absolute top-3 right-3" />
      </div>
      {legend?.length ? <ul className="flex flex-col gap-1.5 px-1 pt-3">{legend.map(({ style, text }) => <li key={style} className="flex items-center gap-2.5"><GroundLineSample style={style} /><span>{text}</span></li>)}</ul> : null}
    </CardContent>
    <p className={cn(caption, 'px-4 py-3')}>Simplified from <a className="rounded-sm underline underline-offset-3 hover:text-foreground" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>, with the taxiway names of the Naviair ADC · not to scale, not for navigation</p>
  </Card>;
}

function RunwayTable({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  return <Panel title="Runway details" icon={Navigation} flush>
    <Table>
      <TableHeader><TableRow><TableHead>Runway</TableHead><TableHead>Length</TableHead><TableHead>Surface</TableHead><TableHead className="text-right">Reference</TableHead></TableRow></TableHeader>
      <TableBody>{airport.runways.map(runway => {
        const threshold = ws.layout?.thresholds.find(value => value.runway === runway);
        return <TableRow key={runway}>
          <TableCell className="font-medium text-foreground tabular-nums">{runway}{runway === ws.runwayInUse?.arrival && <Badge variant="info" className="ml-2.5">In use</Badge>}</TableCell>
          <TableCell className="tabular-nums">{threshold ? `${threshold.length.toLocaleString()} m` : 'Unavailable'}</TableCell>
          <TableCell>{threshold?.surface || 'Unavailable'}</TableCell>
          <TableCell className="text-right"><Button variant="link" size="sm" className="px-0" onClick={() => ws.openApproach(airport, runway)}>Approach<ChevronRight data-icon="inline-end" /></Button></TableCell>
        </TableRow>;
      })}</TableBody>
    </Table>
    <p className={cn(caption, 'border-t px-5.5 py-3')}>Source: NAVIAIR AIP AD 2 runway physical characteristics; threshold geometry cross-checked against ADC.</p>
  </Panel>;
}

function ConfigurationCard({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  return <Panel title="Working configuration" icon={Settings} contentClassName="flex flex-col gap-3.5">
    <div className="grid grid-cols-2 gap-3">{(['arrivals', 'departures'] as const).map(field => <div key={field} className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={`configuration-${field}`} className={cn(caption, 'capitalize')}>{field}</label>
      <Select value={ws.configuration?.[field] || ''} onValueChange={value => ws.configure(field, value)}>
        <SelectTrigger id={`configuration-${field}`} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>{airport.runways.map(runway => <SelectItem key={runway} value={runway}>{runway}</SelectItem>)}</SelectContent>
      </Select>
    </div>)}</div>
    <p className={caption}>{ws.manualConfiguration ? <>Set manually · <button type="button" className="rounded-sm font-medium text-brand-ink underline-offset-4 hover:underline" onClick={ws.resetConfiguration}>Use runway in use</button></> : ws.runwaySource}</p>
  </Panel>;
}

const wikiDate = (value: string | null) => value ? ` · updated ${value.slice(0, 10)}` : '';

function LocalReferences({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  const briefing = useBriefings().data?.briefings[airport.id];
  return <Panel title="Local references" icon={Map}><div className="-mx-2 -my-1.5 flex flex-col">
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
    {loading && !data ? <p role="status" className="text-muted-foreground">Loading wiki links…</p> : <>
      {error && !data && <Unavailable variant="error">{error}</Unavailable>}
      {data && !briefing && <Unavailable>The wiki has no briefing page for {airport.id}.</Unavailable>}
      <div className="-mx-2 -my-1.5 flex flex-col">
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
    <div className={cn(gutter, 'pt-4 md:pt-[26px]')}><PageHeader ws={ws} code={airport.id} title={airport.name} subtitle={[airport.local, 'Copenhagen FIR'].filter(Boolean).join(' · ')} /></div>
    {/* From tablet width up the KPI row and the tabs stay in view together; on phones only the tabs do, so the wrapper steps out of the layout there. */}
    <div className="z-10 bg-background max-md:contents md:sticky md:top-0">
      <div className={cn(gutter, 'pt-6')}><AirportStatus ws={ws} /></div>
      <div className={cn(gutter, 'z-10 bg-background pt-3 pb-2 max-md:sticky max-md:top-0 md:pt-5 md:pb-4')}>
        <div className="no-scrollbar -mx-1 overflow-x-auto p-1"><TabsList aria-label={`${airport.name} sections`}>{airportTabs.map(({ value, label }) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}</TabsList></div>
      </div>
    </div>
    <div className={cn(gutter, 'pt-1 pb-6 md:pb-7')}>
      <TabsContent value="summary" className={columns}>
        <div className="flex min-w-0 flex-col gap-5"><LayoutCard ws={ws} /><RunwayTable ws={ws} /></div>
        <div className="flex min-w-0 flex-col gap-5">
          <ConfigurationCard ws={ws} />
          <Panel title="Weather" icon={Cloud} action={<Button variant="ghost" size="sm" onClick={() => ws.openAirport(airport, 'weather')}>Details<ChevronRight data-icon="inline-end" /></Button>}><WeatherSummary airport={airport.id} /></Panel>
          <LocalReferences ws={ws} />
        </div>
      </TabsContent>
      <TabsContent value="charts" className="flex flex-col gap-5">
        <BriefingPanel ws={ws} />
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-muted-foreground">Official Naviair chart library. Open charts stay in quick access with their zoom and position.</p><SourceLink type="charts" size="sm" /></div>
        {ws.chartsLoading || ws.chartsError
          ? <Card><CardContent><ChartRows charts={ws.charts} loading={ws.chartsLoading} error={ws.chartsError} retry={ws.retryCharts} open={openChart} /></CardContent></Card>
          : <div className="grid items-start gap-5 lg:grid-cols-2">{chartGroups.filter(group => ws.charts.some(chart => chartGroup(chart) === group)).map(group => <Panel key={group} title={group} icon={group === 'Aerodrome' ? Map : FileText}><ChartRows charts={ws.charts.filter(chart => chartGroup(chart) === group)} loading={false} error="" retry={ws.retryCharts} open={openChart} /></Panel>)}</div>}
        {!ws.chartsLoading && !ws.chartsError && !ws.charts.length && <Unavailable variant="empty">No applicable chart was found in the current Naviair catalogue.</Unavailable>}
      </TabsContent>
      <TabsContent value="approaches"><ApproachMatrix ws={ws} /></TabsContent>
      <TabsContent value="weather" className={columns}>
        <div className="flex min-w-0 flex-col gap-5"><WeatherReport airport={airport.id} /></div>
        <ConfigurationCard ws={ws} />
      </TabsContent>
      <TabsContent value="ground" className={taxiways?.info?.length ? 'grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]' : 'flex flex-col gap-5'}>
        {taxiways ? <GroundCard ws={ws} /> : <LayoutCard ws={ws} />}
        {taxiways?.info?.length ? <Panel title="Taxiways" icon={Navigation} contentClassName="flex flex-col gap-3">
          {taxiways.info.map(section => <div key={section.label} className="grid grid-cols-[6rem_1fr] gap-3 border-b pb-3 last-of-type:border-0"><span className="text-muted-foreground">{section.label}</span><div className="flex flex-col text-foreground">{section.lines.map(line => <span key={line}>{line.replace(/\bTWY\s+/g, '')}</span>)}</div></div>)}
          <p className={caption}>Source: Naviair {airport.id} ADC · AIP Denmark</p>
        </Panel> : !taxiways && <Unavailable variant="empty">A reviewed taxiway layout has not been connected for {airport.id}. Open the official ADC for ground movement.</Unavailable>}
      </TabsContent>
      <TabsContent value="procedures" className="grid items-start gap-5 lg:grid-cols-2">
        <LocalReferences ws={ws} />
        <Panel title="Local procedures" icon={BookOpen} contentClassName="flex flex-col items-start gap-3">
          <Unavailable className="w-full">Reviewed {airport.id} local procedures have not been connected.</Unavailable>
          <p className="text-muted-foreground">Use the controller reference source to verify current procedures before your session.</p>
          <SourceLink type="procedures" size="sm" />
        </Panel>
      </TabsContent>
    </div>
  </Tabs>;
}
