export function isNaviairPdfUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'aim.naviair.dk' && url.port === '' && !url.username && !url.password && url.pathname.startsWith('/media/files/') && /\.pdf$/i.test(url.pathname) && !url.search;
  } catch { return false; }
}

export function matchApproachCharts(charts, runway, procedure = 'ILS') {
  const runwayPattern = new RegExp(`\\bRWY[ _]+${runway.replace(/([LRC])$/, '[ _]*$1')}\\b`, 'i');
  const procedurePattern = procedure === 'RNAV' ? /\b(?:RNAV|RNP|GNSS)\b/i : new RegExp(`\\b${procedure}\\b`, 'i');
  return charts.filter(chart => !/\b(?:SID|STAR|DEP|ARR)\b/i.test(chart.title) && runwayPattern.test(chart.title.replace(/_/g, ' ')) && procedurePattern.test(chart.title));
}

export function chartGroup(chart) {
  if (/\b(?:STAR|ARR)\b/i.test(chart.title)) return 'Arrivals';
  if (/\b(?:SID|DEP)\b/i.test(chart.title)) return 'Departures';
  if (/\b(?:ILS|LOC|RNP|RNAV|VOR|NDB|IAC)\b/i.test(chart.title)) return 'Approaches';
  if (/\b(?:ADC|GMC|PDC|APDC|VAC)\b/i.test(chart.title)) return 'Aerodrome';
  return 'References';
}

/** Approach types in the order Danish controllers reach for them: ILS first, then the alternatives. */
export const approachTypes = [
  { id: 'ILS', label: 'ILS / LOC', pattern: /\b(?:ILS|LOC)\b/i },
  { id: 'RNP', label: 'RNP', pattern: /\b(?:RNP|RNAV|GNSS)\b/i },
  { id: 'VOR', label: 'VOR', pattern: /\bVOR\b/i },
  { id: 'NDB', label: 'NDB', pattern: /\bNDB\b/i },
];

/**
 * Reads an approach chart title such as "EKBI ILS or LOC Z RWY 09 - 1 (CAT I+II+III)":
 * the procedure name, its type, the runway, the chart page and any qualifier in brackets.
 */
export function parseApproachTitle(title, airportId) {
  const full = title.replace(/_/g, ' ').trim();
  const text = full.toUpperCase().startsWith(`${airportId.toUpperCase()} `) ? full.slice(airportId.length).trim() : full;
  const match = /^(.*?)\s+RWY\s*(\d{2})\s*([LRC])?\s*(?:[-–—]\s*(\d+))?\s*(?:\(([^)]*)\))?$/i.exec(text);
  if (!match) return null;
  const type = approachTypes.find(value => value.pattern.test(match[1]));
  if (!type) return null;
  return { type: type.id, name: match[1].replace(/\s+/g, ' '), runway: match[2] + (match[3] || '').toUpperCase(), page: match[4] ? Number(match[4]) : null, note: (match[5] || '').replace(/\s*\+\s*/g, '+').trim() };
}

/**
 * Every published approach at an airport in one structure: a row per runway and, per approach type,
 * the procedures for that runway with their chart pages. Types that no runway has are left out;
 * approach charts that do not belong to a runway (helidecks, unrecognised titles) are returned as
 * `other` so that nothing published goes missing.
 * @template {{ title: string }} Chart
 * @param {Chart[]} charts
 * @param {string[]} runways
 * @param {string} airportId
 * @returns {{ types: { id: string, label: string }[], rows: { runway: string, cells: Record<string, { name: string, note: string, pages: { page: number | null, chart: Chart }[] }[]> }[], other: Chart[] }}
 */
export function approachMatrix(charts, runways, airportId) {
  const cells = new Map(runways.map(runway => [runway, {}]));
  const other = [];
  for (const chart of charts) {
    if (chartGroup(chart) !== 'Approaches') continue;
    const approach = parseApproachTitle(chart.title, airportId);
    const row = approach && cells.get(approach.runway);
    if (!approach || !row) { other.push(chart); continue; }
    const procedures = row[approach.type] ??= [];
    let procedure = procedures.find(value => value.name === approach.name && value.note === approach.note);
    if (!procedure) procedures.push(procedure = { name: approach.name, note: approach.note, pages: [] });
    procedure.pages.push({ page: approach.page, chart });
    procedure.pages.sort((first, second) => (first.page || 0) - (second.page || 0));
  }
  const rows = runways.map(runway => ({ runway, cells: cells.get(runway) }));
  return { types: approachTypes.filter(type => rows.some(row => row.cells[type.id])).map(({ id, label }) => ({ id, label })), rows, other };
}
