import taxiwayData from '@/lib/taxiway-data.json';

type Point = [number, number];
type LineStyle = 'accent' | 'caution' | 'dashed';
// The simplified ground schematic of one airport, laid out and labelled by scripts/update-taxiway-data.mjs in frame units.
export type GroundLayout = {
  source: { kind: 'osm'; name: string; publisher: string; chart: string; derivation: string };
  width: number;
  height: number;
  north: { x: number; y: number; angle: number };
  runways: { designators: string[]; ends: Point[] }[];
  taxiways: { name: string; style?: LineStyle; points: Point[] }[];
  labels: { text: string; kind: 'runway' | 'taxiway' | 'place'; style?: LineStyle; x: number; y: number }[];
  legend?: { style: LineStyle; text: string }[];
  info?: { label: string; lines: string[] }[];
};

export function groundLayout(icao: string) {
  return (taxiwayData as unknown as Record<string, GroundLayout | undefined>)[icao];
}

/** One line in a taxiway style, for the legend under the schematic. */
export function GroundLineSample({ style }: { style: LineStyle }) {
  return <svg className="runway-diagram ground-diagram h-2 w-7 shrink-0" viewBox="0 0 14 4" aria-hidden="true"><line className={`taxiway taxiway-${style}`} x1="0.6" y1="2" x2="13.4" y2="2" /></svg>;
}

export default function GroundDiagram({ icao, className = '' }: { icao: string; className?: string }) {
  const layout = groundLayout(icao);
  if (!layout) return null;
  const { north } = layout;
  return <svg className={`runway-diagram ground-diagram ${className}`} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={`${icao} simplified runway and taxiway schematic${north.angle ? ', rotated: the arrow points north' : ', north up'}. Not to scale, not for navigation.`}>
    <title>{`${layout.source.publisher} · ${layout.source.derivation}`}</title>
    <g className="taxiways">{layout.taxiways.map((line, index) => <polyline key={index} className={`taxiway${line.style ? ` taxiway-${line.style}` : ''}`} points={line.points.map(point => point.join(',')).join(' ')} />)}</g>
    {layout.runways.map(({ designators, ends: [start, end] }) => <line key={designators.join('/')} className="ground-runway" x1={start[0]} y1={start[1]} x2={end[0]} y2={end[1]} />)}
    <g className="ground-labels">{layout.labels.map((label, index) => <text key={index} className={`label-${label.kind}${label.style ? ` label-${label.style}` : ''}`} x={label.x} y={label.y} textAnchor="middle" dominantBaseline="central">{label.text}</text>)}</g>
    <g className="diagram-north" transform={`translate(${north.x} ${north.y}) rotate(${north.angle})`}><text y="-8" textAnchor="middle">N</text><path d="M0 9V-5M-3.6 -0.4L0 -5L3.6 -0.4" fill="none" stroke="currentColor" strokeWidth="1.1" /></g>
  </svg>;
}
