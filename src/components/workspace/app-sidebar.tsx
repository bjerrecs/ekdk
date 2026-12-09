'use client';

import { BookOpen, ChevronsUpDown, CircleHelp, Home, LogOut, Pin } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { airports } from '@/lib/data';
import Brand from '@/components/brand';
import { useTheme, type ThemePreference } from '@/components/theme-provider';
import useRunwayInUse from '@/components/use-runway-in-use';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar } from '@/components/ui/sidebar';
import type { Airport } from './types';
import type { Workspace } from './use-workspace';

function NavItem({ icon: Icon, label, active, badge, onSelect }: { icon: LucideIcon; label: string; active: boolean; badge?: number; onSelect: () => void }) {
  return <SidebarMenuItem>
    <SidebarMenuButton isActive={active} tooltip={label} aria-current={active ? 'page' : undefined} onClick={onSelect}><Icon /><span>{label}</span></SidebarMenuButton>
    {badge ? <SidebarMenuBadge>{badge}</SidebarMenuBadge> : null}
  </SidebarMenuItem>;
}

/** One airport: always one click away, with the runway in use when VATSIM knows it. */
function AirportItem({ value, active, onSelect }: { value: Airport; active: boolean; onSelect: () => void }) {
  const { data } = useRunwayInUse(value.id);
  return <SidebarMenuItem>
    <SidebarMenuButton isActive={active} aria-current={active ? 'page' : undefined} tooltip={`${value.id} · ${value.name}${data?.arrival ? ` · runway ${data.arrival}` : ''}`} onClick={onSelect} className="group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0!">
      <span className="w-10 shrink-0 font-mono text-xs font-semibold tracking-tight group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:text-[11px]">{value.id}</span>
      <span className="group-data-[collapsible=icon]:hidden">{value.name}</span>
    </SidebarMenuButton>
    {data?.arrival && <SidebarMenuBadge className="font-mono text-[11px] text-muted-foreground">{data.arrival}</SidebarMenuBadge>}
  </SidebarMenuItem>;
}

export function AppSidebar({ ws, logout }: { ws: Workspace; logout: () => Promise<void> }) {
  const { preference, setPreference } = useTheme();
  const { isMobile, setOpenMobile } = useSidebar();
  const { section } = ws.workspace;
  const go = (action: () => void) => () => { action(); if (isMobile) setOpenMobile(false); };
  const initials = ws.member.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase() || 'C';
  return <Sidebar collapsible="icon">
    <SidebarHeader className="h-14 justify-center border-b px-4 group-data-[collapsible=icon]:px-2">
      <button type="button" aria-label="Copenhagen FIR overview" onClick={go(() => ws.navigate('overview'))} className="flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
        <Brand className="h-10 group-data-[collapsible=icon]:hidden!" />
        <span className="hidden size-8 items-center justify-center rounded-md bg-primary text-[9px] font-bold tracking-tight text-primary-foreground group-data-[collapsible=icon]:flex">EKDK</span>
      </button>
    </SidebarHeader>
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupLabel>Copenhagen FIR</SidebarGroupLabel>
        <SidebarGroupContent><SidebarMenu>
          <NavItem icon={Home} label="Overview" active={section === 'overview'} onSelect={go(() => ws.navigate('overview'))} />
          <NavItem icon={BookOpen} label="References" active={section === 'procedures'} onSelect={go(() => ws.navigate('procedures'))} />
          <NavItem icon={Pin} label="Pinned" active={section === 'pinned'} badge={ws.workspace.pinned.length} onSelect={go(() => ws.navigate('pinned'))} />
        </SidebarMenu></SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup>
        <SidebarGroupLabel>Airports</SidebarGroupLabel>
        <SidebarGroupContent><SidebarMenu>
          {airports.map(value => <AirportItem key={value.id} value={value} active={ws.inAirport && ws.airport?.id === value.id} onSelect={go(() => ws.switchAirport(value))} />)}
        </SidebarMenu></SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
    <SidebarFooter>
      <SidebarMenu>
        <NavItem icon={CircleHelp} label="Guide" active={section === 'tools'} onSelect={go(() => ws.navigate('tools'))} />
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton size="lg" aria-label="Account settings" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">{initials}</span>
                <span className="grid flex-1 text-left leading-tight"><span className="truncate font-medium">{ws.member.name}</span><span className="truncate text-xs text-muted-foreground" title="VATSIM CID">CID {ws.member.cid}</span></span>
                <ChevronsUpDown className="ml-auto" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent side={isMobile ? 'top' : 'right'} align="end" className="w-52">
              <DropdownMenuLabel>Appearance</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={preference} onValueChange={value => setPreference(value as ThemePreference)}>
                <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => { sessionStorage.removeItem(ws.storageKey); void logout(); }}><LogOut />Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
    <SidebarRail />
  </Sidebar>;
}
