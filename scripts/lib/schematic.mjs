// Geometry for the simplified ground schematics: taxiway centrelines become straight strokes that
// meet in clean corners, end on the runway centreline, and get their names set beside them.
// Everything up to layout() works in local metres (x east, y north).

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const unit = vector => mul(vector, 1 / (Math.hypot(vector[0], vector[1]) || 1));
const key = point => `${point[0].toFixed(1)},${point[1].toFixed(1)}`;
const lengthOf = points => points.slice(1).reduce((sum, point, index) => sum + dist(point, points[index]), 0);

function nearestOnSegment(point, a, b) {
  const d = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(point, a), d) / (dot(d, d) || 1)));
  return add(a, mul(d, t));
}
const distanceToSegment = (point, a, b) => dist(point, nearestOnSegment(point, a, b));
const distanceToLine = (point, points) => Math.min(...points.slice(1).map((end, index) => distanceToSegment(point, points[index], end)));

// Where the lines through (a, b) and (c, d) cross: t runs along a→b, u along c→d. Null when parallel.
function lineIntersection(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c), denominator = cross(r, s);
  if (Math.abs(denominator) < 1e-9) return null;
  const offset = sub(c, a);
  const t = cross(offset, s) / denominator;
  return { point: add(a, mul(r, t)), t, u: cross(offset, r) / denominator };
}
const angleBetween = (first, second) => Math.acos(Math.min(1, Math.abs(dot(unit(first), unit(second))))) * 180 / Math.PI;

// Joins ways of the same taxiway that meet end to end into one line. Where more than two meet (the
// two lead-in curves of a junction), the straightest continuation is joined and the other is left.
export function mergeChains(lines) {
  const result = lines.map(line => ({ ...line, points: [...line.points] }));
  for (;;) {
    let best = null;
    result.forEach((a, i) => result.forEach((b, j) => {
      if (j <= i || a.name !== b.name) return;
      for (const [aEnd, bEnd] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
        const aPoints = aEnd ? a.points : [...a.points].reverse(), bPoints = bEnd ? [...b.points].reverse() : b.points;
        if (dist(aPoints[aPoints.length - 1], bPoints[0]) > 0.2) continue;
        const turn = 90 - Math.asin(Math.max(-1, Math.min(1, dot(unit(sub(aPoints[aPoints.length - 1], aPoints[aPoints.length - 2])), unit(sub(bPoints[1], bPoints[0])))))) * 180 / Math.PI;
        if (!best || turn < best.turn) best = { i, j, turn, points: [...aPoints, ...bPoints.slice(1)] };
      }
    }));
    if (!best) return result;
    result[best.i] = { ...result[best.i], points: best.points };
    result.splice(best.j, 1);
  }
}

// Drops the second lead-in curve of a junction: a short curved piece that joins its own taxiway to
// another line. The taxiway itself still reaches the junction through its merged curve.
export function dropFillets(lines, { long = 45, maximum = 110 } = {}) {
  return lines.filter(line => {
    if (lengthOf(line.points) > maximum || line.points.slice(1).some((point, index) => dist(point, line.points[index]) >= long) || line.runwayEnds?.some(runway => runway != null)) return true;
    const touching = end => lines.filter(other => other !== line && distanceToLine(end, other.points) < 1);
    const first = touching(line.points[0]), last = touching(line.points[line.points.length - 1]);
    return !(first.length && last.length && [...first, ...last].some(other => other.name === line.name));
  });
}

// Cuts every line where it comes within `clearance` of a runway centreline. The parts outside are
// kept; an end made by a cut remembers its runway so joinRunways() can bring it to the centreline.
export function clipAtRunways(lines, runways, clearance) {
  const runwayAt = point => runways.findIndex(runway => distanceToSegment(point, runway.ends[0], runway.ends[1]) < clearance);
  // The crossing between an outside and an inside point, by bisection.
  const crossing = (outside, inside) => {
    for (let step = 0; step < 16; step++) {
      const middle = mul(add(outside, inside), 0.5);
      if (runwayAt(middle) < 0) outside = middle; else inside = middle;
    }
    return outside;
  };
  const pieces = [];
  for (const line of lines) {
    // Long straight segments are sampled every 10 m so a taxiway crossing a runway is cut on both sides.
    const dense = [];
    line.points.forEach((point, index) => {
      if (index) {
        const previous = line.points[index - 1], steps = Math.ceil(dist(previous, point) / 10);
        for (let step = 1; step < steps; step++) dense.push(add(previous, mul(sub(point, previous), step / steps)));
      }
      dense.push(point);
    });
    let current = null;
    dense.forEach((point, index) => {
      const runway = runwayAt(point);
      if (runway < 0) {
        if (!current) {
          current = { ...line, points: [], runwayEnds: [null, null] };
          if (index) { current.runwayEnds[0] = runwayAt(dense[index - 1]); current.points.push(crossing(point, dense[index - 1])); }
        }
        current.points.push(point);
      } else if (current) {
        current.runwayEnds[1] = runway;
        current.points.push(crossing(dense[index - 1], point));
        pieces.push(current);
        current = null;
      }
    });
    if (current) pieces.push(current);
  }
  return pieces.filter(piece => lengthOf(piece.points) > 1);
}

function douglasPeucker(points, tolerance) {
  if (points.length < 3) return points;
  const first = points[0], last = points[points.length - 1];
  let index = 0, distance = 0;
  for (let k = 1; k < points.length - 1; k++) {
    const d = distanceToSegment(points[k], first, last);
    if (d > distance) { distance = d; index = k; }
  }
  return distance > tolerance ? [...douglasPeucker(points.slice(0, index + 1), tolerance).slice(0, -1), ...douglasPeucker(points.slice(index), tolerance)] : [first, last];
}

// Simplifies each line but keeps every point that another line also passes through, so junctions stay connected.
export function simplifyLines(lines, tolerance) {
  const uses = new Map();
  lines.forEach((line, index) => new Set(line.points.map(key)).forEach(id => uses.set(id, [...(uses.get(id) || []), index])));
  return lines.map(line => {
    const points = [];
    let start = 0;
    line.points.forEach((point, index) => {
      if (index === 0 || (index < line.points.length - 1 && uses.get(key(point)).length < 2)) return;
      points.push(...douglasPeucker(line.points.slice(start, index + 1), tolerance).slice(points.length ? 1 : 0));
      start = index;
    });
    return { ...line, points };
  });
}

// Replaces rounded corners by the corner itself. A run of short segments between two long ones
// becomes the point where the long ones would meet; a run at the end of a line that joins another
// line (or a runway centreline) is replaced by extending the last long segment onto it.
export function sharpenCorners(lines, runways, { long = 45, reach = 170, minimumAngle = 12 } = {}) {
  const result = lines.map(line => ({ ...line, points: [...line.points] }));
  const moved = new Map();
  const isLong = (points, index) => dist(points[index], points[index + 1]) >= long;

  // Interior corners.
  for (const line of result) {
    for (let guard = 0; guard < 50; guard++) {
      const { points } = line;
      let changed = false;
      for (let i = 1; i < points.length - 2 && !changed; i++) {
        if (!isLong(points, i - 1) || isLong(points, i)) continue;
        let j = i + 1;
        while (j < points.length - 1 && !isLong(points, j)) j++;
        if (j >= points.length - 1) break;
        const hit = lineIntersection(points[i - 1], points[i], points[j], points[j + 1]);
        if (!hit || angleBetween(sub(points[i], points[i - 1]), sub(points[j + 1], points[j])) < minimumAngle) continue;
        if (hit.t < 0.5 || hit.u > 0.5 || dist(hit.point, points[i]) > reach || dist(hit.point, points[j]) > reach) continue;
        for (const point of points.slice(i, j + 1)) moved.set(key(point), hit.point);
        points.splice(i, j - i + 1, hit.point);
        changed = true;
      }
      if (!changed) break;
    }
  }

  // The last straight segment at one end of a line, with the run of short segments after it. On a
  // short link to a runway nothing is long, but the piece that was cut at the runway is straight.
  const endRun = (line, atStart) => {
    const points = atStart ? [...line.points].reverse() : line.points;
    const cutAtFarEnd = line.runwayEnds?.[atStart ? 1 : 0] != null;
    let i = points.length - 1;
    while (i > 0 && dist(points[i - 1], points[i]) < (i === 1 && cutAtFarEnd ? 8 : long)) i--;
    return i > 0 ? { from: points[i - 1], to: points[i], run: points.slice(i), end: points[points.length - 1] } : null;
  };
  // Without a point the run is only removed.
  const replaceRun = (line, atStart, run, point) => {
    if (point) for (const old of run.run) moved.set(key(old), point);
    line.points.splice(atStart ? 0 : line.points.length - run.run.length, run.run.length, ...(point ? [point] : []));
  };
  const accept = (run, hit, target) => hit && hit.t >= 0.5 && dist(hit.point, run.end) <= reach && angleBetween(sub(run.to, run.from), target) >= minimumAngle;

  for (const line of result) {
    for (const atStart of [true, false]) {
      const run = endRun(line, atStart);
      if (!run) continue;
      const runway = line.runwayEnds?.[atStart ? 0 : 1];
      if (runway != null) {
        // Runway ends: a short curve towards the runway is dropped, so joinRunways() carries the last long segment straight on.
        if (run.run.length > 1 && lengthOf(run.run) <= reach) replaceRun(line, atStart, { ...run, run: run.run.slice(1) });
        continue;
      }
      if (run.run.length < 2) continue;
      // The other line this end touches: at one of its ends (an L corner) or along it (a T junction).
      let best = null;
      for (const other of result) {
        if (other === line) continue;
        for (const otherStart of [true, false]) {
          const otherEnd = otherStart ? other.points[0] : other.points[other.points.length - 1];
          if (dist(otherEnd, run.end) > 1) continue;
          const otherRun = endRun(other, otherStart);
          if (otherRun && other.runwayEnds?.[otherStart ? 0 : 1] == null) best = { other, otherStart, otherRun, a: otherRun.from, b: otherRun.to };
        }
        if (best) break;
        // Along the other line: the longest straight piece through the point, which may span a vertex
        // where further taxiways join.
        for (let index = 1; index < other.points.length; index++) {
          if (distanceToSegment(run.end, other.points[index - 1], other.points[index]) > 1) continue;
          let from = index - 1, to = index;
          const straight = (a, b, c) => angleBetween(sub(b, a), sub(c, b)) < 5 && dot(sub(b, a), sub(c, b)) > 0;
          while (from > 0 && straight(other.points[from - 1], other.points[from], other.points[to])) from--;
          while (to < other.points.length - 1 && straight(other.points[from], other.points[to], other.points[to + 1])) to++;
          const span = dist(other.points[from], other.points[to]);
          if (span >= 25 && (!best || span > best.span)) best = { other, a: other.points[from], b: other.points[to], span };
        }
        if (best) break;
      }
      if (!best) continue;
      const hit = lineIntersection(run.from, run.to, best.a, best.b);
      if (!accept(run, hit, sub(best.b, best.a))) continue;
      if (best.otherRun) {
        if (hit.u < 0.5) continue;
        replaceRun(best.other, best.otherStart, { ...best.otherRun, run: best.otherRun.run }, hit.point);
        replaceRun(line, atStart, run, hit.point);
      } else if (hit.u > -0.05 && hit.u < 1.05) replaceRun(line, atStart, run, hit.point);
    }
  }
  // Lines that ended on a replaced point follow it to the new corner.
  for (const line of result) {
    line.points = line.points.map((point, index, all) => (index === 0 || index === all.length - 1) && moved.get(key(point)) ? moved.get(key(point)) : point).filter((point, index, all) => !index || dist(point, all[index - 1]) > 0.5);
  }
  return result.filter(line => line.points.length > 1);
}

// Brings every end that was cut at a runway straight on to the runway centreline.
export function joinRunways(lines, runways, clearance) {
  return lines.map(line => {
    const points = [...line.points];
    for (const atStart of [true, false]) {
      const runway = runways[line.runwayEnds?.[atStart ? 0 : 1]];
      if (!runway || points.length < 2) continue;
      const end = atStart ? points[0] : points[points.length - 1], previous = atStart ? points[1] : points[points.length - 2];
      const [a, b] = runway.ends, hit = lineIntersection(previous, end, a, b);
      const straight = hit && hit.t > 0 && angleBetween(sub(end, previous), sub(b, a)) >= 15 && dist(hit.point, end) <= clearance * 4 && hit.u > -0.02 && hit.u < 1.02;
      const target = straight ? hit.point : nearestOnSegment(end, a, b);
      if (atStart) points.unshift(target); else points.push(target);
    }
    return { ...line, points };
  });
}

// Loose ends: a short curve left at the end of a line (it led to a junction through a way that is not
// drawn) is removed, and the line is carried straight on to the line or runway just ahead of it.
export function tidyEnds(lines, runways, { long = 45, hook = 90, reach = 85 } = {}) {
  const result = lines.map(line => ({ ...line, points: [...line.points] }));
  const targets = line => [...result.filter(other => other !== line).flatMap(other => other.points.slice(1).map((end, index) => [other.points[index], end])), ...runways.map(runway => runway.ends)];
  for (const line of result) {
    for (const atStart of [true, false]) {
      const points = atStart ? [...line.points].reverse() : [...line.points];
      const others = targets(line);
      if (others.some(([a, b]) => distanceToSegment(points[points.length - 1], a, b) < 1.5)) continue;
      let i = points.length - 1;
      while (i > 0 && dist(points[i - 1], points[i]) < long) i--;
      const hooked = i > 0 && i < points.length - 1 && lengthOf(points.slice(i)) <= hook;
      if (hooked) points.length = i + 1;
      const tip = points[points.length - 1], ahead = add(tip, unit(sub(tip, points[points.length - 2])));
      let best = null;
      for (const [a, b] of others) {
        const hit = lineIntersection(tip, ahead, a, b);
        if (hit && hit.t > 0 && hit.t <= (hooked ? reach : 20) && hit.u >= 0 && hit.u <= 1 && (!best || hit.t < best.t)) best = hit;
      }
      if (best) points.push(best.point);
      line.points = atStart ? points.reverse() : points;
    }
  }
  return result;
}

// The linear map from local metres to schematic axes (x right, y up). `up` and `right` are runway
// directions that should run vertically and horizontally; with only one given it is a rotation.
export function orientation(up, right) {
  if (!up && !right) return { map: point => point, north: 0 };
  const vertical = up ? unit(up) : [-unit(right)[1], unit(right)[0]];
  const horizontal = right ? unit(right) : [vertical[1], -vertical[0]];
  const determinant = cross(horizontal, vertical);
  const map = ([x, y]) => [(vertical[1] * x - vertical[0] * y) / determinant, (-horizontal[1] * x + horizontal[0] * y) / determinant];
  const [nx, ny] = map([0, 1]);
  return { map, north: Math.atan2(nx, ny) * 180 / Math.PI };
}

const TEXT_WIDTH = 0.62;
const labelBox = (text, size, [x, y]) => { const width = Math.max(text.length * TEXT_WIDTH * size, size * 0.7), height = size; return [x - width / 2, y - height / 2, x + width / 2, y + height / 2]; };
const boxesOverlap = (a, b, margin = 0) => a[0] < b[2] + margin && a[2] > b[0] - margin && a[1] < b[3] + margin && a[3] > b[1] - margin;
// Whether segment (a, b) passes through the box (Liang–Barsky).
function segmentInBox(a, b, box) {
  let t0 = 0, t1 = 1;
  const d = sub(b, a);
  for (const [p, q] of [[-d[0], a[0] - box[0]], [d[0], box[2] - a[0]], [-d[1], a[1] - box[1]], [d[1], box[3] - a[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

// Fits the schematic into a frame `width` units wide and places the labels. Input is in schematic
// axes (x right, y up, metres); the result is in frame units with y down.
export function layout({ lines, runways, places = [], north = 0 }, { width = 400, maxHeight = 640, minHeight = 190, padding = [34, 18, 18, 18], labelSize = 6.4, runwayLabelSize = 8.5, runwayStroke = 4.6 } = {}) {
  const [top, right, bottom, left] = padding;
  // Runway designators sit beyond the runway ends, so they count towards the extent.
  const points = [...lines.flatMap(line => line.points), ...runways.flatMap(runway => runway.ends), ...places.map(place => place.point)];
  const fit = scale => {
    const reach = (runwayLabelSize * 1.9) / scale;
    const all = [...points, ...runways.flatMap(({ ends: [a, b] }) => { const d = unit(sub(b, a)); return [sub(a, mul(d, reach)), add(b, mul(d, reach))]; })];
    return { minX: Math.min(...all.map(p => p[0])), maxX: Math.max(...all.map(p => p[0])), minY: Math.min(...all.map(p => p[1])), maxY: Math.max(...all.map(p => p[1])) };
  };
  let scale = 0.1, bounds = fit(scale);
  for (let pass = 0; pass < 6; pass++) {
    scale = Math.min((width - left - right) / (bounds.maxX - bounds.minX), (maxHeight - top - bottom) / (bounds.maxY - bounds.minY));
    bounds = fit(scale);
  }
  const height = Math.round(Math.max(minHeight, (bounds.maxY - bounds.minY) * scale + top + bottom));
  const offsetX = left + (width - left - right - (bounds.maxX - bounds.minX) * scale) / 2;
  const offsetY = top + (height - top - bottom - (bounds.maxY - bounds.minY) * scale) / 2;
  const project = ([x, y]) => [offsetX + (x - bounds.minX) * scale, offsetY + (bounds.maxY - y) * scale];

  const taxiways = lines.map(line => ({ ...line, points: line.points.map(project) }));
  const strips = runways.map(runway => ({ ...runway, ends: runway.ends.map(project) }));
  const segments = taxiways.flatMap(line => line.points.slice(1).map((end, index) => ({ name: line.name, a: line.points[index], b: end })));
  const placed = [];
  const labels = [];

  // Runway designators go beyond the runway end, or beside it when taxiways or another runway are in the way there.
  for (const strip of strips) {
    const [a, b] = strip.ends, d = unit(sub(b, a)), normal = [-d[1], d[0]];
    strip.designators.forEach((text, index) => {
      const size = labelBox(text, runwayLabelSize, [0, 0]), end = index ? b : a, outward = index ? d : mul(d, -1);
      // Far enough out that the text box clears the runway bar whatever its direction.
      const clear = direction => (Math.abs(direction[0]) * (size[2] - size[0]) + Math.abs(direction[1]) * (size[3] - size[1])) / 2 + runwayStroke / 2 + 1.5;
      const beside = side => add(sub(end, mul(outward, (Math.abs(d[0]) * (size[2] - size[0]) + Math.abs(d[1]) * (size[3] - size[1])) / 2)), mul(normal, side * clear(normal)));
      const options = [{ at: add(end, mul(outward, clear(d))), penalty: 0 }, { at: beside(1), penalty: 1.5 }, { at: beside(-1), penalty: 1.5 }].map(option => {
        const box = labelBox(text, runwayLabelSize, option.at), padded = [box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1];
        const crowd = segments.filter(segment => segmentInBox(segment.a, segment.b, padded)).length * 2 + strips.filter(other => segmentInBox(other.ends[0], other.ends[1], [padded[0] - runwayStroke / 2, padded[1] - runwayStroke / 2, padded[2] + runwayStroke / 2, padded[3] + runwayStroke / 2])).length * 6 + placed.filter(other => boxesOverlap(box, other, 1)).length * 10;
        return { ...option, box, cost: option.penalty + crowd + (box[0] < 2 || box[1] < 2 || box[2] > width - 2 || box[3] > height - 2 ? 50 : 0) };
      });
      const best = options.reduce((first, second) => second.cost < first.cost ? second : first);
      placed.push(best.box);
      labels.push({ text, kind: 'runway', x: best.at[0], y: best.at[1] });
    });
  }
  // The Official ADC button covers the top right corner of the panel; the north arrow takes the emptiest other corner.
  const reserved = [[width - 78, 0, width, 26]];
  const corners = [[16, 20], [16, height - 20], [width - 16, height - 20]];
  const crowd = corner => segments.filter(({ a, b }) => distanceToSegment(corner, a, b) < 30).length + strips.filter(({ ends }) => distanceToSegment(corner, ends[0], ends[1]) < 34).length * 5 + placed.filter(box => boxesOverlap(box, [corner[0] - 12, corner[1] - 16, corner[0] + 12, corner[1] + 16])).length * 5;
  const northAt = corners.reduce((best, corner) => crowd(corner) < crowd(best) ? corner : best);
  reserved.push([northAt[0] - 9, northAt[1] - 14, northAt[0] + 9, northAt[1] + 14]);

  // Aprons and stands are named at their position, shifted a little when lines run through it.
  for (const place of places) {
    const anchor = project(place.point);
    const options = [[0, 0], [0, -7], [0, 7], [-10, 0], [10, 0], [-10, -7], [10, -7], [-10, 7], [10, 7], [0, -13], [0, 13], [-18, 0], [18, 0]].map(shift => {
      const at = add(anchor, shift), box = labelBox(place.text, labelSize, at), padded = [box[0] - 0.8, box[1] - 0.8, box[2] + 0.8, box[3] + 0.8];
      const crowd = segments.filter(segment => segmentInBox(segment.a, segment.b, padded)).length * 3 + strips.filter(strip => segmentInBox(strip.ends[0], strip.ends[1], [padded[0] - runwayStroke / 2, padded[1] - runwayStroke / 2, padded[2] + runwayStroke / 2, padded[3] + runwayStroke / 2])).length * 12 + [...placed, ...reserved].filter(other => boxesOverlap(box, other, 0.6)).length * 20;
      return { at, box, cost: crowd + Math.hypot(shift[0], shift[1]) * 0.08 + (box[0] < 2 || box[1] < 2 || box[2] > width - 2 || box[3] > height - 2 ? 100 : 0) };
    });
    const best = options.reduce((first, second) => second.cost < first.cost ? second : first);
    placed.push(best.box);
    labels.push({ text: place.text, kind: 'place', x: best.at[0], y: best.at[1] });
  }

  // Candidate positions beside each segment; the cheapest one that stays clear wins.
  const cost = (box, name, segmentLength) => {
    if (box[0] < 2 || box[1] < 2 || box[2] > width - 2 || box[3] > height - 2) return Infinity;
    let total = -Math.min(segmentLength, 40) / 40;
    const padded = [box[0] - 0.8, box[1] - 0.8, box[2] + 0.8, box[3] + 0.8];
    for (const segment of segments) if (segmentInBox(segment.a, segment.b, padded)) total += segment.name === name ? 3 : 4;
    for (const strip of strips) if (segmentInBox(strip.ends[0], strip.ends[1], [box[0] - runwayStroke / 2 - 0.6, box[1] - runwayStroke / 2 - 0.6, box[2] + runwayStroke / 2 + 0.6, box[3] + runwayStroke / 2 + 0.6])) total += 12;
    for (const other of placed) if (boxesOverlap(box, other, 0.6)) total += 20;
    for (const zone of reserved) if (boxesOverlap(box, zone)) total += 30;
    return total;
  };
  const names = [...new Set(taxiways.map(line => line.name))].map(name => ({ name, lines: taxiways.filter(line => line.name === name) })).map(entry => ({ ...entry, length: entry.lines.reduce((sum, line) => sum + lengthOf(line.points), 0) })).sort((a, b) => a.length - b.length);
  for (const { name, lines: own } of names) {
    const mine = [];
    const candidates = [];
    for (const line of own) {
      for (let index = 1; index < line.points.length; index++) {
        const a = line.points[index - 1], b = line.points[index], length = dist(a, b);
        if (length < 2) continue;
        const d = unit(sub(b, a)), normal = [-d[1], d[0]], box = labelBox(name, labelSize, [0, 0]);
        const clear = (Math.abs(normal[0]) * (box[2] - box[0]) + Math.abs(normal[1]) * (box[3] - box[1])) / 2 + 1.7;
        for (const t of length > 36 ? [0.5, 0.25, 0.75, 0.38, 0.62] : length > 14 ? [0.5, 0.3, 0.7] : [0.5]) {
          // Beside the line, or a little further out when that is taken.
          for (const side of [1, -1, 1.9, -1.9]) candidates.push({ at: add(add(a, mul(sub(b, a), t)), mul(normal, clear * side)), line, length, t, far: Math.abs(side) > 1 });
        }
      }
    }
    // One label per stretch: separate parts of a taxiway, and very long taxiways, are named again.
    for (const line of [...own].sort((a, b) => lengthOf(b.points) - lengthOf(a.points))) {
      const total = lengthOf(line.points);
      const wanted = mine.some(label => distanceToLine(label, line.points) < 70) ? 0 : total > 230 ? 2 : 1;
      for (let count = 0; count < wanted; count++) {
        // Costed now rather than up front, so labels already placed count.
        const options = candidates.filter(candidate => candidate.line === line && mine.every(label => dist(label, candidate.at) > 110)).map(candidate => ({ ...candidate, cost: cost(labelBox(name, labelSize, candidate.at), name, candidate.length) + Math.abs(candidate.t - 0.5) * 0.6 + (candidate.far ? 1.5 : 0) })).filter(candidate => Number.isFinite(candidate.cost));
        if (!options.length) break;
        const best = options.reduce((a, b) => b.cost < a.cost ? b : a);
        mine.push(best.at);
        placed.push(labelBox(name, labelSize, best.at));
        labels.push({ text: name, kind: 'taxiway', x: best.at[0], y: best.at[1], style: line.style });
      }
    }
  }
  return { width, height, scale, north: { x: northAt[0], y: northAt[1], angle: north }, runways: strips, taxiways, labels };
}
