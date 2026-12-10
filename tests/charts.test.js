import test from 'node:test';
import assert from 'node:assert/strict';
import runwayData from '../src/lib/runway-data.json' with { type: 'json' };
import { isNaviairPdfUrl, matchApproachCharts, chartGroup } from '../src/lib/chart-policy.js';
import { coordinateToDecimal, projectRunways, reciprocalRunway } from '../src/lib/runway-geometry.js';

test('PDF proxy permits only official Naviair PDF paths', () => {
  assert.equal(isNaviairPdfUrl('https://aim.naviair.dk/media/files/version/EK_AD_2_EKCH_ADC_en.pdf'), true);
  for (const url of ['http://aim.naviair.dk/media/files/test.pdf', 'https://evil.example/media/files/test.pdf', 'https://aim.naviair.dk.evil.example/media/files/test.pdf', 'https://aim.naviair.dk:8443/media/files/test.pdf', 'https://aim.naviair.dk/media/files/test.html', 'https://user:password@aim.naviair.dk/media/files/test.pdf', 'not a URL']) assert.equal(isNaviairPdfUrl(url), false);
});
test('ILS query exposes both chart variants without selecting one automatically', () => {
  const charts = [{ title:'EKCH ILS or LOC RWY 22L - 1 (CAT I+II+III)' }, { title:'EKCH ILS or LOC RWY 22L - 2 (CAT I+II+III)' }, { title:'EKCH ILS or LOC RWY 22R - 1' }, { title:'EKCH RNP RWY 22L - 1' }];
  assert.equal(matchApproachCharts(charts, '22L', 'ILS').length, 2);
  assert.equal(matchApproachCharts(charts, '22L', 'RNAV').length, 1);
});
test('RNAV SID is a departure, not an approach', () => {
  assert.equal(chartGroup({ title:'EKCH RNAV SID RWY 22L' }), 'Departures');
  assert.equal(matchApproachCharts([{ title:'EKCH RNAV SID RWY 22L' }], '22L', 'RNAV').length, 0);
});
test('source coordinates project north upward and preserve runway pairings', () => {
  assert.equal(reciprocalRunway('04L'), '22R');
  assert.equal(reciprocalRunway('08R'), '26L');
  assert.equal(reciprocalRunway('14'), '32');
  assert.equal(coordinateToDecimal('55 30 00N'), 55.5);
  assert.equal(coordinateToDecimal('009 30 00W'), -9.5);
  const copenhagen = projectRunways(runwayData.EKCH.thresholds);
  assert.equal(copenhagen.length, 3);
  assert.ok(copenhagen[0].end.y < copenhagen[0].start.y);
});
test('every diagram has complete reciprocal source coordinates', () => {
  const counts = { EKCH:3, EKBI:1, EKYT:2, EKAH:2, EKRK:2, EKSB:1, EKRN:1, EKSP:2, EKOD:1, EKEB:1, EKKA:4 };
  for (const [icao, layout] of Object.entries(runwayData)) {
    assert.equal(projectRunways(layout.thresholds).length, counts[icao]);
    assert.ok(isNaviairPdfUrl(layout.source.url));
    assert.ok(layout.source.name.includes(`${icao}_ADC`));
    assert.ok(isNaviairPdfUrl(layout.physicalSource.url));
    for (const threshold of layout.thresholds) assert.ok(threshold.length > 0 && threshold.width > 0);
  }
});

test('approach matrix lists every published approach type for every runway', async () => {
  const { approachMatrix, parseApproachTitle } = await import('../src/lib/chart-policy.js');
  const chart = title => ({ title, name: title });
  const charts = ['EKRK ADC', 'EKRK RNAV (GNSS) RWY 03 - 1', 'EKRK RNAV (GNSS) RWY 03 - 2', 'EKRK ILS RWY 11 (ACFT CAT A+B)', 'EKRK ILS RWY 11 (ACFT CAT C+D)', 'EKRK RNAV (GNSS) RWY 11 - 2 (ACFT CAT A+B)', 'EKRK RNAV (GNSS) RWY 11 - 1 (ACFT CAT A+B)', 'EKRK NDB RWY 11 (ACFT CAT A+B)', 'EKRK ILS RWY 21', 'EKRK STAR RWY 11', 'EKHR RNP 267 - 1'].map(chart);
  const matrix = approachMatrix(charts, ['03', '11', '21', '29'], 'EKRK');
  assert.deepEqual(matrix.types.map(type => type.id), ['ILS', 'RNP', 'NDB']);
  assert.deepEqual(matrix.rows.map(row => [row.runway, Object.keys(row.cells).sort().join('+')]), [['03', 'RNP'], ['11', 'ILS+NDB+RNP'], ['21', 'ILS'], ['29', '']]);
  const eleven = matrix.rows[1].cells;
  assert.deepEqual(eleven.ILS.map(procedure => [procedure.name, procedure.note, procedure.pages.length]), [['ILS', 'ACFT CAT A+B', 1], ['ILS', 'ACFT CAT C+D', 1]]);
  assert.deepEqual(eleven.RNP[0].pages.map(page => page.page), [1, 2]);
  assert.deepEqual(matrix.other.map(value => value.title), ['EKHR RNP 267 - 1']);
  assert.deepEqual(parseApproachTitle('EKBI ILS or LOC Z RWY 09 - 1 (CAT I + II + III)', 'EKBI'), { type: 'ILS', name: 'ILS or LOC Z', runway: '09', page: 1, note: 'CAT I+II+III' });
  assert.deepEqual(parseApproachTitle('EKCH RNP RWY 04L – 3', 'EKCH'), { type: 'RNP', name: 'RNP', runway: '04L', page: 3, note: '' });
  assert.equal(parseApproachTitle('EKCH GMC - 1', 'EKCH'), null);
});
