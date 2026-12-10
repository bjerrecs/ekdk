// Regenerates src/lib/taxiway-data.json for the given airports (default: all configured): the
// simplified ground schematics drawn on the airport Ground tab.
// Taxiway centrelines come from OpenStreetMap and are limited to the taxiways named on the official
// Naviair ADC; runways come from the published thresholds. The centrelines are straightened into
// strokes, laid out in a fixed frame and labelled here, so the app only has to draw the result.
// Review every regenerated airport against the official ADC before release.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readChart } from './lib/adc-text.mjs';
import { clipAtRunways, dropFillets, joinRunways, layout, mergeChains, orientation, sharpenCorners, simplifyLines, tidyEnds } from './lib/schematic.mjs';
import { coordinateToDecimal, reciprocalRunway } from '../src/lib/runway-geometry.js';

// TAXIWAY_OUTPUT redirects the file. TAXIWAY_CACHE names a folder that keeps the downloaded ADC
// PDFs and Overpass responses (ICAO.adc.pdf, ICAO.osm.json), so a run can be repeated offline.
const output = process.env.TAXIWAY_OUTPUT || 'src/lib/taxiway-data.json';
const cache = process.env.TAXIWAY_CACHE;
const runwayData = JSON.parse(await readFile('src/lib/runway-data.json', 'utf8'));
const existing = JSON.parse(await readFile(output, 'utf8').catch(() => '{}'));

// Per-airport review notes, each checked against the ADC:
//   orient      the runway drawn vertically (`up`, towards its far end) or horizontally (`right`);
//               without it the schematic is north-up
//   names       taxiways OpenStreetMap names that the ADC does not label but that are in use
//   osmRefs     names for OpenStreetMap ways that are untagged or tagged differently from the ADC;
//               [name, first, last] keeps only that range of the way's nodes
//   osmExclude  OpenStreetMap ways left out
//   places      aprons and stands named on the schematic, at [latitude, longitude]
//   styles      taxiways drawn differently, with the `legend` that says what each style means
const sources = {
  // The ADC labels only the manoeuvring area; the apron taxiways are named in OpenStreetMap. Drawn
  // with 04/22 vertical, as on the vACC quick reference, which is also the source of the styles.
  EKCH: {
    orient: { up: '04L' },
    names: ['I', 'J', 'K', 'L', 'M', 'P', 'Q', 'R', 'S', 'Y', 'Z'],
    places: [{ text: 'Terminals', at: [55.6283, 12.6475] }, { text: 'Cargo', at: [55.61944, 12.66876] }, { text: 'Maintenance north', at: [55.63029, 12.66268] }, { text: 'Maintenance south', at: [55.60824, 12.65905] }],
    styles: { accent: ['B', 'B1', 'D', 'R', 'V', 'V1', 'Z'], caution: ['B5', 'G2', 'K3'] },
    legend: [{ style: 'accent', text: 'A388 to and from runway 04R/22L: these taxiways only, to V1 or B1' }, { style: 'caution', text: 'Restrictions for category D aircraft' }],
  },
  EKAH: { places: [{ text: 'Apron', at: [56.30723, 10.62396] }] },
  // Way 401471032 is S along Apron South and way 359950594 the last part of D, both untagged.
  EKBI: { osmRefs: { 401471032: 'S', 359950594: 'D' }, places: [{ text: 'Apron North', at: [55.74516, 9.14705] }, { text: 'Apron South', at: [55.73775, 9.13834] }] },
  // EKEB does use taxiway I (ADC taxiway table), which is otherwise filtered as an ICAO-avoided letter.
  EKEB: { names: ['I'], places: [{ text: 'Aprons', at: [55.52246, 8.55093] }] },
  // EKKA does use taxiway X (ADC taxiway table). OSM corrections, checked against the ADC: way
  // 95533903 (S to THR 03) is S2 and way 1196115148 (along Apron NE) is F, both untagged; way
  // 672018469 is tagged P but lies south of the ADC in the military area (the ADC's P is the
  // northern link only). The ADC text "Apron N" reads as a taxiway N, which does not exist.
  EKKA: { names: ['X'], osmRefs: { 95533903: 'S2', 1196115148: 'F' }, osmExclude: [672018469], places: [{ text: 'CIV apron', at: [56.31074, 9.1193] }] },
  EKOD: { places: [{ text: 'Apron', at: [55.47332, 10.32854] }] },
  // Way 494859186 joins Apron E to taxiway E and is untagged. E is grass (ADC taxiway table).
  EKRN: {
    osmRefs: { 494859186: 'E' },
    places: [{ text: '7–4', at: [55.06854, 14.74632] }, { text: '3–1', at: [55.06885, 14.74887] }, { text: 'GA', at: [55.07101, 14.74732] }],
    styles: { dashed: ['E'] },
    legend: [{ style: 'dashed', text: 'Grass' }],
  },
  // Drawn with 11/29 horizontal, as on the vACC quick reference, which is also the source of the styles.
  EKRK: {
    orient: { right: '11' },
    places: [{ text: 'Terminal', at: [55.58966, 12.12839] }, { text: 'Hangars', at: [55.59357, 12.13015] }],
    styles: { accent: ['A', 'A1', 'A5', 'B3', 'E'], dashed: ['C', 'D', 'H', 'J'] },
    legend: [{ style: 'accent', text: 'Category C aircraft: A, B3 and E only; A320 to runway 29 via E and B3' }, { style: 'dashed', text: 'Uncontrolled' }],
  },
  // C and E are grass and for use by day only (ADC taxiway table).
  EKSB: { places: [{ text: 'Apron', at: [54.96361, 9.78717] }], styles: { dashed: ['C', 'E'] }, legend: [{ style: 'dashed', text: 'Grass, by day only' }] },
  // Way 494867078 is the northern parallel taxiway N; way 1208045103 is S4 between the runways and
  // continues into the military area, so only its first nodes are kept. Both are untagged.
  EKSP: { osmRefs: { 494867078: 'N', 1208045103: ['S4', 0, 3] }, places: [{ text: 'Civil apron', at: [55.2216, 9.29067] }] },
  // Ways 100025202 and 100025240 are the untagged links GA1 and GA2 from the civil apron.
  EKYT: { osmRefs: { 100025202: 'GA1', 100025240: 'GA2' }, places: [{ text: 'Civil apron', at: [57.08552, 9.87018] }, { text: 'Dolphin apron', at: [57.09893, 9.84425] }, { text: 'MIL apron', at: [57.09989, 9.83398] }] },
};

const METRES_PER_DEGREE = 111_320;
const LABEL = /^[A-Z]{1,2}\d{0,2}$/;
// Chart abbreviations that look like taxiway names; ICAO avoids I, O and X for taxiways.
const NOT_TAXIWAYS = new Set(['NR', 'GP', 'NE', 'NW', 'SE', 'SW', 'I', 'O', 'X']);
// A taxiway is cut where it comes this close to a runway centreline and carried straight on to it,
// which removes the curved lead-on lines.
const RUNWAY_CLEARANCE = 55;

function localFrame(thresholds) {
  const points = thresholds.map(value => [coordinateToDecimal(value.latitude), coordinateToDecimal(value.longitude)]);
  const latitude = points.reduce((sum, point) => sum + point[0], 0) / points.length;
  const longitude = points.reduce((sum, point) => sum + point[1], 0) / points.length;
  const cos = Math.cos(latitude * Math.PI / 180);
  return {
    toLocal: ([lat, lon]) => [(lon - longitude) * cos * METRES_PER_DEGREE, (lat - latitude) * METRES_PER_DEGREE],
    toGeo: ([east, north]) => [latitude + north / METRES_PER_DEGREE, longitude + east / (cos * METRES_PER_DEGREE)],
  };
}

// The ADC TAXIWAYS table ("Width :", "Strength :", ...) as label/lines sections, read from the text
// column under the heading until the next table (OBSTACLES) or the AIRAC footer.
function taxiwayInfo(chart) {
  const heading = chart.text.find(item => item.text === 'TAXIWAYS');
  if (!heading) return [];
  const items = chart.text.filter(item => item.x >= heading.x - 4 && item.y > heading.y + 2 && Math.abs(item.angle) < 0.02).sort((a, b) => a.y - b.y || a.x - b.x);
  const rows = [];
  for (const item of items) {
    const row = rows.find(value => Math.abs(value.y - item.y) < 2);
    if (row) row.items.push(item); else rows.push({ y: item.y, items: [item] });
  }
  const sections = [];
  let previous = heading.y;
  let pendingKey = "";
  const ordered = rows.map(row => ({ y: row.y, inKeyColumn: Math.abs(Math.min(...row.items.map(item => item.x)) - heading.x) < 4, parts: row.items.sort((a, b) => a.x - b.x).map(item => item.text) }));
  // "TWY H :" rows are values on charts that list them under the key, not keys themselves.
  // Keys are short ("Width / Pavement", "Taxiing guidance system"); longer "...:" lines are values.
  const isKey = row => Boolean(row?.inKeyColumn && /:$/.test(row.parts[0]) && !/^TWY\b/.test(row.parts[0]) && row.parts[0].replace(/[/:]/g, ' ').trim().split(/\s+/).length <= 3);
  for (const [index, row] of ordered.entries()) {
    const parts = [...row.parts];
    // The table ends at a gap, the footer, or the next table's capitalised heading ("CIVIL APRON").
    if (row.y - previous > 40 || /^(OBSTACLES|AIRAC|RUNWAYS|OTHER)\b/.test(parts[0]) || (row.inKeyColumn && parts.length === 1 && /^[A-Z]{2,}( [A-Z]{2,})*$/.test(parts[0]))) break;
    previous = row.y;
    // Long keys wrap ("Taxiing" / "guidance system :"): a short key-column phrase directly above a key.
    if (row.inKeyColumn && parts.length === 1 && parts[0].split(' ').length <= 2 && !/:$/.test(parts[0]) && isKey(ordered[index + 1])) { pendingKey = `${pendingKey}${parts[0]} `; continue; }
    if (isKey(row)) { sections.push({ label: pendingKey + parts.shift().replace(/\s*:$/, ''), lines: [] }); pendingKey = ''; }
    if (!parts.length || !sections.length) continue;
    const lines = sections[sections.length - 1].lines;
    // A value line ending in ":" ("TWY H :") continues on the next line.
    if (lines.length && /:$/.test(lines[lines.length - 1])) lines[lines.length - 1] += ` ${parts.join(' ')}`;
    else lines.push(parts.join(' '));
  }
  // Some charts list sub-rows ("A :", "Blue edge LIL :") under an empty main key; fold them into it
  // until the next standard key.
  const MAIN = /^(Width|Pavement|Strength|Day marking|Marking|Lighting|Width \/ Pavement|Taxiing guidance system|Rapid exit taxiways)$/i;
  const folded = [];
  for (const section of sections) {
    const parent = folded[folded.length - 1];
    if (parent?.folding && !MAIN.test(section.label)) parent.lines.push(`${section.label} : ${section.lines[0] || ''}`.trim(), ...section.lines.slice(1));
    else folded.push({ ...section, folding: section.lines.length === 0 });
  }
  return folded.map(({ label, lines }) => ({ label, lines }));
}

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];

async function overpass(query) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const endpoint = OVERPASS[attempt % OVERPASS.length];
    try {
      const response = await fetch(endpoint, { method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'taxiway-schematic-generator' }, signal: AbortSignal.timeout(90_000) });
      if (response.ok && response.headers.get('content-type')?.includes('json')) return response.json();
    } catch { }
    await new Promise(resolve => setTimeout(resolve, 5_000 * (attempt + 1)));
  }
  throw new Error('Overpass is unavailable; retry later');
}

// Taxiways, taxilanes and runways around the airport, from the cache folder when it has them.
async function osmWays(icao, frame, thresholds) {
  const file = cache && `${cache}/${icao}.osm.json`;
  const cached = file && await readFile(file, 'utf8').catch(() => null);
  if (cached) return JSON.parse(cached).elements;
  const corners = thresholds.map(value => frame.toLocal([coordinateToDecimal(value.latitude), coordinateToDecimal(value.longitude)]));
  const [south, west] = frame.toGeo([Math.min(...corners.map(c => c[0])) - 1500, Math.min(...corners.map(c => c[1])) - 1500]);
  const [north, east] = frame.toGeo([Math.max(...corners.map(c => c[0])) + 1500, Math.max(...corners.map(c => c[1])) + 1500]);
  const result = await overpass(`[out:json][timeout:60];way["aeroway"~"^(taxiway|taxilane|runway)$"](${south},${west},${north},${east});out geom tags;`);
  if (file) await writeFile(file, JSON.stringify(result));
  return result.elements;
}

async function schematic(icao, config) {
  const { source, thresholds } = runwayData[icao];
  const frame = localFrame(thresholds);
  const local = value => frame.toLocal([coordinateToDecimal(value.latitude), coordinateToDecimal(value.longitude)]);
  const chart = await readChart(source.url, cache && `${cache}/${icao}.adc.pdf`);
  // Taxiway names are set horizontally on the ADC; rotated letters belong to the graticule labels.
  const chartNames = new Set(chart.text.filter(item => LABEL.test(item.text) && !NOT_TAXIWAYS.has(item.text) && Math.abs(item.angle) < 0.02).map(item => item.text));
  const accepted = new Set([...chartNames, ...(config.names || [])]);

  // Per-airport corrections of OSM data that disagrees with the ADC (see sources).
  const ways = (await osmWays(icao, frame, thresholds)).filter(way => way.type === 'way' && way.geometry?.length > 1 && !config.osmExclude?.includes(way.id)).map(way => {
    const [name, first = 0, last = way.geometry.length - 1] = [config.osmRefs?.[way.id] || way.tags.ref || way.tags.name || ''].flat();
    return { ...way, name: String(name).trim(), points: way.geometry.slice(first, last + 1).map(node => frame.toLocal([node.lat, node.lon])) };
  });
  const taxiwayWays = ways.filter(way => ['taxiway', 'taxilane'].includes(way.tags.aeroway));
  const kept = taxiwayWays.filter(way => accepted.has(way.name));
  const osmNames = new Set(taxiwayWays.map(way => way.name).filter(Boolean));

  // Runways: the published centreline, drawn over the full pavement OpenStreetMap maps along it
  // (the part before a displaced threshold included). Unpaved runways are not in the runway data.
  const paved = ways.filter(way => way.tags.aeroway === 'runway' && !['grass', 'dirt', 'ground'].includes(way.tags.surface)).flatMap(way => way.points);
  const runways = [];
  for (const start of thresholds) {
    const end = thresholds.find(value => value.runway === reciprocalRunway(start.runway));
    if (!end || start.runway > end.runway) continue;
    const a = local(start), b = local(end), length = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / length, uy = (b[1] - a[1]) / length;
    const along = paved.filter(([x, y]) => Math.abs(-(x - a[0]) * uy + (y - a[1]) * ux) < 15).map(([x, y]) => (x - a[0]) * ux + (y - a[1]) * uy).filter(value => value > -900 && value < length + 900);
    const from = Math.min(0, ...along), to = Math.max(length, ...along);
    runways.push({ designators: [start.runway, end.runway], direction: [ux, uy], ends: [[a[0] + ux * from, a[1] + uy * from], [a[0] + ux * to, a[1] + uy * to]] });
  }

  const style = name => Object.entries(config.styles || {}).find(([, names]) => names.includes(name))?.[0];
  const lines = kept.map(way => ({ name: way.name, style: style(way.name), points: way.points }));
  // Fine simplification first, so the chords of a junction curve stay short and are told apart from straight taxiway.
  const cut = dropFillets(simplifyLines(clipAtRunways(mergeChains(lines), runways, RUNWAY_CLEARANCE), 2.5));
  const straightened = tidyEnds(joinRunways(sharpenCorners(cut, runways), runways, RUNWAY_CLEARANCE), runways);

  const direction = designator => runways.flatMap(runway => runway.designators.map((name, index) => name === designator ? runway.direction.map(value => index ? -value : value) : null)).find(Boolean);
  const { map, north } = orientation(config.orient?.up && direction(config.orient.up), config.orient?.right && direction(config.orient.right));
  const drawing = layout({ north, lines: straightened.map(line => ({ name: line.name, style: line.style, points: line.points.map(map) })), runways: runways.map(runway => ({ designators: runway.designators, ends: runway.ends.map(map) })), places: (config.places || []).map(place => ({ text: place.text, point: map(frame.toLocal(place.at)) })) });

  const round = value => Number(value.toFixed(1));
  const missing = [...chartNames].filter(name => !osmNames.has(name));
  const unused = [...osmNames].filter(name => !accepted.has(name));
  console.log(`${icao}: ${kept.length} of ${taxiwayWays.length} OpenStreetMap taxiway ways, ${drawing.taxiways.length} strokes, ${drawing.labels.filter(label => label.kind === 'taxiway').length} labels, ${drawing.width} × ${drawing.height}${missing.length ? `\n  named on the ADC but not in OpenStreetMap: ${missing.sort().join(' ')}` : ''}${unused.length ? `\n  named in OpenStreetMap but not on the ADC (left out): ${unused.sort().join(' ')}` : ''}`);
  return {
    source: { kind: 'osm', name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', retrieved: new Date().toISOString().slice(0, 10), publisher: '© OpenStreetMap contributors (ODbL)', chart: source.name, derivation: 'Taxiway centrelines from OpenStreetMap, limited to the taxiways named on the Naviair ADC and straightened; runways from the published thresholds. Schematic, not to scale. Not for navigation.' },
    width: drawing.width,
    height: drawing.height,
    north: { x: round(drawing.north.x), y: round(drawing.north.y), angle: round(drawing.north.angle) },
    runways: drawing.runways.map(runway => ({ designators: runway.designators, ends: runway.ends.map(point => point.map(round)) })),
    taxiways: drawing.taxiways.map(line => ({ name: line.name, ...(line.style ? { style: line.style } : {}), points: line.points.map(point => point.map(round)) })),
    labels: drawing.labels.map(label => ({ text: label.text, kind: label.kind, ...(label.style ? { style: label.style } : {}), x: round(label.x), y: round(label.y) })),
    ...(config.legend ? { legend: config.legend } : {}),
    info: taxiwayInfo(chart),
  };
}

if (cache) await mkdir(cache, { recursive: true });
const requested = process.argv.slice(2).filter(value => !value.startsWith('--')).map(value => value.toUpperCase());
const result = { ...existing };
for (const icao of requested.length ? requested : Object.keys(sources)) {
  if (!sources[icao]) throw new Error(`${icao} has no taxiway source configured`);
  result[icao] = await schematic(icao, sources[icao]);
}
await writeFile(output, JSON.stringify(result) + '\n');
