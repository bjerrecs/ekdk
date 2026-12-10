import type { airports } from '@/lib/data';

export type Airport = typeof airports[number];
export type Section = 'overview' | 'airport' | 'approaches' | 'charts' | 'weather' | 'procedures' | 'tools' | 'pinned';
/** Everything about one airport lives behind these tabs on the airport page. */
export type AirportTab = 'summary' | 'charts' | 'approaches' | 'weather' | 'ground' | 'procedures';
export type Item = { id: string; label: string; section: Section; airportId?: string; runway?: string; procedure?: string; topic?: string; chartName?: string };
export type ViewerState = { zoom: number; rotation: number; left: number; top: number };
export type SavedWorkspace = { airportId: string | null; section: Section; runway: string; appliedRunways: Record<string, string>; procedure: string; topic: string; open: Item[]; pinned: Item[]; activeId: string | null; viewers: Record<string, ViewerState>; configurations: Record<string, { arrivals: string; departures: string }> };

export const airportTabs: { value: AirportTab; label: string }[] = [
  { value: 'summary', label: 'Summary' },
  { value: 'charts', label: 'Charts' },
  { value: 'approaches', label: 'Approaches' },
  { value: 'weather', label: 'Weather' },
  { value: 'ground', label: 'Ground' },
  { value: 'procedures', label: 'Procedures' },
];
export const airportTopics = ['Parking', 'Taxi procedures', 'Coordination'];
export const isChartItem = (item: Item) => item.id.includes('-chart-');
