'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { Workspace } from './use-workspace';

function UtcClock() {
  const [clock, setClock] = useState('--:--:--');
  useEffect(() => {
    const tick = () => setClock(new Date().toISOString().slice(11, 19));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return <div aria-label="Current UTC time" className="flex shrink-0 items-baseline gap-1.5 pl-1"><span className="text-[0.78125rem] text-muted-foreground">UTC</span><strong className="font-medium tabular-nums" suppressHydrationWarning>{clock}</strong></div>;
}

/**
 * The top of every page: its name, one line of fact about it, then page actions, search and the UTC clock.
 * There is no top bar. On a phone the utilities sit above the title and the sidebar trigger opens the drawer.
 */
export function PageHeader({ ws, title, subtitle, code, children }: { ws: Workspace; title: string; subtitle?: React.ReactNode; code?: string; children?: React.ReactNode }) {
  return <header className="flex flex-col-reverse gap-x-4 gap-y-3 md:flex-row md:flex-wrap md:items-start">
    <div className="min-w-0 flex-1 md:basis-72">
      <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[1.75rem] leading-[2.125rem] font-medium tracking-[-0.022em]">{code && <Badge variant="outline" className="h-7 px-2 text-sm tracking-normal">{code}</Badge>}<span className="min-w-0">{title}</span></h1>
      {subtitle && <div className="mt-1 text-muted-foreground">{subtitle}</div>}
    </div>
    <div className="flex shrink-0 items-center gap-2.5">
      <SidebarTrigger className="hover:bg-hover md:hidden" />
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2.5">
        {children}
        <Button variant="outline" aria-label="Search airports, charts and procedures" onClick={() => ws.setSearchOpen(true)} className="w-10 justify-center gap-2.5 px-0 font-normal text-muted-foreground md:w-56 md:justify-start md:px-3.5 xl:w-[292px]">
          <Search />
          <span className="truncate max-md:hidden">Search airports, charts, procedures…</span>
          <KbdGroup className="ml-auto max-md:hidden"><Kbd>Ctrl</Kbd><Kbd>K</Kbd></KbdGroup>
        </Button>
        <UtcClock />
      </div>
    </div>
  </header>;
}
