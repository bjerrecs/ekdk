'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { airports, topics } from '@/lib/data';
import type { ChartDescriptor } from '@/lib/chart-types';
import useCharts from '@/components/use-charts';
import useRunwayInUse, { cachedRunwayInUse } from '@/components/use-runway-in-use';
import { runwayLayout } from '@/components/runway-diagram';
import { airportTopics, isChartItem, type Airport, type AirportTab, type Item, type SavedWorkspace, type Section, type ViewerState } from './types';

export const defaultViewer: ViewerState = { zoom: 100, rotation: 0, left: 0, top: 0 };
const sections: Section[] = ['overview', 'airport', 'approaches', 'charts', 'weather', 'procedures', 'tools', 'pinned'];
const defaultPins: Item[] = topics.slice(0, 5).map(topic => ({ id: `reference-${topic}`, label: topic, section: 'procedures', topic }));
const defaultRunway = (value: Airport) => value.id === 'EKCH' ? '22L' : value.runways[0];
const runwayFor = (value: Airport) => cachedRunwayInUse(value.id)?.arrival || defaultRunway(value);
const initialWorkspace: SavedWorkspace = { airportId: null, section: 'overview', runway: '22L', appliedRunways: {}, procedure: 'ILS', topic: 'Danish AFIS procedures', open: [], pinned: defaultPins, activeId: null, viewers: {}, configurations: {} };
const setUrl = (topic?: string) => window.history.replaceState(null, '', topic ? `/?reference=${encodeURIComponent(topic)}` : '/');

/**
 * Workspace state and navigation.
 *
 * The airport is a place, not a filter: the sidebar lists every airport, and the airport page carries
 * its own tabs. Only charts are "open documents" (they keep zoom and scroll); everything else is plain
 * navigation state that can be pinned for quick access.
 */
export default function useWorkspace(member: { name: string; cid: string }) {
  const [workspace, setWorkspace] = useState<SavedWorkspace>(initialWorkspace);
  const [ready, setReady] = useState(false);
  const [airportTab, setAirportTab] = useState<AirportTab>('summary');
  const [searchOpen, setSearchOpen] = useState(false);
  const storageKey = `ekdk-session-${member.cid}`;
  const airport = airports.find(value => value.id === workspace.airportId);
  const { charts, loading: chartsLoading, error: chartsError, retry: retryCharts } = useCharts(airport?.id);
  const aerodromeChart = charts.find(chart => /_ADC_en\.pdf$/i.test(chart.name));
  const { data: runwayInUse } = useRunwayInUse(airport?.id);
  const layout = airport ? runwayLayout(airport.id) : undefined;
  const currentChart = workspace.open.find(item => item.id === workspace.activeId && isChartItem(item));
  const inAirport = !!airport && ['airport', 'approaches', 'charts', 'weather'].includes(workspace.section);
  const tab: AirportTab = workspace.section === 'airport' ? airportTab : workspace.section === 'approaches' || workspace.section === 'charts' || workspace.section === 'weather' ? workspace.section : 'summary';
  const approachItem: Item | undefined = airport ? { id: `${airport.id}-${workspace.procedure}-${workspace.runway}`, airportId: airport.id, label: `${airport.id} · ${workspace.procedure} ${workspace.runway}`, section: 'approaches', runway: workspace.runway, procedure: workspace.procedure } : undefined;
  const referenceItem: Item = { id: `reference-${workspace.topic}`, label: workspace.topic, section: 'procedures', topic: workspace.topic };
  // The item the current view corresponds to, so pins and quick access can show where you are.
  const currentItemId = currentChart?.id ?? (workspace.section === 'approaches' ? approachItem?.id : workspace.section === 'procedures' ? referenceItem.id : null) ?? null;
  const configuration = airport ? workspace.configurations[airport.id] || { arrivals: runwayInUse?.arrival || airport.runways[0], departures: runwayInUse?.departure || airport.runways[0] } : null;
  const runwaySource = runwayInUse ? `${runwayInUse.source.label} · ${runwayInUse.source.detail}${runwayInUse.atisUnavailable ? ' · ATIS feed unavailable' : ''}` : 'Checking VATSIM ATIS…';

  useEffect(() => {
    let restored = initialWorkspace;
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.open) && Array.isArray(parsed.pinned) && sections.includes(parsed.section)) {
          // Earlier sessions kept every visited page as an open tab; only charts are documents now.
          const open = (parsed.open as Item[]).filter(isChartItem);
          restored = { ...initialWorkspace, ...parsed, open, activeId: open.some(item => item.id === parsed.activeId) ? parsed.activeId : null };
        }
      }
    } catch { }
    const reference = new URLSearchParams(window.location.search).get('reference');
    if (reference && (topics.includes(reference) || airports.some(value => airportTopics.some(topic => reference === `${value.id} ${topic}`)))) restored = { ...restored, section: 'procedures', topic: reference, activeId: null };
    if (!airports.some(value => value.id === restored.airportId) && ['airport', 'approaches', 'charts', 'weather'].includes(restored.section)) restored = { ...restored, section: 'overview', activeId: null };
    setWorkspace(restored);
    setReady(true);
    const keyboard = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearchOpen(open => !open); }
    };
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, [storageKey]);
  useEffect(() => { if (ready) { try { sessionStorage.setItem(storageKey, JSON.stringify(workspace)); } catch { } } }, [workspace, ready, storageKey]);
  // Follow the runway in use when it is first known or changes, but never swap an open approach under the user.
  useEffect(() => {
    const arrival = runwayInUse?.arrival;
    if (!ready || !arrival || runwayInUse.airport !== workspace.airportId || workspace.section === 'approaches' || workspace.appliedRunways[runwayInUse.airport] === arrival) return;
    setWorkspace(previous => ({ ...previous, runway: arrival, appliedRunways: { ...previous.appliedRunways, [runwayInUse.airport]: arrival } }));
  }, [ready, runwayInUse?.airport, runwayInUse?.arrival, workspace.airportId, workspace.section, workspace.appliedRunways]);

  function openAirport(value: Airport, nextTab: AirportTab = 'summary') {
    if (nextTab === 'approaches') return openApproach(value);
    setUrl();
    if (nextTab !== 'charts' && nextTab !== 'weather') setAirportTab(nextTab);
    setWorkspace(previous => ({ ...previous, section: nextTab === 'charts' || nextTab === 'weather' ? nextTab : 'airport', airportId: value.id, activeId: null, runway: previous.airportId === value.id ? previous.runway : runwayFor(value) }));
  }
  function openApproach(value: Airport, runway?: string, procedure?: string) {
    setUrl();
    setWorkspace(previous => {
      const kept = previous.airportId === value.id && value.runways.includes(previous.runway) ? previous.runway : runwayFor(value);
      return { ...previous, section: 'approaches', airportId: value.id, activeId: null, runway: runway && value.runways.includes(runway) ? runway : kept, procedure: procedure || previous.procedure };
    });
  }
  function openDocument(item: Item) {
    setUrl();
    setWorkspace(previous => ({ ...previous, section: 'charts', airportId: item.airportId || previous.airportId, activeId: item.id, open: previous.open.some(value => value.id === item.id) ? previous.open : [...previous.open, item] }));
  }
  function openChart(value: Airport, chart: ChartDescriptor, runway?: string) {
    openDocument({ id: `${value.id}-chart-${chart.name}`, airportId: value.id, label: chart.title, section: 'charts', runway, chartName: chart.name });
  }
  function openReference(topic: string) {
    setUrl(topic);
    setWorkspace(previous => ({ ...previous, section: 'procedures', topic, activeId: null }));
  }
  /** Opens a pinned or quick-access item wherever it lives. */
  function openItem(item: Item) {
    const itemAirport = airports.find(value => value.id === item.airportId);
    if (isChartItem(item)) openDocument(item);
    else if (item.section === 'procedures' && item.topic) openReference(item.topic);
    else if (item.section === 'approaches' && itemAirport) openApproach(itemAirport, item.runway, item.procedure);
    else if (itemAirport) openAirport(itemAirport, item.section === 'charts' || item.section === 'weather' ? item.section : 'summary');
  }
  /** Sidebar airport click: go to that airport and stay on the tab you were reading. */
  function switchAirport(value: Airport) {
    if (currentChart) return openAirport(value, 'charts');
    if (value.id === airport?.id && inAirport) return;
    if (workspace.section === 'approaches') openApproach(value, runwayFor(value));
    else openAirport(value, inAirport ? tab : 'summary');
  }
  function navigate(section: 'overview' | 'procedures' | 'pinned' | 'tools') {
    if (section === 'procedures') return openReference(workspace.topic);
    setUrl();
    setWorkspace(previous => ({ ...previous, section, activeId: null }));
  }
  function togglePin(item: Item) {
    const exists = workspace.pinned.some(value => value.id === item.id);
    setWorkspace(previous => ({ ...previous, pinned: exists ? previous.pinned.filter(value => value.id !== item.id) : [...previous.pinned, item] }));
    toast(exists ? 'Unpinned.' : 'Pinned for this session.');
  }
  function closeItem(item: Item) {
    setWorkspace(previous => {
      const open = previous.open.filter(value => value.id !== item.id);
      // Closing the chart you are reading returns to that airport's chart library.
      return previous.activeId === item.id ? { ...previous, open, activeId: null, section: 'charts', airportId: item.airportId || previous.airportId } : { ...previous, open };
    });
  }
  /** Quick access shows pins and open charts together; removing an item unpins and closes it. */
  function removeFromQuickAccess(item: Item) {
    if (workspace.pinned.some(value => value.id === item.id)) setWorkspace(previous => ({ ...previous, pinned: previous.pinned.filter(value => value.id !== item.id) }));
    if (workspace.open.some(value => value.id === item.id)) closeItem(item);
  }
  function configure(field: 'arrivals' | 'departures', value: string) {
    if (!airport || !configuration) return;
    setWorkspace(previous => ({ ...previous, configurations: { ...previous.configurations, [airport.id]: { ...configuration, [field]: value } } }));
  }
  function resetConfiguration() {
    if (!airport) return;
    setWorkspace(previous => { const { [airport.id]: _, ...configurations } = previous.configurations; return { ...previous, configurations }; });
  }
  function updateViewer(id: string, state: ViewerState) { setWorkspace(previous => ({ ...previous, viewers: { ...previous.viewers, [id]: state } })); }
  function reset() { setUrl(); setWorkspace(initialWorkspace); toast('Workspace session reset.'); }

  return {
    member, storageKey, workspace, ready, airport, inAirport, tab, charts, chartsLoading, chartsError, retryCharts, aerodromeChart, runwayInUse, runwaySource, layout,
    currentChart, currentItemId, approachItem, referenceItem, configuration, manualConfiguration: !!airport && !!workspace.configurations[airport.id], searchOpen, setSearchOpen,
    isPinned: (item?: Item) => !!item && workspace.pinned.some(value => value.id === item.id),
    openAirport, openApproach, openChart, openReference, openItem, switchAirport, navigate, togglePin, closeItem, removeFromQuickAccess, configure, resetConfiguration, updateViewer, reset,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
