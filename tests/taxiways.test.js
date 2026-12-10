import test from 'node:test';
import assert from 'node:assert/strict';
import taxiwayData from '../src/lib/taxiway-data.json' with { type: 'json' };
import runwayData from '../src/lib/runway-data.json' with { type: 'json' };
import { airports } from '../src/lib/data.js';
import { clipAtRunways, joinRunways, layout, orientation, sharpenCorners } from '../scripts/lib/schematic.mjs';

const near = (actual, expected, tolerance = 0.01) => actual.length === expected.length && actual.every((point, index) => Math.hypot(point[0] - expected[index][0], point[1] - expected[index][1]) <= tolerance);

test('every airport has a sourced ground schematic that stays in its frame', () => {
  for (const { id } of airports) {
    const schematic = taxiwayData[id];
    assert.ok(schematic, `${id} has a ground schematic`);
    assert.equal(schematic.source.kind, 'osm');
    assert.match(schematic.source.publisher, /OpenStreetMap contributors/, `${id} attribution`);
    assert.match(schematic.source.derivation, /Not for navigation/, `${id} derivation`);
    assert.match(schematic.source.chart, new RegExp(`${id}_ADC`), `${id} names its ADC`);
    assert.equal(schematic.width, 400);
    assert.ok(schematic.height >= 190 && schematic.height <= 640, `${id} height`);
    const points = [...schematic.taxiways.flatMap(line => line.points), ...schematic.runways.flatMap(runway => runway.ends), ...schematic.labels.map(label => [label.x, label.y]), [schematic.north.x, schematic.north.y]];
    for (const [x, y] of points) assert.ok(x >= 0 && x <= schematic.width && y >= 0 && y <= schematic.height, `${id} point in frame`);
  }
});

test('every runway and taxiway on a schematic is named once or more', () => {
  for (const [id, schematic] of Object.entries(taxiwayData)) {
    const labels = kind => schematic.labels.filter(label => label.kind === kind).map(label => label.text);
    assert.deepEqual(labels('runway').sort(), runwayData[id].thresholds.map(threshold => threshold.runway).sort(), `${id} runway designators`);
    assert.deepEqual([...new Set(labels('taxiway'))].sort(), [...new Set(schematic.taxiways.map(line => line.name))].sort(), `${id} taxiway names`);
  }
});

test('runways keep their true direction: a schematic is only ever rotated', () => {
  for (const [id, schematic] of Object.entries(taxiwayData)) {
    for (const { designators, ends: [start, end] } of schematic.runways) {
      const drawn = Math.atan2(end[0] - start[0], start[1] - end[1]) * 180 / Math.PI;
      const published = runwayData[id].thresholds.find(threshold => threshold.runway === designators[0]).trueBearing;
      const difference = ((drawn - published - schematic.north.angle) % 360 + 540) % 360 - 180;
      assert.ok(Math.abs(difference) < 1, `${id} runway ${designators[0]} is ${difference.toFixed(2)}° off`);
    }
  }
});

test('a line style never appears without its explanation', () => {
  for (const [id, schematic] of Object.entries(taxiwayData)) {
    const used = [...new Set(schematic.taxiways.map(line => line.style).filter(Boolean))].sort();
    assert.deepEqual((schematic.legend || []).map(entry => entry.style).sort(), used, `${id} legend`);
    for (const entry of schematic.legend || []) assert.ok(entry.text, `${id} legend text`);
  }
});

test('EKYT shows the taxiways of the ADC and keeps its characteristics table', () => {
  const ekyt = taxiwayData.EKYT;
  assert.deepEqual([...new Set(ekyt.taxiways.map(line => line.name))].sort(), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'GA1', 'GA2', 'H', 'J', 'K', 'L', 'M', 'N']);
  assert.deepEqual(ekyt.info.find(section => section.label === 'Width').lines[0], 'TWY A, TWY C, TWY D, TWY E, TWY G : 23 M');
});

test('the quick reference restrictions are carried over', () => {
  const styled = (id, style) => [...new Set(taxiwayData[id].taxiways.filter(line => line.style === style).map(line => line.name))].sort();
  assert.deepEqual(styled('EKCH', 'accent'), ['B', 'B1', 'D', 'R', 'V', 'V1', 'Z']);
  assert.deepEqual(styled('EKCH', 'caution'), ['B5', 'G2', 'K3']);
  assert.deepEqual(styled('EKRK', 'accent'), ['A', 'A1', 'A5', 'B3', 'E']);
  assert.deepEqual(styled('EKRK', 'dashed'), ['C', 'D', 'H', 'J']);
  assert.deepEqual(styled('EKRN', 'dashed'), ['E']);
});

const runway = { designators: ['09', '27'], ends: [[0, 0], [2000, 0]] };

test('a taxiway crossing a runway is cut clear of it and then ends on the centreline', () => {
  const pieces = clipAtRunways([{ name: 'B', style: 'dashed', points: [[1000, 300], [1000, -300]] }], [runway], 55);
  assert.deepEqual(pieces.map(piece => piece.runwayEnds), [[null, 0], [0, null]]);
  assert.ok(pieces.every(piece => piece.style === 'dashed' && piece.points.every(point => Math.abs(point[1]) >= 54.9)));
  const joined = joinRunways(pieces, [runway], 55);
  assert.ok(near([joined[0].points.at(-1), joined[1].points[0]], [[1000, 0], [1000, 0]]));
});

test('a rounded corner becomes the corner itself', () => {
  const [line] = sharpenCorners([{ name: 'A', points: [[0, 0], [200, 0], [210, 2], [218, 8], [223, 17], [225, 30], [225, 230]] }], []);
  assert.ok(near(line.points, [[0, 0], [225, 0], [225, 230]]));
});

test('an end that curves into another taxiway is carried straight onto it', () => {
  const lines = sharpenCorners([{ name: 'A', points: [[0, 200], [2000, 200]] }, { name: 'B', points: [[1000, 0], [1000, 170], [1004, 185], [1012, 195], [1030, 200]] }], []);
  assert.ok(near(lines.find(line => line.name === 'B').points, [[1000, 0], [1000, 200]]));
});

test('orientation turns the named runway direction to the right and reports where north went', () => {
  const { map, north } = orientation(null, [1, 1]);
  assert.ok(near([map([1, 1])], [[Math.SQRT2, 0]], 1e-9));
  assert.ok(Math.abs(north - 45) < 1e-9);
  assert.equal(orientation().north, 0);
});

test('layout fits the frame and names every runway and taxiway clear of the lines', () => {
  const result = layout({ lines: [{ name: 'A', points: [[0, 200], [2000, 200]] }, { name: 'B', points: [[1000, 200], [1000, 0]] }], runways: [runway], places: [{ text: 'Apron', point: [1000, 320] }] });
  assert.equal(result.width, 400);
  assert.equal(result.height, 190);
  assert.deepEqual([...new Set(result.labels.map(label => label.text))].sort(), ['09', '27', 'A', 'Apron', 'B']);
  const [[startX], [endX]] = result.runways[0].ends;
  assert.ok(result.labels.find(label => label.text === '09').x < startX && result.labels.find(label => label.text === '27').x > endX);
  for (const label of result.labels) assert.ok(label.x > 0 && label.x < result.width && label.y > 0 && label.y < result.height);
});
