import { ChevronRight, ExternalLink, FileText, Info } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { sources } from '@/lib/data';
import type { ChartDescriptor } from '@/lib/chart-types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function Panel({ title, icon: Icon, action, children, className, contentClassName }: { title: string; icon?: LucideIcon; action?: React.ReactNode; children: React.ReactNode; className?: string; contentClassName?: string }) {
  return <Card className={className}>
    <CardHeader className="border-b">
      <CardTitle className="flex items-center gap-2">{Icon && <Icon className="size-4 text-muted-foreground" />}<h2>{title}</h2></CardTitle>
      {action && <CardAction>{action}</CardAction>}
    </CardHeader>
    <CardContent className={contentClassName}>{children}</CardContent>
  </Card>;
}

/** Sources that are missing or unreviewed are stated, never filled in. */
export function Unavailable({ children, className }: { children: React.ReactNode; className?: string }) {
  return <Alert className={className}><Info /><AlertDescription>{children}</AlertDescription></Alert>;
}

export function SourceLink({ type, href, children = 'Open source portal', size }: { type: 'charts' | 'procedures' | 'briefings'; href?: string; children?: React.ReactNode; size?: 'sm' | 'default' }) {
  return <Button variant="outline" size={size} asChild><a href={href || sources[type]} target="_blank" rel="noreferrer">{children}<ExternalLink data-icon="inline-end" /></a></Button>;
}

const row = 'flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-accent-foreground';

/** A full-width list row: icon, title, optional detail. With `href` it opens an outside source in a new tab. */
export function Row({ icon: Icon = FileText, title, detail, active, onClick, href, className }: { icon?: LucideIcon; title: React.ReactNode; detail?: React.ReactNode; active?: boolean; onClick?: () => void; href?: string; className?: string }) {
  const content = <>
    <Icon className="size-4 shrink-0 text-muted-foreground" />
    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{title}</span>{detail && <span className="block truncate text-xs font-normal text-muted-foreground">{detail}</span>}</span>
    {href ? <ExternalLink className="size-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
  </>;
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cn(row, className)}>{content}</a>;
  return <button type="button" aria-current={active ? 'page' : undefined} onClick={onClick} className={cn(row, className)}>{content}</button>;
}

export function ChartRows({ charts, open, loading, error, retry }: { charts: ChartDescriptor[]; open: (chart: ChartDescriptor) => void; loading: boolean; error: string; retry: () => void }) {
  if (loading && !charts.length) return <p role="status" className="py-2 text-sm text-muted-foreground">Loading current Naviair charts…</p>;
  if (error) return <div role="alert" className="flex flex-col items-start gap-3"><Unavailable>{error}</Unavailable><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={retry}>Retry catalogue</Button><SourceLink type="charts" size="sm" /></div></div>;
  if (!charts.length) return <Unavailable>No applicable chart was found in the current Naviair catalogue.</Unavailable>;
  return <div className="-mx-2 flex flex-col">{charts.map(chart => <Row key={chart.name} title={chart.title} detail={`NAVIAIR · effective ${chart.effective || 'date unavailable'}`} onClick={() => open(chart)} />)}</div>;
}

/** Label over value, used for live figures (wind, QNH, runway in use). */
export function Stat({ label, value, detail, tone, className }: { label: string; value: React.ReactNode; detail?: React.ReactNode; tone?: 'warning'; className?: string }) {
  return <div className={cn('flex min-w-0 flex-col gap-0.5', className)}>
    <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</span>
    <span className="truncate text-sm font-semibold tabular-nums">{value}</span>
    {detail && <span className={cn('truncate text-xs text-muted-foreground', tone === 'warning' && 'text-warning')}>{detail}</span>}
  </div>;
}

export function PageHeading({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{description && <p className="text-sm text-muted-foreground">{description}</p>}</div>
    {children}
  </div>;
}
