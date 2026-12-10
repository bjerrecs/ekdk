'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { BookOpen, Compass, Copy, FileText, Info, Keyboard, Library, Pin, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { topics } from '@/lib/data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardIcon, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { PageHeader } from './page-header';
import { caption, gutter, page, Panel, Row, SourceLink, Unavailable } from './parts';
import { isChartItem, type Item } from './types';
import type { Workspace } from './use-workspace';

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
    <PageHeader ws={ws} title="Controller quick references" subtitle="Essential reference material for Danish VATSIM controllers." />
    <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_18rem]">
      <Card className="gap-0 py-0">
        <div className="border-b p-3"><InputGroup className="h-8 rounded-full"><InputGroupInput placeholder="Filter references…" aria-label="Filter references" value={filter} onChange={event => setFilter(event.target.value)} /><InputGroupAddon><Search /></InputGroupAddon></InputGroup></div>
        <CardContent className="flex flex-col px-2 py-2">
          {visible.map(value => <Row key={value} title={value} active={value === topic} onClick={() => ws.openReference(value)} />)}
          {!visible.length && <p className={cn(caption, 'px-2 py-3')}>No references match this filter.</p>}
        </CardContent>
      </Card>
      <Card className="gap-0">
        <CardHeader>
          <CardIcon><BookOpen /></CardIcon>
          <CardTitle><h2>{topic}</h2></CardTitle>
          <CardAction><Badge variant="warning"><Info data-icon="inline-start" />Awaiting reviewed content</Badge></CardAction>
        </CardHeader>
        <div className="flex flex-wrap gap-2 border-b px-4.5 py-3">
          <Button variant="outline" size="sm" aria-pressed={pinned} onClick={() => ws.togglePin(ws.referenceItem)}><Pin data-icon="inline-start" />{pinned ? 'Pinned' : 'Pin'}</Button>
          <Button variant="outline" size="sm" onClick={copyLink}><Copy data-icon="inline-start" />Copy link</Button>
          <SourceLink type="procedures" size="sm">Full source</SourceLink>
        </div>
        <CardContent className="flex flex-col gap-4 pt-4.5">
          {['Scope', 'Quick reference', 'Coordination'].map(title => <section key={title}><h3 className="font-medium">{title}</h3><p className="text-muted-foreground">Reviewed guidance has not been connected for this reference.</p></section>)}
          <Unavailable>This reference is not approved operational guidance. Consult the current source documentation.</Unavailable>
        </CardContent>
      </Card>
      <Panel title="Related references" icon={Library} className="lg:col-span-2 xl:col-span-1"><div className="-mx-2 -my-1.5 flex flex-col">{related.filter(value => value !== topic).map(value => <Row key={value} icon={BookOpen} title={value} detail="Open controller reference" onClick={() => ws.openReference(value)} />)}</div></Panel>
    </div>
  </div>;
}

export function PinnedPage({ ws }: { ws: Workspace }) {
  const { pinned } = ws.workspace;
  return <div className={page}>
    <PageHeader ws={ws} title="Pinned" subtitle="Direct access to the items you need throughout this session."><Button variant="outline" onClick={() => ws.setSearchOpen(true)}><Plus data-icon="inline-start" />Add reference</Button></PageHeader>
    {pinned.length ? <Card className="py-2"><CardContent className="flex flex-col px-2">
      {pinned.map(item => <div key={item.id} className="flex items-center gap-1">
        <Row icon={Pin} title={item.label} detail={`${item.airportId || 'Copenhagen FIR'} · ${kind(item)}`} onClick={() => ws.openItem(item)} className="flex-1" />
        <Button variant="ghost" size="icon-sm" aria-label={`Unpin ${item.label}`} className="mr-1.5 text-muted-foreground" onClick={() => ws.togglePin(item)}><Trash2 /></Button>
      </div>)}
    </CardContent></Card> : <Empty>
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
    <PageHeader ws={ws} title="Workspace guide" subtitle="How the workspace is organised, keyboard shortcuts and session storage." />
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Panel title="Finding your way" icon={Compass} contentClassName="flex flex-col gap-2">
        <p><strong className="font-medium">Airports live in the sidebar.</strong> Pick one and everything about it sits under its tabs: summary, charts, approaches, weather, ground and procedures.</p>
        <p><strong className="font-medium">Switching airport keeps your tab.</strong> Reading Billund&apos;s charts and click Aalborg? You land on Aalborg&apos;s charts.</p>
        <p><strong className="font-medium">Quick access</strong> at the bottom holds your pins and every chart you have open, each with its own zoom and position.</p>
      </Panel>
      <Panel title="Keyboard shortcuts" icon={Keyboard}>
        <dl className="divide-y">{shortcuts.map(([label, keys]) => <div key={label} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0"><dt>{label}</dt><dd>{keys}</dd></div>)}</dl>
      </Panel>
      <Panel title="Session storage" icon={ShieldCheck} contentClassName="flex flex-col items-start gap-3">
        <p>Pins, open charts, airport configuration and viewer settings are saved in this browser tab for your signed-in session.</p>
        <Button variant="outline" size="sm" onClick={ws.reset}>Reset workspace session</Button>
      </Panel>
    </div>
  </div>;
}

/** Pins and open charts in one strip, so its meaning never changes with the page you are on. */
export function QuickAccess({ ws }: { ws: Workspace }) {
  const items = [...ws.workspace.pinned, ...ws.workspace.open.filter(item => !ws.isPinned(item))];
  return <footer aria-label="Quick access" className="shrink-0 border-t"><div className={cn(gutter, 'flex h-14 items-center gap-3')}>
    <div className="flex shrink-0 items-center gap-2 text-[0.8125rem] text-muted-foreground"><Pin className="size-4" /><span className="hidden sm:inline">Quick access</span></div>
    <div className="no-scrollbar -ml-1 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-1 py-2">
      {items.map(item => {
        const active = item.id === ws.currentItemId;
        const pinned = ws.isPinned(item);
        const Icon = pinned ? Pin : FileText;
        return <div key={item.id} className={cn('flex h-8 max-w-56 shrink-0 items-center rounded-full border bg-card text-[0.8125rem] font-[450] text-ink-2', active && 'border-transparent bg-brand-soft font-medium text-brand-ink')}>
          <button type="button" aria-current={active ? 'page' : undefined} title={item.label} onClick={() => ws.openItem(item)} className="flex h-full min-w-0 items-center gap-2 rounded-l-full pr-1 pl-3"><Icon className="size-3.5 shrink-0" /><span className="truncate">{item.label}</span></button>
          <button type="button" aria-label={pinned ? `Unpin ${item.label}` : `Close ${item.label}`} onClick={() => ws.removeFromQuickAccess(item)} className="flex h-full w-8 shrink-0 items-center justify-center rounded-r-full pr-1 hover:text-foreground"><X className="size-3.5" /></button>
        </div>;
      })}
      <Button variant="outline" size="sm" className="shrink-0 border-dashed border-line-strong bg-transparent text-ink-2 hover:bg-hover" onClick={() => ws.setSearchOpen(true)}><Plus data-icon="inline-start" />Add</Button>
    </div>
  </div></footer>;
}
