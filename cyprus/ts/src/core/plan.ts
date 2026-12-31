// ts/src/core/plan.ts: core/plan, implemented. Its contract: api/core/plan.d.ts.
//
// In sections: the sizes and the inks; the pieces; the drawer; the outline of a figure; the
// module.

import type { Polygon, Rect, Vec2 } from '../../api/core/geometry.js';
import type {
  Door, Label, PlanColour, PlanDrawer, PlanRoom, PlanSheet, PlanSize, Plans, Section, Seen, Side
} from '../../api/core/plan.js';

/* ================= THE SIZES AND THE INKS ================= */

const SIZE: PlanSize = {
  gap: 4200, margin: 2000, side: 2400, head: 600, foot: 1400,
  hatch: 80, title: 340, titleAt: 200,
  line: { cut: 14, over: 12, dash: '70 50', clear: '100 80', window: '60 50', hole: '60 60',
    border: '160 50 20 50', thin: 10, label: 8, seen: 6, dot: '0 30', dotWidth: 10, along: 50 },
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

  function seen(things: readonly Seen[], height: number): string {
    const under = things.filter(thing => thing.bottom < height)
      .sort((a, b) => a.top - b.top);
    const over = things.filter(thing => thing.bottom >= height);
    const figure = (pieces: readonly Polygon[]): string => pieces.map(piece =>
      `<polygon points="${points(piece)}" fill="${FIGURE}" stroke="none"/>`).join('')
      + outline(pieces).map(([a, b]) =>
        line(a, b, `stroke="${SEEN}" stroke-width="${S.line.seen}"`)).join('');
    /* the lines under the cut: an over line along one of them is left out there */
    const shown = under.flatMap(thing => (thing.pieces ? outline(thing.pieces)
      : edges(thing.polygon)));
    const hidden = (thing: Seen): string => {
      const style = thing.fine
        ? `stroke="${OVER}" stroke-width="${S.line.dotWidth}" stroke-linecap="round"`
          + ` stroke-dasharray="${S.line.dot}"`
        : `stroke="${OVER}" stroke-width="${S.line.seen}" stroke-dasharray="${S.line.dash}"`;
      return edges(thing.polygon).flatMap(edge => apart(edge, shown, S.line.along))
        .map(([a, b]) => line(a, b, style)).join('');
    };
    return under.map(thing => (thing.pieces ? figure(thing.pieces)
      : `<polygon points="${points(thing.polygon)}" fill="${thing.glass ? 'none' : FIGURE}"`
        + ` stroke="${thing.glass ? GLASS : SEEN}" stroke-width="${S.line.seen}"/>`)).join('')
      + over.map(hidden).join('');
  }

  const doors = (list: readonly Door[]): string => list.map(door => {
    const r = Math.hypot(door.free[0] - door.hinge[0], door.free[1] - door.hinge[1]);
    return `<polygon points="${points(door.leaf)}" fill="#fff" stroke="#5f6a66"`
      + ` stroke-width="${S.line.thin}"/><path d="M ${r1(door.free[0])},${r1(door.free[1])}`
      + ` A ${r1(r)} ${r1(r)} 0 0 ${door.sweep} ${r1(door.open[0])},${r1(door.open[1])}"`
      + ` fill="none" stroke="${OVER}" stroke-width="${S.line.thin}"`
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

  const borders = (lines: readonly (readonly [Vec2, Vec2])[]): string => lines.map(([a, b]) =>
    line(a, b, `stroke="${OVER}" stroke-width="${S.line.thin}"`
      + ` stroke-dasharray="${S.line.border}"`)).join('');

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

  return { size: S, rect, line, text, floorArea, cut, seen, doors, labels, rooms, borders, chain,
    sheets };
}

/* ================= THE OUTLINE OF A FIGURE ================= */

/** the outline of rectangles (pieces of a figure, axis-aligned): the edges of the grid's cells
    between covered and not, each a segment */
/** a polygon's sides */
function edges(polygon: Polygon): readonly (readonly [Vec2, Vec2])[] {
  return polygon.map((point, i): readonly [Vec2, Vec2] =>
    [point, polygon[(i + 1) % polygon.length] ?? point]);
}

/** what is left of a line where it does not run along any of the lines, nearer than near:
    parallel to it, its distance from it under near; the parts of it beside them taken out */
function apart(edge: readonly [Vec2, Vec2], lines: readonly (readonly [Vec2, Vec2])[],
  near: number): readonly (readonly [Vec2, Vec2])[] {
  const [a, b] = edge;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length < 1e-6) return [];
  const u: Vec2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const along = (p: Vec2): number => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
  const across = (p: Vec2): number => (p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0];
  const out: (readonly [number, number])[] = [];
  for (const [c, d] of lines) {
    const dc = across(c);
    const dd = across(d);
    if (Math.abs(dc) >= near || Math.abs(dd) >= near || Math.abs(dc - dd) > 1e-3 * length) continue;
    const [t0, t1] = [along(c), along(d)].sort((p, q) => p - q);
    if (t0 !== undefined && t1 !== undefined && t1 > 0 && t0 < length) {
      out.push([Math.max(0, t0), Math.min(length, t1)]);
    }
  }
  out.sort((p, q) => p[0] - q[0]);
  const kept: (readonly [Vec2, Vec2])[] = [];
  let from = 0;
  const at = (t: number): Vec2 => [a[0] + u[0] * t, a[1] + u[1] * t];
  for (const [t0, t1] of out) {
    if (t0 > from + 1) kept.push([at(from), at(t0)]);
    from = Math.max(from, t1);
  }
  if (length > from + 1) kept.push([at(from), at(length)]);
  return kept;
}

function outline(pieces: readonly Polygon[]): readonly (readonly [Vec2, Vec2])[] {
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
  const segments: (readonly [Vec2, Vec2])[] = [];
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

/* ================= THE MODULE ================= */

export const plans: Plans = { drawer };
