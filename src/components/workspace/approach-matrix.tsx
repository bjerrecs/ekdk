'use client';

import { useMemo } from 'react';
import { ArrowUpRight, FileText, Map, Navigation, Pin, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { approachMatrix } from '@/lib/chart-policy';
import type { ChartDescriptor } from '@/lib/chart-types';
import RunwayDiagram from '@/components/runway-diagram';
import useIlsReferences, { type IlsEntry, type IlsValues } from '@/components/use-ils-references';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { caption, ChartRows, columns, Panel, Unavailable } from './parts';
import type { Item } from './types';
import type { Workspace } from './use-workspace';

type Procedure = { name: string; note: string; pages: { page: number | null; chart: ChartDescriptor }[] };
// Pins and search still speak of RNAV; the charts call the same approaches RNP.
const pinProcedure: Record<string, string> = { ILS: 'ILS', RNP: 'RNAV', VOR: 'VOR', NDB: 'NDB' };

function Figures({ values, className }: { values: IlsValues; className?: string }) {
  const figures = [['Course', values.course && `${values.course}°`], ['Freq', values.frequency && `${values.frequency} MHz`], ['Ident', values.identifier]];
  return <dl className={cn('flex flex-wrap gap-x-4 gap-y-0.5', className)}>{figures.map(([label, value]) => <div key={label} className="flex items-baseline gap-1.5">
    <dt className={caption}>{label}</dt><dd className="font-medium text-foreground tabular-nums">{value || '—'}</dd>
  </div>)}</dl>;
}

/** One procedure for one runway: its name, any qualifier, and a button per chart page. */
function ProcedureLine({ procedure, values, open }: { procedure: Procedure; values?: IlsValues; open: (chart: ChartDescriptor) => void }) {
  return <div className="flex flex-col gap-1">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-medium text-foreground">{procedure.name}</span>
      {procedure.note && <span className={caption}>{procedure.note}</span>}
      <span className="flex gap-1">{procedure.pages.map(({ page, chart }) => <Button key={chart.name} variant="outline" size="xs" title={chart.title} aria-label={`Open ${chart.title}`} className="tabular-nums" onClick={() => open(chart)}><FileText data-icon="inline-start" />{page ?? 'Chart'}</Button>)}</span>
    </div>
    {values && <Figures values={values} />}
  </div>;
}

/** The ILS cell leads with the figures a controller reads out, then lists the charts like any other cell. */
function IlsCell({ procedures, entry, open }: { procedures: Procedure[]; entry?: IlsEntry; open: (chart: ChartDescriptor) => void }) {
  const reference = entry?.reference;
  const readable = reference?.variants.filter(variant => variant.kind !== 'supplement') || [];
  const agreed = !!reference && !!reference.course && !!reference.frequency && !!reference.identifier;
  // When the charts for one runway do not agree, each procedure shows the figures from its own chart.
  const own = (procedure: Procedure) => agreed ? undefined : readable.find(variant => procedure.pages.some(page => page.chart.name === variant.chart.name) && (variant.course || variant.frequency || variant.identifier));
  return <div className="flex flex-col gap-2">
    {agreed && <Figures values={reference} />}
    {!reference && entry?.loading && <p role="status" className={caption}>Reading the current chart…</p>}
    {!reference && entry?.error && <p role="alert" className="text-[0.78125rem] text-warning">{entry.error}</p>}
    {reference && !agreed && <p className="text-[0.78125rem] text-warning">{reference.conflicts.length ? 'Charts for this runway differ; figures are shown per chart.' : 'Some figures could not be read from the chart. Open it to check.'}</p>}
    {procedures.map(procedure => <ProcedureLine key={procedure.name + procedure.note} procedure={procedure} values={own(procedure)} open={open} />)}
  </div>;
}

/**
 * Every approach to every runway in one view. ILS comes first because it is the preferred approach in
 * Denmark, but each published type has its own column, so the alternatives are always visible.
 */
export function ApproachMatrix({ ws }: { ws: Workspace }) {
  const airport = ws.airport!;
  const matrix = useMemo(() => approachMatrix(ws.charts, airport.runways, airport.id), [ws.charts, airport]);
  const inUse = ws.runwayInUse?.arrival;
  const ils = useIlsReferences(airport.id, matrix.rows.filter(row => row.cells.ILS).map(row => row.runway), inUse || ws.workspace.runway);
  const openAdc = () => ws.aerodromeChart ? ws.openChart(airport, ws.aerodromeChart) : ws.openAirport(airport, 'charts');
  const pin = (runway: string, type: string): Item => ({ id: `${airport.id}-${pinProcedure[type]}-${runway}`, airportId: airport.id, label: `${airport.id} · ${type} ${runway}`, section: 'approaches', runway, procedure: pinProcedure[type] });

  return <div className={cn(columns, 'lg:grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px]')}>
    <div className="flex min-w-0 flex-col gap-5">
      {ws.chartsLoading && !ws.charts.length || ws.chartsError
        ? <Card><CardContent><ChartRows charts={[]} loading={ws.chartsLoading} error={ws.chartsError} retry={ws.retryCharts} open={() => {}} /></CardContent></Card>
        : !matrix.types.length
          ? <Unavailable variant="empty">No instrument approach chart is published for {airport.id} in the current Naviair catalogue.</Unavailable>
          : <Card className="gap-0 py-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead className="w-32">Runway</TableHead>
                {matrix.types.map(type => <TableHead key={type.id} className={type.id === 'ILS' ? 'min-w-80' : 'min-w-36'}>{type.label}{type.id === 'ILS' && <Badge variant="info" className="ml-2">Preferred</Badge>}</TableHead>)}
                <TableHead className="w-10"><span className="sr-only">Pin</span></TableHead>
              </TableRow></TableHeader>
              <TableBody>{matrix.rows.map(row => {
                const length = ws.layout?.thresholds.find(value => value.runway === row.runway)?.length;
                const first = matrix.types.find(type => row.cells[type.id]);
                const item = first && pin(row.runway, first.id);
                const pinned = ws.isPinned(item);
                return <TableRow key={row.runway} data-state={row.runway === ws.workspace.runway ? 'selected' : undefined} className="align-top hover:bg-transparent">
                  <TableCell className="py-3.5">
                    <div className="text-lg leading-tight font-medium text-foreground tabular-nums">{row.runway}</div>
                    {length && <div className={cn(caption, 'tabular-nums')}>{length.toLocaleString()} m</div>}
                    {row.runway === inUse && <Badge variant="info" className="mt-1.5">In use</Badge>}
                  </TableCell>
                  {first ? matrix.types.map(type => {
                    const procedures = row.cells[type.id];
                    return <TableCell key={type.id} className="py-3.5 whitespace-normal">
                      {!procedures ? <span className="text-muted-foreground" title={`No ${type.label} approach is published for runway ${row.runway}`}>—</span>
                        : type.id === 'ILS' ? <IlsCell procedures={procedures} entry={ils.entries[row.runway]} open={chart => ws.openChart(airport, chart, row.runway)} />
                          : <div className="flex flex-col gap-2">{procedures.map(procedure => <ProcedureLine key={procedure.name + procedure.note} procedure={procedure} open={chart => ws.openChart(airport, chart, row.runway)} />)}</div>}
                    </TableCell>;
                  }) : <TableCell colSpan={matrix.types.length} className="py-3.5 whitespace-normal text-muted-foreground">No instrument approach chart is published for this runway.</TableCell>}
                  <TableCell className="py-3 text-right">{item && <Button variant="ghost" size="icon-sm" aria-pressed={pinned} aria-label={`${pinned ? 'Unpin' : 'Pin'} runway ${row.runway} approaches`} onClick={() => ws.togglePin(item)}><Pin /></Button>}</TableCell>
                </TableRow>;
              })}</TableBody>
            </Table>
            <div className={cn(caption, 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-5.5 py-3')}>
              <span>ILS course, frequency and identifier are read from the current Naviair charts. Course is magnetic. Source: NAVIAIR · AIP Denmark.</span>
              <Button variant="outline" size="xs" disabled={ils.loading} onClick={ils.refresh}><RefreshCw data-icon="inline-start" />Refresh ILS figures</Button>
            </div>
          </Card>}
      {matrix.other.length > 0 && <Panel title="Other approach charts" icon={Map}><ChartRows charts={matrix.other} loading={false} error="" retry={ws.retryCharts} open={chart => ws.openChart(airport, chart)} /></Panel>}
    </div>
    <div className="flex min-w-0 flex-col gap-5">
      <Panel title="Runway configuration" icon={Navigation} contentClassName="flex flex-col items-center gap-3">
        <div className="h-64 w-full rounded-xl bg-sunken p-3"><RunwayDiagram icao={airport.id} className="size-full" /></div>
        <p className={cn(caption, 'text-center')}>North-up schematic derived from published WGS-84 threshold positions.</p>
        <Button variant="outline" size="sm" onClick={openAdc}>Open official aerodrome chart<ArrowUpRight data-icon="inline-end" /></Button>
      </Panel>
    </div>
  </div>;
}
