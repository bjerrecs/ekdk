'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, Search } from 'lucide-react';
import { airports } from '@/lib/data';
import { searchWorkspace } from '@/lib/search';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { Airport } from './types';
import type { Workspace } from './use-workspace';

function UtcClock() {
  const [clock, setClock] = useState('--:--:--');
  useEffect(() => {
    const tick = () => setClock(new Date().toISOString().slice(11, 19));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return <div aria-label="Current UTC time" className="ml-auto flex shrink-0 items-baseline gap-2 pr-1"><span className="text-xs text-muted-foreground">UTC</span><strong className="font-mono text-sm font-medium tabular-nums" suppressHydrationWarning>{clock}</strong></div>;
}

export function TopBar({ ws }: { ws: Workspace }) {
  return <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-sidebar px-3">
    <SidebarTrigger />
    <span aria-hidden className="mr-1 h-5 w-px bg-border" />
    <Button variant="outline" aria-label="Search airports, charts and procedures" onClick={() => ws.setSearchOpen(true)} className="h-9 min-w-0 flex-1 justify-start gap-2 bg-card px-3 font-normal text-muted-foreground sm:max-w-md">
      <Search />
      <span className="truncate">Search airports, charts, procedures…</span>
      <KbdGroup className="ml-auto hidden sm:inline-flex"><Kbd>Ctrl</Kbd><Kbd>K</Kbd></KbdGroup>
    </Button>
    <UtcClock />
  </header>;
}

const examples = ['cph 22l ils', 'ekbi charts', 'aalborg weather'];

/** Jump anywhere: an airport, one of its tabs, an approach or a reference. */
export function SearchPalette({ ws }: { ws: Workspace }) {
  const [query, setQuery] = useState('');
  const results = searchWorkspace(query, ws.airport);
  useEffect(() => { if (!ws.searchOpen) setQuery(''); }, [ws.searchOpen]);
  const run = (action: () => void) => { ws.setSearchOpen(false); action(); };
  function select(result: (typeof results)[number]) {
    if (result.topic) ws.openReference(result.topic);
    else if (result.airport) {
      if (result.section === 'approaches') ws.openApproach(result.airport as Airport, result.runway, result.procedure);
      else ws.openAirport(result.airport as Airport, result.section === 'charts' || result.section === 'weather' ? result.section : 'summary');
    }
  }
  return <Dialog open={ws.searchOpen} onOpenChange={ws.setSearchOpen}>
    <DialogContent showCloseButton={false} className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
      <DialogHeader className="sr-only"><DialogTitle>Search the workspace</DialogTitle><DialogDescription>Airport names, aliases, runways and reference topics.</DialogDescription></DialogHeader>
      <Command shouldFilter={false}>
        <CommandInput value={query} onValueChange={setQuery} placeholder="Search airports, charts, procedures…" />
        <CommandList className="max-h-[60vh]">
          {query.trim() ? <>
            <CommandEmpty>No matching reference. Try an airport identifier, runway or procedure topic.</CommandEmpty>
            {results.length > 0 && <CommandGroup heading={results.length > 1 ? 'Choose a match' : 'Match'}>
              {results.map(result => <CommandItem key={result.label} value={result.label} onSelect={() => run(() => select(result))}>{result.topic ? <BookOpen /> : <ArrowUpRight />}<span>{result.label}</span></CommandItem>)}
            </CommandGroup>}
          </> : <>
            <CommandGroup heading="Airports">
              {airports.map(value => <CommandItem key={value.id} value={value.id} onSelect={() => run(() => ws.openAirport(value))}><span className="w-10 font-mono text-xs font-semibold">{value.id}</span><span>{value.name}</span></CommandItem>)}
            </CommandGroup>
            <CommandGroup heading="Try">
              {examples.map(example => <CommandItem key={example} value={`try ${example}`} onSelect={() => setQuery(example)}><Search /><span>{example}</span></CommandItem>)}
            </CommandGroup>
          </>}
        </CommandList>
      </Command>
    </DialogContent>
  </Dialog>;
}
