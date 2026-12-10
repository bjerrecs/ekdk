import test from 'node:test';
import assert from 'node:assert/strict';
import { airportAtis } from '../src/lib/atis-service.js';
import { selectRunways } from '../src/lib/runway-selection.js';

// The feed carries the broadcast as lines of up to 64 characters, so a runway can sit on the next line.
function station(callsign, text, code = 'D') {
  const lines = [];
  for (const word of text.split(' ')) {
    if (lines.length && `${lines.at(-1)} ${word}`.length <= 64) lines[lines.length - 1] += ` ${word}`;
    else lines.push(word);
  }
  return { callsign, atis_code: code, text_atis: lines };
}

const weather = 'CONDITION REPORT AT 0920Z RUNWAY CONDITION CODES 6, 6, 6, ALL PARTS 100 PERCENT DRY TRL 60 WIND 240 14 KT VIS 10 KM OR MORE CLD SCT 2500 FT T 12 DP 09 QNH 1019 NOSIG END OF ATIS D';

// Wording of every kind of preset in the VATSIM Scandinavia vATIS profile (Vatsim-Scandinavia/EKDK-vATIS).
// `npm run verify:atis` checks the complete, current profile.
const danish = [
  ['EKAH', 'EKAH_ATIS', `EKAH ATIS D 0920Z EXPECT RADAR VECTORS FOR ILS APP RWY IN USE 10R RUNWAY 10R ${weather}`, '10R', '10R'],
  ['EKYT', 'EKYT_ATIS', `EKYT ATIS D 0920Z EXPECT ILS APP RWY IN USE 08L RUNWAY 08L ${weather}`, '08L', '08L'],
  ['EKSP', 'EKSP_ATIS', `EKSP ATIS D 0920Z RWY IN USE 10L RUNWAY 10L ${weather}`, '10L', '10L'],
  ['EKBI', 'EKBI_A_ATIS', `EKBI ARR ATIS D 0920Z EXPECT RADAR VECTORS FOR ILS-Z APP RWY IN USE 09 RUNWAY 09 ${weather}`, '09', '09'],
  ['EKBI', 'EKBI_D_ATIS', `EKBI DEP ATIS D 0920Z AT FIRST CONTACT, STATE STAND NUMBER, AND PREF T/O-POSITION RWY IN USE 09 RUNWAY 09 ${weather}`, '09', '09'],
  ['EKCH', 'EKCH_A_ATIS', `EKCH ARR ATIS D 0920Z EXPECT ILS APP RWY IN USE 04R RUNWAY 04R CONDITION REPORT AT 0920Z RUNWAY CONDITION CODES 6, 6, 6, ALL PARTS 100 PERCENT DRY TRL 60 AFTER LANDING EXPEDITE VACATING RWY WIND 040 14 KT QNH 1019 END OF ATIS D`, '04R', '04R'],
  ['EKCH', 'EKCH_D_ATIS', `EKCH DEP ATIS D 0920Z RWY IN USE 12 RUNWAY 12 ${weather}`, '12', '12'],
  ['EKRK', 'EKRK_ATIS', `EKRK ATIS D 0920Z IFR FLIGHTS EXPECT RNAV APP RWY IN USE 03 RUNWAY 03 ${weather}`, '03', '03'],
  ['EKRK', 'EKRK_ATIS', `EKRK ATIS D 0920Z IFR FLIGHTS EXPECT ILS APP WITH CIRCLING RWY IN USE 29 RUNWAY 29 ${weather}`, '29', '29'],
  ['EKRK', 'EKRK_ATIS', `EKRK ATIS D 0920Z IFR FLIGHTS EXPECT ILS APP RWY IN USE FOR ARR 11 RWY IN USE FOR DEP 21 RUNWAY ${weather}`, '11', '21'],
];

test('reads the runway in use from every Danish ATIS wording, ahead of the weather', () => {
  // The wind favours the opposite direction at each airport, so only the ATIS can give these runways.
  const metar = { EKAH: '28015KT', EKYT: '26015KT', EKSP: '28015KT', EKBI: '27015KT', EKCH: '22015KT', EKRK: '21015KT' };
  for (const [airport, callsign, text, arrival, departure] of danish) {
    const result = selectRunways({ airport, atis: [station(callsign, text)], metar: `${airport} 050920Z ${metar[airport]} 9999 Q1019` });
    assert.deepEqual([result.arrival, result.departure, result.source.kind, result.source.detail], [arrival, departure, 'atis', `${callsign} D`], text);
  }
});

test('combines the arrival and the departure ATIS of one airport', () => {
  const result = selectRunways({ airport: 'EKCH', atis: [station('EKCH_D_ATIS', danish[6][2], 'E'), station('EKCH_A_ATIS', danish[5][2])] });
  assert.deepEqual([result.arrival, result.departure, result.source.detail], ['04R', '12', 'EKCH_D_ATIS E · EKCH_A_ATIS D']);
});

test('uses the weather for an airport whose ATIS is not online', () => {
  const online = danish.map(([, callsign, text]) => station(callsign, text));
  const result = selectRunways({ airport: 'EKOD', atis: online, metar: 'EKOD 050920Z 25012KT 9999 Q1019' });
  assert.deepEqual([result.arrival, result.source.kind], ['24', 'wind']);
});

test('defaults to the first vATIS preset when the wind is calm or variable', () => {
  const calm = (airport, wind) => { const result = selectRunways({ airport, atis: [], metar: `${airport} 050920Z ${wind} CAVOK Q1018` }); return [result.arrival, result.departure, result.source.kind]; };
  assert.deepEqual(calm('EKCH', '00000KT'), ['22L', '22R', 'preferred']);
  assert.deepEqual(calm('EKBI', 'VRB02KT'), ['27', '27', 'preferred']);
  assert.deepEqual(calm('EKYT', '08002KT'), ['26R', '26R', 'preferred']);
  assert.deepEqual(calm('EKAH', '00000KT'), ['10R', '10R', 'preferred']);
  assert.deepEqual(calm('EKRK', 'VRB03KT'), ['21', '21', 'preferred']);
  assert.deepEqual(calm('EKSP', '00000KT'), ['28R', '28R', 'preferred']);
  assert.deepEqual(calm('EKKA', '00000KT'), ['27L', '27L', 'preferred']);
  // EKKA wind selection uses the ILS runways 09R/27L, not the longer 09L/27R.
  assert.deepEqual(calm('EKKA', '09012KT'), ['09R', '09R', 'wind']);
  // A usable wind still decides, an online ATIS still wins, and airports without a vATIS station have no default.
  assert.deepEqual(calm('EKYT', '08006KT'), ['08L', '08L', 'wind']);
  assert.deepEqual(calm('EKSB', '00000KT'), [null, null, 'unavailable']);
  const atis = selectRunways({ airport: 'EKYT', atis: [station('EKYT_ATIS', danish[1][2])], metar: 'EKYT 050920Z 00000KT CAVOK Q1018' });
  assert.deepEqual([atis.arrival, atis.source.kind], ['08L', 'atis']);
});

test('takes the ATIS stations of the supported airports from the VATSIM data feed', () => {
  const feed = { general: {}, controllers: [{ callsign: 'EKCH_TWR' }], atis: [
    { callsign: 'EKCH_A_ATIS', atis_code: 'D', text_atis: ['EKCH ARR ATIS D'] },
    { callsign: 'ekbi_d_atis', atis_code: 'B', text_atis: null },
    { callsign: 'EKRK_ATIS', atis_code: 'A', text_atis: [] },
    { callsign: 'ESSA_A_ATIS' }, { callsign: 'EKKA_ATIS' }, { callsign: 'EKCH_TWR' }, { callsign: 'EKCH_ATIS_OBS' }, {},
  ] };
  assert.deepEqual(airportAtis(feed, ['EKCH', 'EKBI', 'EKRK']).map(entry => entry.callsign), ['EKCH_A_ATIS', 'ekbi_d_atis', 'EKRK_ATIS']);
  assert.throws(() => airportAtis({ atis: null }, ['EKCH']), /Unexpected VATSIM data feed/);
  assert.throws(() => airportAtis([], ['EKCH']), /Unexpected VATSIM data feed/);
});
