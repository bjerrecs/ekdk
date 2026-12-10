// Checks that the runway in use is read correctly from every preset of the VATSIM Scandinavia vATIS
// profile, the source of the text the Danish ATIS stations broadcast.
import { airports } from '../src/lib/data.js';
import { calmPreferredRunways, parseAtis } from '../src/lib/runway-selection.js';

const source = process.argv[2] || 'https://raw.githubusercontent.com/Vatsim-Scandinavia/EKDK-vATIS/main/vATIS_EKDK.json';
const response = await fetch(source, { signal: AbortSignal.timeout(20_000) });
if (!response.ok) throw new Error(`Profile download failed: ${response.status}`);
const profile = await response.json();

const suffix = { Combined: '_ATIS', Arrival: '_A_ATIS', Departure: '_D_ATIS' };
const variables = { ATIS_CODE: 'D', TIME: '0920Z', TL: 'TRL 60', SURFACE_WIND: 'WIND 240 14 KT', VIS: 'VIS 10 KM OR MORE', CLOUDS: 'CLD SCT 2500 FT', TEMP: 'T 12', DEW: 'DP 09', PRESSURE: 'QNH 1019', TREND: 'NOSIG', CLOSING: 'END OF ATIS D' };
const supported = new Set(airports.map(airport => airport.id));
const covered = new Set();
const failures = [];
let checked = 0;

for (const station of profile.stations) {
  if (!supported.has(station.identifier)) { console.log(`${station.identifier}: not an airport of this workspace, skipped`); continue; }
  covered.add(station.identifier);
  const contractions = new Map(station.contractions.map(value => [value.variableName, value.text]));
  for (const preset of station.presets) {
    // The text as vATIS sends it: variables filled in, contractions expanded, wrapped like the data feed.
    const filled = preset.template.replace(/\[FACILITY\]/g, station.identifier).replace(/\[ARPT_COND\]/g, station.airportConditionDefinitions[0]?.text || '').replace(/\[([A-Z_]+)\]/g, (_, name) => variables[name] ?? '');
    const text = filled.split(/\s+/).map(word => { const bare = word.replace(/[,.]$/, ''); return contractions.has(bare) ? contractions.get(bare) + word.slice(bare.length) : word; }).join(' ').replace(/\s+/g, ' ').trim().toUpperCase();
    const lines = [];
    for (const word of text.split(' ')) {
      if (lines.length && `${lines.at(-1)} ${word}`.length <= 64) lines[lines.length - 1] += ` ${word}`;
      else lines.push(word);
    }
    // Presets are named after their runway, or "11 (ARR) / 21 (DEP)" for a split configuration.
    const named = preset.name.match(/^\d{2}[LRC]?/)?.[0] ?? null;
    const arrival = preset.name.match(/(\d{2}[LRC]?) \(ARR\)/)?.[1] ?? named;
    const departure = preset.name.match(/(\d{2}[LRC]?) \(DEP\)/)?.[1] ?? named;
    const expected = station.atisType === 'Arrival' ? [arrival, null] : station.atisType === 'Departure' ? [null, departure] : [arrival, departure];
    const callsign = station.identifier + suffix[station.atisType];
    const result = parseAtis([{ callsign, atis_code: 'D', text_atis: lines }], station.identifier);
    checked++;
    if (result.arrival !== expected[0] || result.departure !== expected[1]) failures.push(`${callsign} preset "${preset.name}": read ${result.arrival}/${result.departure}, expected ${expected.join('/')}\n  ${text}`);
  }
  // The calm-wind default is the first preset of the station that gives the arrival runway.
  const first = station.presets[0]?.name.match(/^\d{2}[LRC]?/)?.[0];
  if (station.atisType !== 'Departure' && calmPreferredRunways[station.identifier] !== first) failures.push(`${station.identifier}: calm-wind runway is ${calmPreferredRunways[station.identifier] ?? 'not set'}, the first preset is ${first}`);
  console.log(`${station.identifier}${suffix[station.atisType]}: ${station.presets.map(preset => preset.name).join(', ')}`);
}
for (const id of Object.keys(calmPreferredRunways)) if (!covered.has(id)) failures.push(`${id}: calm-wind runway ${calmPreferredRunways[id]} is set, but the profile has no station for it`);

const weatherOnly = [...supported].filter(id => !covered.has(id));
if (weatherOnly.length) console.log(`No ATIS station in the profile (runway in use always from the weather): ${weatherOnly.join(', ')}`);
if (failures.length) throw new Error(`${failures.length} problem(s) across ${checked} presets:\n${failures.join('\n')}`);
console.log(`Verified the runway in use for ${checked} ATIS presets at ${covered.size} airports, and their calm-wind runways.`);
