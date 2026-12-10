'use client';

import { BookOpen, ChevronsUpDown, CircleHelp, Home, LogOut, Pin } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { airports } from '@/lib/data';
import Brand from '@/components/brand';
import { useTheme, type ThemePreference } from '@/components/theme-provider';
import useRunwayInUse from '@/components/use-runway-in-use';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail, SidebarSeparator, SidebarTrigger, useSidebar } from '@/components/ui/sidebar';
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
    <SidebarMenuButton isActive={active} aria-current={active ? 'page' : undefined} tooltip={`${value.id} · ${value.name}${data?.arrival ? ` · runway ${data.arrival}` : ''}`} onClick={onSelect} className={cn('group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0!', data?.arrival && 'pr-11')}>
      <span className="w-[2.375rem] shrink-0 text-[0.78125rem] font-medium tabular-nums group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:text-[0.71875rem]">{value.id}</span>
      <span className="group-data-[collapsible=icon]:hidden">{value.name}</span>
    </SidebarMenuButton>
    {data?.arrival && <SidebarMenuBadge>{data.arrival}</SidebarMenuBadge>}
  </SidebarMenuItem>;
}

export function AppSidebar({ ws, logout }: { ws: Workspace; logout: () => Promise<void> }) {
  const { preference, setPreference } = useTheme();
  const { isMobile, setOpenMobile } = useSidebar();
  const { section } = ws.workspace;
  const go = (action: () => void) => () => { action(); if (isMobile) setOpenMobile(false); };
  const initials = ws.member.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase() || 'C';
  return <Sidebar collapsible="icon">
    <SidebarHeader className="flex-row items-center group-data-[collapsible=icon]:flex-col">
      <button type="button" aria-label="Copenhagen FIR overview" onClick={go(() => ws.navigate('overview'))} className="flex min-w-0 items-center rounded-lg">
        <Brand className="h-10 group-data-[collapsible=icon]:hidden!" />
        <span className="hidden size-9 items-center justify-center rounded-lg bg-primary text-[0.71875rem] font-semibold tracking-tight text-primary-foreground group-data-[collapsible=icon]:flex">EKDK</span>
      </button>
      <SidebarTrigger className="ml-auto hover:bg-hover group-data-[collapsible=icon]:ml-0 max-md:hidden" />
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
      <SidebarMenu><NavItem icon={CircleHelp} label="Guide" active={section === 'tools'} onSelect={go(() => ws.navigate('tools'))} /></SidebarMenu>
      <SidebarSeparator className="mx-0" />
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton size="lg" aria-label="Account settings" className="group-data-[collapsible=icon]:justify-center">
                <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-chip text-xs font-semibold text-foreground">{initials}</span>
                <span className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden"><span className="truncate font-medium text-foreground">{ws.member.name}</span><span className="truncate text-xs text-muted-foreground group-hover/menu-button:text-ink-2 group-data-open/menu-button:text-ink-2" title="VATSIM CID">CID {ws.member.cid}</span></span>
                <ChevronsUpDown className="ml-auto size-4! group-data-[collapsible=icon]:hidden" />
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
