'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { airports } from '@/lib/data';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/sonner';
import { AirportPage } from './workspace/airport-page';
import { AppSidebar } from './workspace/app-sidebar';
import { ChartViewer } from './workspace/chart-viewer';
import { FirOverview } from './workspace/fir-overview';
import { page } from './workspace/parts';
import { GuidePage, PinnedPage, QuickAccess, ReferencesPage } from './workspace/reference-pages';
import { SearchPalette } from './workspace/search-palette';
import useWorkspace from './workspace/use-workspace';

/**
 * The workspace shell. Navigation is airport-first: the sidebar lists the FIR pages and every airport,
 * the airport page holds its own tabs, search jumps anywhere, and quick access keeps pins and open charts.
 * There is no top bar: every page opens with its own header, which carries search and the UTC clock.
 */
export default function Workspace({ member, logout }: { member: { name: string; cid: string }; logout: () => Promise<void> }) {
  const ws = useWorkspace(member);
  const content = useRef<HTMLDivElement>(null);
  const { section, airportId, topic, open, activeId } = ws.workspace;
  useEffect(() => { if (!ws.currentChart) content.current?.scrollTo(0, 0); }, [section, airportId, topic, ws.tab, ws.currentChart]);

  return <SidebarProvider className="h-dvh">
    <a href="#workspace-main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground">Skip to workspace</a>
    <AppSidebar ws={ws} logout={logout} />
    <SidebarInset className="h-dvh min-w-0 overflow-hidden">
      <div id="workspace-main" ref={content} tabIndex={-1} className={cn('min-h-0 flex-1 outline-none', ws.currentChart ? 'flex flex-col overflow-hidden' : 'overflow-auto')}>
        {!ws.ready ? <p role="status" className={cn(page, 'text-muted-foreground')}>Restoring workspace…</p> : <>
          {section === 'overview' && <FirOverview ws={ws} />}
          {ws.inAirport && !ws.currentChart && <AirportPage ws={ws} />}
          {open.map(item => { const airport = airports.find(value => value.id === item.airportId); return airport ? <ChartViewer key={item.id} ws={ws} item={item} airport={airport} active={activeId === item.id} /> : null; })}
          {section === 'procedures' && <ReferencesPage ws={ws} />}
          {section === 'pinned' && <PinnedPage ws={ws} />}
          {section === 'tools' && <GuidePage ws={ws} />}
        </>}
      </div>
      <QuickAccess ws={ws} />
    </SidebarInset>
    <SearchPalette ws={ws} />
    <Toaster position="bottom-right" offset={{ bottom: 72, right: 16 }} />
  </SidebarProvider>;
}
