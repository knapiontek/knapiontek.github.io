// ts/src/core/plan.ts: core/plan, implemented. Its contract: api/core/plan.d.ts.
//
// In sections: the sizes and the inks; the pieces; the drawer; the outline of a figure; a dashed
// path off the solid lines; the module.

import type { Polygon, Rect, Vec2 } from '../../api/core/geometry.js';
import type {
  Door, Label, PlanColour, PlanDrawer, PlanRoom, PlanSheet, PlanSize, Plans, Section, Seen,
  Segment, Side
} from '../../api/core/plan.js';

/* ================= THE SIZES AND THE INKS ================= */

const SIZE: PlanSize = {
  gap: 4200, margin: 2000, side: 2400, head: 600, foot: 1400,
  hatch: 80, title: 340, titleAt: 200,
  line: { cut: 14, over: 12, dash: '70 50', clear: '100 80', window: '60 50', hole: '60 60',
    border: '160 50 20 50', thin: 10, label: 8, seen: 6, dot: 10, dashed: 0.75 },
  clear: { font: 180, inset: 60, down: 260 },
  /* fits labels of five digits (6000/3460) */
  label: { push: 450, r: 240, font: 130, bar: 200, up: 40, down: 130 },
  room: { number: 220, name: 150, area: 140, up: 60, nameDown: 180, areaDown: 360 },
  /* chains of dimensions: rows outside the drawing */
  dim: { off: 900, row: 650, font: 150, text: 60, tick: 70, over: 120, small: 260 }
};
const INK = '#1f2523';
const FLOOR_FILL = '#f4f1ea';
const SEEN = '#7b827e';
const OVER = '#8a8d88';
const GLASS = '#6f97ad';
const FIGURE = '#fbfaf7';

/* ================= THE PIECES ================= */

const r1 = (value: number): number => Math.round(value * 10) / 10;
const points = (polygon: Polygon): string => polygon.map(p => `${r1(p[0])},${r1(p[1])}`).join(' ');
const escaped = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const areaOf = (rect: Rect): number => (rect.x[1] - rect.x[0]) * (rect.y[1] - rect.y[0]);
/** an area as the plan writes it: to 0.01, the number's groups */
const m2 = (value: number): string => value.toLocaleString('en-GB',
  { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const rect = (q: Rect, attributes: string): string => `<rect x="${r1(q.x[0])}" y="${r1(q.y[0])}"`
  + ` width="${r1(q.x[1] - q.x[0])}" height="${r1(q.y[1] - q.y[0])}" ${attributes}/>`;
const line = (a: Vec2, b: Vec2, attributes: string): string => `<line x1="${r1(a[0])}"`
  + ` y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" ${attributes}/>`;
const text = (at: Vec2, content: string, attributes: string): string =>
  `<text x="${r1(at[0])}" y="${r1(at[1])}" ${attributes}>${escaped(content)}</text>`;
const polyline = (run: Polygon, attributes: string): string =>
  `<polyline points="${points(run)}" fill="none" ${attributes}/>`;
/** a polygon's edges */
const edgesOf = (polygon: Polygon): readonly Segment[] => polygon.map((p, i): Segment =>
  [p, polygon[(i + 1) % polygon.length] ?? p]);
const lengthOf = (run: Polygon): number => run.reduce((sum, p, i) => {
  const q = run[i + 1];
  return q ? sum + Math.hypot(q[0] - p[0], q[1] - p[1]) : sum;
}, 0);

/* ================= THE DRAWER ================= */

function drawer(materials: ReadonlyMap<string, PlanColour>): PlanDrawer {
  const S = SIZE;
  const fill = (key: string): string => {
    const material = materials.get(key);
    return material?.hatch ? `url(#hatch-${key})` : material?.plan ?? material?.color ?? '#bbbbbb';
  };
  const hatches = (): string => [...materials].flatMap(([key, material]) => (material.hatch ? [
    `<pattern id="hatch-${key}" width="${S.hatch}" height="${S.hatch}"`
    + ` patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${S.hatch}"`
    + ` height="${S.hatch}" fill="${material.hatch[0]}"/><line x1="0" y1="0" x2="0"`
    + ` y2="${S.hatch}" stroke="${material.hatch[1]}" stroke-width="${S.line.cut}"/></pattern>`]
    : [])).join('');

  const floorArea = (rects: readonly Rect[]): string =>
    rects.map(q => rect(q, `fill="${FLOOR_FILL}"`)).join('');
  const cut = (sections: readonly Section[]): string => sections.map(section =>
    `<polygon points="${points(section.polygon)}" fill="${fill(section.material)}"/>`).join('');

  const under = (things: readonly Seen[], height: number): readonly Seen[] => things
    .filter(thing => thing.bottom < height).sort((a, b) => a.top - b.top);
  const solid = (sections: readonly Section[], things: readonly Seen[], height: number,
    polygons: readonly Polygon[]): readonly Segment[] => [
    ...sections.flatMap(section => edgesOf(section.polygon)),
    ...under(things, height).flatMap(thing => (thing.pieces ? outline(thing.pieces)
      : edgesOf(thing.polygon))),
    ...polygons.flatMap(edgesOf)];
  /* a dashed path: whole, a polygon; cut by the solid lines, its runs */
  function dashed(path: Polygon, closed: boolean, attributes: string,
    lines: readonly Segment[]): string {
    const apart = runs(path, closed, lines);
    return apart === undefined
      ? (closed ? `<polygon points="${points(path)}" fill="none" ${attributes}/>`
        : polyline(path, attributes))
      : apart.map(run => polyline(run, attributes)).join('');
  }

  function seen(things: readonly Seen[], height: number, lines: readonly Segment[]): string {
    const over = things.filter(thing => thing.bottom >= height);
    const figure = (pieces: readonly Polygon[]): string => pieces.map(piece =>
      `<polygon points="${points(piece)}" fill="${FIGURE}" stroke="none"/>`).join('')
      + outline(pieces).map(([a, b]) =>
        line(a, b, `stroke="${SEEN}" stroke-width="${S.line.seen}"`)).join('');
    /* a fine one dotted: along each run as many dots as fit whole, a dot and a gap alike */
    const dotted = (run: Polygon, closed: boolean): string => {
      const along = lengthOf(closed ? [...run, ...run.slice(0, 1)] : run);
      const dots = Math.max(closed ? 2 : 1, Math.round(along / (2 * S.line.dot)));
      const style = `stroke="${OVER}" stroke-width="${S.line.dot * S.line.dashed}"`
        + ` pathLength="${2 * dots}" stroke-dasharray="1 1"`;
      return closed ? `<polygon points="${points(run)}" fill="none" ${style}/>`
        : polyline(run, style);
    };
    const hidden = (thing: Seen): string => {
      if (!thing.fine) {
        return dashed(thing.polygon, true, `stroke="${OVER}" stroke-width=`
          + `"${S.line.seen * S.line.dashed}" stroke-dasharray="${S.line.dash}"`, lines);
      }
      const apart = runs(thing.polygon, true, lines);
      return apart === undefined ? dotted(thing.polygon, true)
        : apart.map(run => dotted(run, false)).join('');
    };
    return under(things, height).map(thing => (thing.pieces ? figure(thing.pieces)
      : `<polygon points="${points(thing.polygon)}" fill="${thing.glass ? 'none' : FIGURE}"`
        + ` stroke="${thing.glass ? GLASS : SEEN}" stroke-width="${S.line.seen}"/>`)).join('')
      + over.map(hidden).join('');
  }

  const doors = (list: readonly Door[]): string => list.map(door => {
    const r = Math.hypot(door.free[0] - door.hinge[0], door.free[1] - door.hinge[1]);
    return `<polygon points="${points(door.leaf)}" fill="#fff" stroke="#5f6a66"`
      + ` stroke-width="${S.line.thin}"/><path d="M ${r1(door.free[0])},${r1(door.free[1])}`
      + ` A ${r1(r)} ${r1(r)} 0 0 ${door.sweep} ${r1(door.open[0])},${r1(door.open[1])}"`
      + ` fill="none" stroke="${OVER}" stroke-width="${S.line.thin * S.line.dashed}"`
      + ` stroke-dasharray="${S.line.dash}"/>`;
  }).join('');

  function labels(list: readonly Label[]): string {
    const B = S.label;
    return list.map(label => {
      const u = label.at[0] + (label.push?.[0] ?? 0) * B.push;
      const v = label.at[1] + (label.push?.[1] ?? 0) * B.push;
      const [width = '', height = ''] = label.text.split('/');
      return `<g font-size="${B.font}" text-anchor="middle" fill="${INK}"><circle cx="${r1(u)}"`
        + ` cy="${r1(v)}" r="${B.r}" fill="#fff" stroke="${INK}" stroke-width="${S.line.thin}"/>`
        + line([u - B.bar, v], [u + B.bar, v], `stroke="${INK}" stroke-width="${S.line.label}"`)
        + text([u, v - B.up], width, '') + text([u, v + B.down], height, '') + '</g>';
    }).join('');
  }

  const rooms = (list: readonly PlanRoom[]): string => list.map(room => {
    const R = S.room;
    const [first] = room.rects;
    if (first === undefined) return '';
    const q = room.rects.reduce((most, each) => (areaOf(each) > areaOf(most) ? each : most), first);
    const u = (q.x[0] + q.x[1]) / 2;
    const v = (q.y[0] + q.y[1]) / 2;
    const area = room.area ?? room.rects.reduce((sum, each) => sum + areaOf(each), 0) / 1e6;
    return text([u, v - R.up], room.number === undefined ? '' : String(room.number),
      `text-anchor="middle" font-size="${R.number}" font-weight="700" fill="#9a6a2f"`)
      + text([u, v + R.nameDown], room.name,
        `text-anchor="middle" font-size="${R.name}" fill="${INK}"`)
      + text([u, v + R.areaDown], `${m2(area)} m²`,
        `text-anchor="middle" font-size="${R.area}" fill="#5f6a66"`);
  }).join('');

  const borders = (list: readonly Segment[], lines: readonly Segment[]): string =>
    list.map(([a, b]) => {
      const attributes = `stroke="${OVER}" stroke-width="${S.line.thin * S.line.dashed}"`
        + ` stroke-dasharray="${S.line.border}"`;
      const apart = runs([a, b], false, lines);
      return apart === undefined ? line(a, b, attributes)
        : apart.map(run => polyline(run, attributes)).join('');
    }).join('');

  function chain(box: Rect, side: Side, row: number, along: readonly number[]): string {
    const D = S.dim;
    const ps = [...new Set(along.map(Math.round))].sort((a, b) => a - b);
    const low = ps[0];
    const high = ps[ps.length - 1];
    if (low === undefined || high === undefined || ps.length < 2) return '';
    const across = side === 'top' || side === 'bottom';
    const out = side === 'top' || side === 'left' ? -1 : 1;
    const edge = { top: box.y[0], bottom: box.y[1], left: box.x[0], right: box.x[1] }[side];
    const d = edge + out * (D.off + row * D.row);
    /* along the chain, across it */
    const at = (s: number, t: number): Vec2 => (across ? [s, t] : [t, s]);
    let drawn = line(at(low - D.over, d), at(high + D.over, d), '');
    for (const p of ps) {
      drawn += line(at(p, d - out * D.over), at(p, d + out * D.over), '');
      const [cu, cv] = at(p, d);
      drawn += line([cu - D.tick, cv + D.tick], [cu + D.tick, cv - D.tick],
        `stroke-width="${S.line.cut}"`);
    }
    ps.forEach((p, i) => {
      const next = ps[i + 1];
      if (next === undefined) return;
      const length = next - p;
      const [tu, tv] = at((p + next) / 2, d - D.text);
      const size = length < D.small ? D.font * 0.75 : D.font;
      drawn += text([tu, tv], String(length), `text-anchor="middle" font-size="${size}"`
        + ` stroke="none"${across ? '' : ` transform="rotate(-90 ${r1(tu)} ${r1(tv)})"`}`);
    });
    return `<g stroke="${INK}" stroke-width="${S.line.thin}" fill="${INK}">${drawn}</g>`;
  }

  function sheets(list: readonly PlanSheet[]): string {
    let at = 0;
    const shift = list.map(sheet => {
      const width = sheet.extent.x[1] - sheet.extent.x[0];
      const slot = Math.max(width, Math.ceil(sheet.title.length * S.title * 0.56 / 100) * 100);
      const x = at + (slot - width) / 2 - sheet.extent.x[0];
      at += slot + S.gap;
      return x;
    });
    const top = Math.min(...list.map(sheet => sheet.extent.y[0])) - S.margin;
    const bottom = Math.max(...list.map(sheet => sheet.extent.y[1])) + S.margin;
    const width = at - S.gap + 2 * S.side;
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-S.side} ${top - S.head}`
      + ` ${width} ${bottom - top + S.foot}" font-family="Barlow, Arial, sans-serif"><defs>`
      + `${hatches()}</defs><rect x="${-S.side}" y="${top - S.head}" width="100%" height="100%"`
      + ' fill="#fff"/>';
    list.forEach((sheet, i) => {
      svg += `<g transform="translate(${r1(shift[i] ?? 0)} 0)">`
        + text([(sheet.extent.x[0] + sheet.extent.x[1]) / 2, top - S.titleAt], sheet.title,
          `text-anchor="middle" font-size="${S.title}" font-weight="700" fill="${INK}"`)
        + sheet.drawing + '</g>';
    });
    return `${svg}</svg>`;
  }

  return { size: S, rect, line, text, floorArea, cut, solid, seen, dashed, doors, labels, rooms,
    borders, chain, sheets };
}

/* ================= THE OUTLINE OF A FIGURE ================= */

/** the outline of rectangles (pieces of a figure, axis-aligned): the edges of the grid's cells
    between covered and not, each a segment */
function outline(pieces: readonly Polygon[]): readonly Segment[] {
  const boxes = pieces.map((piece): Rect => {
    const us = piece.map(p => p[0]);
    const vs = piece.map(p => p[1]);
    return { x: [Math.min(...us), Math.max(...us)], y: [Math.min(...vs), Math.max(...vs)] };
  });
  const lines = (pick: (box: Rect) => readonly number[]): readonly number[] =>
    [...new Set(boxes.flatMap(pick).map(r1))].sort((a, b) => a - b);
  const U = lines(box => box.x);
  const V = lines(box => box.y);
  const on = (i: number, j: number): boolean => {
    const [u0, u1, v0, v1] = [U[i], U[i + 1], V[j], V[j + 1]];
    return u0 !== undefined && u1 !== undefined && v0 !== undefined && v1 !== undefined
      && boxes.some(box => box.x[0] <= u0 + 0.05 && box.x[1] >= u1 - 0.05
        && box.y[0] <= v0 + 0.05 && box.y[1] >= v1 - 0.05);
  };
  const segments: Segment[] = [];
  U.forEach((u, i) => V.forEach((v, j) => {
    const next = V[j + 1];
    if (next !== undefined && on(i - 1, j) !== on(i, j)) segments.push([[u, v], [u, next]]);
  }));
  V.forEach((v, j) => U.forEach((u, i) => {
    const next = U[i + 1];
    if (next !== undefined && on(i, j - 1) !== on(i, j)) segments.push([[u, v], [next, v]]);
  }));
  return segments;
}

/* ================= A DASHED PATH OFF THE SOLID LINES ================= */

/** on a solid line: to 2 mm */
const ON = 2;
const near = (p: Vec2, q: Vec2): boolean => Math.hypot(q[0] - p[0], q[1] - p[1]) <= ON;

/** a dashed path's runs where no solid line lies on it (each edge less the stretches a solid
    line on its line covers; runs shorter than ON dropped); none taken off: undefined */
function runs(path: Polygon, closed: boolean, solid: readonly Segment[]): readonly Polygon[]
  | undefined {
  let taken = false;
  const pieces = path.flatMap((a, i): Segment[] => {
    const b = path[i + 1] ?? (closed ? path[0] : undefined);
    if (b === undefined) return [];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length <= 0) return [];
    const d: Vec2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const along = (p: Vec2): number => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1];
    const off = (p: Vec2): number => Math.abs((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]);
    const at = (t: number): Vec2 => [a[0] + d[0] * t, a[1] + d[1] * t];
    const covered = solid.filter(([p, q]) => off(p) <= ON && off(q) <= ON)
      .map(([p, q]): Vec2 => [Math.max(0, Math.min(along(p), along(q))),
        Math.min(length, Math.max(along(p), along(q)))])
      .filter(([s, t]) => t > s).sort((x, y) => x[0] - y[0]);
    if (!covered.length) return [[a, b]];
    taken = true;
    const kept: Segment[] = [];
    let from = 0;
    for (const [s, t] of covered) {
      if (s - from > ON) kept.push([at(from), at(s)]);
      from = Math.max(from, t);
    }
    if (length - from > ON) kept.push([at(from), b]);
    return kept;
  });
  if (!taken) return undefined;
  const out: Vec2[][] = [];
  for (const [p, q] of pieces) {
    const last = out[out.length - 1];
    const end = last?.[last.length - 1];
    if (last && end && near(end, p)) last.push(q);
    else out.push([p, q]);
  }
  /* closed: the last run goes on into the first */
  const first = out[0];
  const last = out[out.length - 1];
  const end = last?.[last.length - 1];
  const start = first?.[0];
  if (closed && out.length > 1 && first && last && end && start && near(end, start)) {
    out[0] = [...last, ...first.slice(1)];
    out.pop();
  }
  return out;
}

/* ================= THE MODULE ================= */

export const plans: Plans = { drawer };
