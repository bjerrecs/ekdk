import { ChevronRight, ExternalLink, FileText, Info } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { sources } from '@/lib/data';
import type { ChartDescriptor } from '@/lib/chart-types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardIcon, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty';

/** The side gutters every page shares, and the full page column built on them. */
export const gutter = 'mx-auto w-full max-w-[1500px] px-4 md:px-6 xl:px-8';
export const page = cn(gutter, 'flex flex-col gap-5 pt-4 pb-6 md:pt-[26px] md:pb-7');
/** A fluid main column beside the 340px side column. */
export const columns = 'grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]';
/** Labels, sources and other meta lines: 12.5px in the label ink. */
export const caption = 'text-[0.78125rem] text-muted-foreground';

/** A card with the standard header: icon box, title and at most one item on the right. `flush` runs a table edge to edge. */
export function Panel({ title, icon: Icon, action, children, className, contentClassName, flush }: { title: string; icon?: LucideIcon; action?: React.ReactNode; children: React.ReactNode; className?: string; contentClassName?: string; flush?: boolean }) {
  return <Card className={cn(flush && 'gap-0 pb-0', className)}>
    <CardHeader>
      {Icon && <CardIcon><Icon /></CardIcon>}
      <CardTitle><h2>{title}</h2></CardTitle>
      {action && <CardAction>{action}</CardAction>}
    </CardHeader>
    <CardContent className={cn(flush && 'px-0', contentClassName)}>{children}</CardContent>
  </Card>;
}

/**
 * Sources that are missing or unreviewed are stated, never filled in. A note sits beside other content,
 * `empty` stands in for content that is not there, and `error` is for something that failed.
 */
export function Unavailable({ children, className, variant = 'note' }: { children: React.ReactNode; className?: string; variant?: 'note' | 'empty' | 'error' }) {
  if (variant === 'error') return <Alert variant="destructive" className={className}><Info /><AlertDescription>{children}</AlertDescription></Alert>;
  if (variant === 'empty') return <Empty role="note" className={className}><EmptyHeader><EmptyMedia variant="icon"><Info /></EmptyMedia><EmptyDescription>{children}</EmptyDescription></EmptyHeader></Empty>;
  return <p role="note" className={cn('flex items-start gap-2.5 rounded-xl bg-sunken px-3.5 py-3', className)}><Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span>{children}</span></p>;
}

export function SourceLink({ type, href, children = 'Open source portal', size }: { type: 'charts' | 'procedures' | 'briefings'; href?: string; children?: React.ReactNode; size?: 'sm' | 'default' }) {
  return <Button variant="outline" size={size} asChild><a href={href || sources[type]} target="_blank" rel="noreferrer">{children}<ExternalLink data-icon="inline-end" /></a></Button>;
}

const row = 'flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors duration-150 hover:bg-track aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-ink';

/** A full-width list row: icon, title, optional detail. With `href` it opens an outside source in a new tab. */
export function Row({ icon: Icon = FileText, title, detail, active, onClick, href, className }: { icon?: LucideIcon; title: React.ReactNode; detail?: React.ReactNode; active?: boolean; onClick?: () => void; href?: string; className?: string }) {
  const content = <>
    <Icon className="size-4 shrink-0 text-ink-4" />
    <span className="min-w-0 flex-1"><span className={cn('block truncate font-medium', !active && 'text-foreground')}>{title}</span>{detail && <span className="block truncate text-[0.78125rem] text-muted-foreground">{detail}</span>}</span>
    {href ? <ExternalLink className="size-4 shrink-0 text-ink-4" /> : <ChevronRight className="size-4 shrink-0 text-ink-4" />}
  </>;
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cn(row, className)}>{content}</a>;
  return <button type="button" aria-current={active ? 'page' : undefined} onClick={onClick} className={cn(row, className)}>{content}</button>;
}

export function ChartRows({ charts, open, loading, error, retry }: { charts: ChartDescriptor[]; open: (chart: ChartDescriptor) => void; loading: boolean; error: string; retry: () => void }) {
  if (loading && !charts.length) return <p role="status" className="text-muted-foreground">Loading current Naviair charts…</p>;
  if (error) return <div role="alert" className="flex flex-col items-start gap-3"><Unavailable variant="error">{error}</Unavailable><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={retry}>Retry catalogue</Button><SourceLink type="charts" size="sm" /></div></div>;
  if (!charts.length) return <Unavailable variant="empty">No applicable chart was found in the current Naviair catalogue.</Unavailable>;
  return <div className="-mx-2 -my-1.5 flex flex-col">{charts.map(chart => <Row key={chart.name} title={chart.title} detail={`NAVIAIR · effective ${chart.effective || 'date unavailable'}`} onClick={() => open(chart)} />)}</div>;
}

/** Label over value, for a figure inside a card. */
export function Stat({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return <div className={cn('flex min-w-0 flex-col gap-0.5', className)}>
    <span className="text-[0.78125rem] text-muted-foreground">{label}</span>
    <span className="truncate font-medium text-foreground tabular-nums">{value}</span>
  </div>;
}

const trailingUnit = /^(.+) (kt|m\/s|hPa|inHg|min)$/;
export function KpiUnit({ children }: { children: React.ReactNode }) {
  return <span className="ml-1 text-sm font-normal tracking-normal text-muted-foreground">{children}</span>;
}

/** A headline figure on the canvas: label, large tabular value with its unit, and an optional chip. No box. */
export function Kpi({ label, value, chip }: { label: string; value: React.ReactNode; chip?: React.ReactNode }) {
  const parts = typeof value === 'string' ? value.match(trailingUnit) : null;
  return <div className="min-w-0">
    <div className="text-[0.8125rem] text-muted-foreground">{label}</div>
    <div className="mt-[5px] flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span className="text-[1.75rem] leading-9 font-medium tracking-[-0.025em] whitespace-nowrap text-foreground tabular-nums">{parts ? <>{parts[1]}<KpiUnit>{parts[2]}</KpiUnit></> : value}</span>
      {chip}
    </div>
  </div>;
}
