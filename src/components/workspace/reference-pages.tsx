'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { BookOpen, Compass, Copy, FileText, Info, Keyboard, Pin, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { topics } from '@/lib/data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { PageHeading, Panel, Row, SourceLink, Unavailable } from './parts';
import { isChartItem, type Item } from './types';
import type { Workspace } from './use-workspace';

const page = 'mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 md:p-6';
const related = ['Airspace classes', 'Local procedures', 'Phraseology'];
const kind = (item: Item) => isChartItem(item) ? 'Chart' : item.section === 'approaches' ? 'Approach' : item.section === 'procedures' ? 'Reference' : 'Airport';

export function ReferencesPage({ ws }: { ws: Workspace }) {
  const [filter, setFilter] = useState('');
  const { topic } = ws.workspace;
  const visible = topics.filter(value => value.toLowerCase().includes(filter.toLowerCase()));
  const pinned = ws.isPinned(ws.referenceItem);
  async function copyLink() {
    try { await navigator.clipboard.writeText(`${window.location.origin}/?reference=${encodeURIComponent(topic)}`); toast('Reference link copied.'); }
    catch { toast('Clipboard unavailable. Copy the reference name instead.'); }
  }
  return <div className={page}>
    <PageHeading title="Controller quick references" description="Essential reference material for Danish VATSIM controllers." />
    <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_18rem]">
      <Card className="gap-2 py-2">
        <CardContent className="px-2"><InputGroup><InputGroupInput placeholder="Filter references…" aria-label="Filter references" value={filter} onChange={event => setFilter(event.target.value)} /><InputGroupAddon><Search /></InputGroupAddon></InputGroup></CardContent>
        <CardContent className="flex flex-col px-2">
          {visible.map(value => <Row key={value} title={value} active={value === topic} onClick={() => ws.openReference(value)} />)}
          {!visible.length && <p className="px-2 py-3 text-xs text-muted-foreground">No references match this filter.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col items-start gap-2"><CardTitle className="text-xl"><h2>{topic}</h2></CardTitle><Badge variant="outline"><Info data-icon="inline-start" />Awaiting reviewed content</Badge></div>
            <div className="flex flex-wrap gap-2">
              <Button variant={pinned ? 'secondary' : 'outline'} size="sm" aria-pressed={pinned} onClick={() => ws.togglePin(ws.referenceItem)}><Pin data-icon="inline-start" />{pinned ? 'Pinned' : 'Pin'}</Button>
              <Button variant="outline" size="sm" onClick={copyLink}><Copy data-icon="inline-start" />Copy link</Button>
              <SourceLink type="procedures" size="sm">Full source</SourceLink>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {['Scope', 'Quick reference', 'Coordination'].map(title => <section key={title}><h3 className="font-medium">{title}</h3><p className="text-muted-foreground">Reviewed guidance has not been connected for this reference.</p></section>)}
          <Unavailable>This reference is not approved operational guidance. Consult the current source documentation.</Unavailable>
        </CardContent>
      </Card>
      <Panel title="Related references" className="lg:col-span-2 xl:col-span-1"><div className="-mx-2 flex flex-col">{related.filter(value => value !== topic).map(value => <Row key={value} icon={BookOpen} title={value} detail="Open controller reference" onClick={() => ws.openReference(value)} />)}</div></Panel>
    </div>
  </div>;
}

export function PinnedPage({ ws }: { ws: Workspace }) {
  const { pinned } = ws.workspace;
  return <div className={page}>
    <PageHeading title="Pinned" description="Direct access to the items you need throughout this session."><Button variant="outline" onClick={() => ws.setSearchOpen(true)}><Plus data-icon="inline-start" />Add reference</Button></PageHeading>
    {pinned.length ? <Card className="py-2"><CardContent className="flex flex-col px-2">
      {pinned.map(item => <div key={item.id} className="flex items-center gap-1">
        <Row icon={Pin} title={item.label} detail={`${item.airportId || 'Copenhagen FIR'} · ${kind(item)}`} onClick={() => ws.openItem(item)} className="flex-1" />
        <Button variant="ghost" size="icon-sm" aria-label={`Unpin ${item.label}`} onClick={() => ws.togglePin(item)}><Trash2 /></Button>
      </div>)}
    </CardContent></Card> : <Empty className="border">
      <EmptyHeader><EmptyMedia variant="icon"><Pin /></EmptyMedia><EmptyTitle>No pinned references yet</EmptyTitle><EmptyDescription>Open any chart, approach or reference and select Pin to keep it close.</EmptyDescription></EmptyHeader>
      <EmptyContent><Button onClick={() => ws.navigate('procedures')}>Browse references</Button></EmptyContent>
    </Empty>}
  </div>;
}

export function GuidePage({ ws }: { ws: Workspace }) {
  const shortcuts: [string, React.ReactNode][] = [
    ['Search and jump anywhere', <KbdGroup key="search"><Kbd>Ctrl / Cmd</Kbd><Kbd>K</Kbd></KbdGroup>],
    ['Choose a search result', <KbdGroup key="choose"><Kbd>↑</Kbd><Kbd>↓</Kbd><Kbd>Enter</Kbd></KbdGroup>],
    ['Collapse or expand the sidebar', <KbdGroup key="sidebar"><Kbd>Ctrl / Cmd</Kbd><Kbd>B</Kbd></KbdGroup>],
    ['Dismiss menus', <Kbd key="dismiss">Esc</Kbd>],
  ];
  return <div className={page}>
    <PageHeading title="Workspace guide" description="How the workspace is organised, keyboard shortcuts and session storage." />
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title="Finding your way" icon={Compass} contentClassName="flex flex-col gap-2 text-muted-foreground">
        <p><strong className="font-medium text-foreground">Airports live in the sidebar.</strong> Pick one and everything about it sits under its tabs: summary, charts, approaches, weather, ground and procedures.</p>
        <p><strong className="font-medium text-foreground">Switching airport keeps your tab.</strong> Reading Billund&apos;s charts and click Aalborg? You land on Aalborg&apos;s charts.</p>
        <p><strong className="font-medium text-foreground">Quick access</strong> at the bottom holds your pins and every chart you have open, each with its own zoom and position.</p>
      </Panel>
      <Panel title="Keyboard shortcuts" icon={Keyboard}>
        <dl className="divide-y text-sm">{shortcuts.map(([label, keys]) => <div key={label} className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0"><dt>{label}</dt><dd>{keys}</dd></div>)}</dl>
      </Panel>
      <Panel title="Session storage" icon={ShieldCheck} contentClassName="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">Pins, open charts, airport configuration and viewer settings are saved in this browser tab for your signed-in session.</p>
        <Button variant="outline" onClick={ws.reset}>Reset workspace session</Button>
      </Panel>
    </div>
  </div>;
}

/** Pins and open charts in one strip, so its meaning never changes with the page you are on. */
export function QuickAccess({ ws }: { ws: Workspace }) {
  const items = [...ws.workspace.pinned, ...ws.workspace.open.filter(item => !ws.isPinned(item))];
  return <footer aria-label="Quick access" className="flex h-14 shrink-0 items-center gap-3 border-t bg-sidebar px-3">
    <div className="flex shrink-0 items-center gap-2 text-sm font-medium"><Pin className="size-4 text-muted-foreground" /><span className="hidden sm:inline">Quick access</span></div>
    <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1">
      {items.map(item => {
        const active = item.id === ws.currentItemId;
        const pinned = ws.isPinned(item);
        const Icon = pinned ? Pin : FileText;
        return <div key={item.id} className={cn('flex h-9 max-w-56 shrink-0 items-center rounded-md border bg-card text-sm', active && 'border-ring bg-accent font-medium text-accent-foreground')}>
          <button type="button" aria-current={active ? 'page' : undefined} title={item.label} onClick={() => ws.openItem(item)} className="flex h-full min-w-0 items-center gap-2 rounded-l-md pr-1 pl-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"><Icon className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{item.label}</span></button>
          <button type="button" aria-label={pinned ? `Unpin ${item.label}` : `Close ${item.label}`} onClick={() => ws.removeFromQuickAccess(item)} className="flex h-full w-7 shrink-0 items-center justify-center rounded-r-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><X className="size-3.5" /></button>
        </div>;
      })}
      <Button variant="outline" size="sm" className="h-9 shrink-0 border-dashed bg-transparent text-muted-foreground" onClick={() => ws.setSearchOpen(true)}><Plus data-icon="inline-start" />Add</Button>
    </div>
  </footer>;
}
