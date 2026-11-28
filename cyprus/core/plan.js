// @ts-check
// core/plan.js: a 2D plan as SVG, in mm, in the plan's own coordinates (u to the right, v down): what a cut meets filled
// with its material's plan colour or hatch; what lies under the cut seen from above (the higher over the lower), what lies
// over it dashed; doors open with their swing; the openings' labels; the rooms' names, numbers and areas; where two rooms
// meet with no wall; chains of dimensions; sheets side by side, each with its title. Knows no project and no hierarchy: a
// view (view2d.js) hands it plan coordinates.

import { rectArea } from './geometry.js';

/** @typedef {number[]} UV  [u, v] mm */
/** @typedef {number[]} Rect  [u0, u1, v0, v1] */
/** @typedef {{ poly: UV[], material: string }} Section  what the cut meets */
/** @typedef {{ poly: UV[], bottom: number, top: number, glass?: boolean, pieces?: { poly: UV[] }[] }} Seen  a thing seen from above; pieces: a figure of rectangles (a worktop) drawn as one, no joints */
/** @typedef {{ at: UV, push?: UV, text: string }} Label  an opening's label 'width/height', pushed out of its wall */
/** @typedef {{ rects: Rect[], number?: string | number, name: string, area?: number }} PlanRoom  area m² (none: its rectangles') */
/** @typedef {{ leaf: UV[], hinge: UV, free: UV, open: UV, sweep: 0 | 1 }} Door  a door drawn open: its leaf, its swing from the free edge closed to open */
/** @typedef {'top' | 'bottom' | 'left' | 'right'} Side  a side of the drawing */
/** @typedef {{ extent: Rect, title: string, draw: () => string }} Sheet  extent: what it draws, in plan mm */

export const PLAN_SIZE = {
  gap: 4200, margin: 2000, side: 2400, head: 600, foot: 1400,          // between the sheets, around them
  hatch: 80, title: 340, titleAt: 200,
  line: { cut: 14, over: 12, dash: '70 50', clear: '100 80', window: '60 50', hole: '60 60', thin: 10, label: 8, seen: 6 },
  clear: { font: 180, inset: 60, down: 260 },
  label: { push: 450, r: 240, font: 130, bar: 200, up: 40, down: 130 },   // fits mm labels of five digits (6000/3460)
  room: { number: 220, name: 150, area: 140, up: 60, nameDown: 180, areaDown: 360 },
  dim: { off: 900, row: 650, font: 150, text: 60, tick: 70, over: 120, small: 260 }   // chains of dimensions: rows outside the drawing
};
const INK = '#1f2523', FLOOR_FILL = '#f4f1ea', SEEN = '#7b827e', OVER = '#8a8d88', GLASS = '#6f97ad';
const r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
const pts = (/** @type {UV[]} */ P) => P.map(p => `${r1(p[0])},${r1(p[1])}`).join(' ');
const esc = (/** @type {string} */ t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * A plan's drawer, in these materials' plan colours (a material's plan: a colour, or a hatch [ground, line]; none: its colour).
 * @param {Record<string, { color?: string, plan?: string | { hatch: string[] } }>} materials
 */
export function planDrawer(materials) {
  const S = PLAN_SIZE;
  /** @param {string | undefined} key */
  const fill = key => {
    const d = (key && materials[key]) || {};
    return typeof d.plan === 'object' && d.plan.hatch ? `url(#hatch-${key})` : /** @type {string} */ (d.plan) || d.color || '#bbbbbb';
  };
  const hatches = () => Object.entries(materials).flatMap(([k, d]) => (typeof d.plan === 'object' && d.plan.hatch ? [
    `<pattern id="hatch-${k}" width="${S.hatch}" height="${S.hatch}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${S.hatch}" height="${S.hatch}" fill="${d.plan.hatch[0]}"/><line x1="0" y1="0" x2="0" y2="${S.hatch}" stroke="${d.plan.hatch[1]}" stroke-width="${S.line.cut}"/></pattern>`] : [])).join('');
  /** @param {Rect} q @param {string} attr */
  const rect = (q, attr) => `<rect x="${r1(q[0])}" y="${r1(q[2])}" width="${r1(q[1] - q[0])}" height="${r1(q[3] - q[2])}" ${attr}/>`;
  /** @param {UV} a @param {UV} b @param {string} attr */
  const line = (a, b, attr) => `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" ${attr}/>`;
  /** a text @param {UV} at @param {string} text @param {string} attr */
  const text = (at, text, attr) => `<text x="${r1(at[0])}" y="${r1(at[1])}" ${attr}>${esc(text)}</text>`;

  /** the rooms' floor @param {Rect[]} rects */
  const floorArea = rects => rects.map(q => rect(q, `fill="${FLOOR_FILL}"`)).join('');
  /** what the cut meets, each in its material's plan colour @param {Section[]} sections */
  const cut = sections => sections.map(s => `<polygon points="${pts(s.poly)}" fill="${fill(s.material)}"/>`).join('');
  /**
   * Seen from above: under the cut the lowest first, each over what lies lower; over the cut (all of it above h) dashed.
   * @param {Seen[]} shapes @param {number} h
   */
  function seen(shapes, h) {
    const under = shapes.filter(sh => sh.bottom < h).sort((a, b) => a.top - b.top), over = shapes.filter(sh => sh.bottom >= h);
    const figure = (/** @type {Seen} */ sh) => (sh.pieces || []).map(q => `<polygon points="${pts(q.poly)}" fill="#fbfaf7" stroke="none"/>`).join('')
      + outline(sh.pieces || []).map(([a, b]) => line(a, b, `stroke="${SEEN}" stroke-width="${S.line.seen}"`)).join('');
    return under.map(sh => (sh.pieces ? figure(sh) : `<polygon points="${pts(sh.poly)}" fill="${sh.glass ? 'none' : '#fbfaf7'}" stroke="${sh.glass ? GLASS : SEEN}" stroke-width="${S.line.seen}"/>`)).join('')
      + over.map(sh => `<polygon points="${pts(sh.poly)}" fill="none" stroke="${sh.glass ? GLASS : OVER}" stroke-width="${S.line.seen}" stroke-dasharray="${sh.glass ? S.line.window : S.line.dash}"/>`).join('');
  }
  /** doors open: the leaf, its swing dashed @param {Door[]} list */
  const doors = list => list.map(d => {
    const r = Math.hypot(d.free[0] - d.hinge[0], d.free[1] - d.hinge[1]);
    return `<polygon points="${pts(d.leaf)}" fill="#fff" stroke="#5f6a66" stroke-width="${S.line.thin}"/>`
      + `<path d="M ${r1(d.free[0])},${r1(d.free[1])} A ${r1(r)} ${r1(r)} 0 0 ${d.sweep} ${r1(d.open[0])},${r1(d.open[1])}" fill="none" stroke="${OVER}" stroke-width="${S.line.thin}" stroke-dasharray="${S.line.dash}"/>`;
  }).join('');
  /** the openings' labels: a circle, width over height @param {Label[]} list */
  function labels(list) {
    const B = S.label;
    return list.map(o => {
      const [u, v] = [o.at[0] + (o.push?.[0] || 0) * B.push, o.at[1] + (o.push?.[1] || 0) * B.push], [a, b] = o.text.split('/');
      return `<g font-size="${B.font}" text-anchor="middle" fill="${INK}"><circle cx="${r1(u)}" cy="${r1(v)}" r="${B.r}" fill="#fff" stroke="${INK}" stroke-width="${S.line.thin}"/>`
        + line([u - B.bar, v], [u + B.bar, v], `stroke="${INK}" stroke-width="${S.line.label}"`) + text([u, v - B.up], a, '') + text([u, v + B.down], b || '', '') + '</g>';
    }).join('');
  }
  /** each room's label in its largest rectangle: number, name, area @param {PlanRoom[]} list */
  const rooms = list => list.map(r => {
    const R = S.room, q = r.rects.reduce((m, q) => (rectArea(q) > rectArea(m) ? q : m)), u = (q[0] + q[1]) / 2, v = (q[2] + q[3]) / 2;
    const area = r.area ?? r.rects.reduce((s, q) => s + rectArea(q), 0) / 1e6;
    return text([u, v - R.up], String(r.number ?? ''), `text-anchor="middle" font-size="${R.number}" font-weight="700" fill="#9a6a2f"`)
      + text([u, v + R.nameDown], r.name, `text-anchor="middle" font-size="${R.name}" fill="${INK}"`)
      + text([u, v + R.areaDown], area.toFixed(2) + ' m²', `text-anchor="middle" font-size="${R.area}" fill="#5f6a66"`);
  }).join('');
  /** where two rooms meet with no wall: a thin dash-dot line, neither a wall nor what is over the cut @param {UV[][]} lines */
  const borders = lines => lines.map(([a, b]) => line(a, b, `stroke="${OVER}" stroke-width="${S.line.thin}" stroke-dasharray="120 50 20 50"`)).join('');
  /**
   * A chain of dimensions, as in CAD: a line through the points, a slash at each, each span's size over it; outside box on
   * a side, row 0 the nearest; the points along that side (u for top and bottom, v for left and right).
   * @param {Rect} box @param {Side} side @param {number} row @param {number[]} points
   */
  function chain(box, side, row, points) {
    const D = S.dim, ps = [...new Set(points.map(Math.round))].sort((a, b) => a - b);
    if (ps.length < 2) return '';
    const across = side === 'top' || side === 'bottom', out = side === 'top' || side === 'left' ? -1 : 1;
    const edge = { top: box[2], bottom: box[3], left: box[0], right: box[1] }[side], d = edge + out * (D.off + row * D.row);
    const at = (/** @type {number} */ s, /** @type {number} */ t) => (across ? [s, t] : [t, s]);   // along the chain, across it
    let s = line(at(ps[0] - D.over, d), at(ps[ps.length - 1] + D.over, d), '');
    for (const p of ps) {
      s += line(at(p, d - out * D.over), at(p, d + out * D.over), '');
      const [cu, cv] = at(p, d);
      s += line([cu - D.tick, cv + D.tick], [cu + D.tick, cv - D.tick], `stroke-width="${S.line.cut}"`);
    }
    for (let i = 0; i + 1 < ps.length; i++) {
      const m = (ps[i] + ps[i + 1]) / 2, len = ps[i + 1] - ps[i], [tu, tv] = at(m, d - D.text), size = len < D.small ? D.font * 0.75 : D.font;
      s += text([tu, tv], String(len), `text-anchor="middle" font-size="${size}" stroke="none"${across ? '' : ` transform="rotate(-90 ${r1(tu)} ${r1(tv)})"`}`);
    }
    return `<g stroke="${INK}" stroke-width="${S.line.thin}" fill="${INK}">${s}</g>`;
  }
  /** the overall sizes of a box: under it and on its left @param {Rect} box */
  const dims = box => chain(box, 'bottom', 0, [box[0], box[1]]) + chain(box, 'left', 0, [box[2], box[3]]);
  /**
   * The sheets side by side, each its title over it; a sheet narrower than its title the title's width, the drawing in
   * its middle. One SVG.
   * @param {Sheet[]} list @returns {string}
   */
  function sheets(list) {
    let at = 0;
    const shift = list.map(sh => {
      const w = sh.extent[1] - sh.extent[0], slot = Math.max(w, Math.ceil(sh.title.length * S.title * 0.56 / 100) * 100), x = at + (slot - w) / 2 - sh.extent[0];
      at += slot + S.gap;
      return x;
    });
    const top = Math.min(...list.map(sh => sh.extent[2])) - S.margin, bottom = Math.max(...list.map(sh => sh.extent[3])) + S.margin, width = at - S.gap + 2 * S.side;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-S.side} ${top - S.head} ${width} ${bottom - top + S.head + S.foot}" font-family="Barlow, Arial, sans-serif"><defs>${hatches()}</defs>`
      + `<rect x="${-S.side}" y="${top - S.head}" width="${width}" height="${bottom - top + S.head + S.foot}" fill="#fff"/>`;
    list.forEach((sh, i) => {
      s += `<g transform="translate(${r1(shift[i])} 0)">` + text([(sh.extent[0] + sh.extent[1]) / 2, top - S.titleAt], sh.title, `text-anchor="middle" font-size="${S.title}" font-weight="700" fill="${INK}"`) + sh.draw() + '</g>';
    });
    return s + '</svg>';
  }
  return { SIZE: S, fill, rect, line, text, floorArea, cut, seen, doors, labels, rooms, borders, chain, dims, sheets };
}

/**
 * The outline of rectangles (pieces of a figure, their polygons axis-aligned): the edges of the grid's cells between
 * covered and not, joined along each line.
 * @param {{ poly: UV[] }[]} pieces @returns {UV[][]}
 */
export function outline(pieces) {
  const boxes = pieces.map(q => { const us = q.poly.map(p => p[0]), vs = q.poly.map(p => p[1]); return [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]; });
  const U = [...new Set(boxes.flatMap(b => [b[0], b[1]]).map(r1))].sort((a, b) => a - b), V = [...new Set(boxes.flatMap(b => [b[2], b[3]]).map(r1))].sort((a, b) => a - b);
  const on = (/** @type {number} */ i, /** @type {number} */ j) => i >= 0 && j >= 0 && i < U.length - 1 && j < V.length - 1 && boxes.some(b => b[0] <= U[i] + 0.05 && b[1] >= U[i + 1] - 0.05 && b[2] <= V[j] + 0.05 && b[3] >= V[j + 1] - 0.05);
  /** @type {UV[][]} */ const segs = [];
  for (let i = 0; i < U.length; i++) for (let j = 0; j < V.length - 1; j++) if (on(i - 1, j) !== on(i, j)) segs.push([[U[i], V[j]], [U[i], V[j + 1]]]);
  for (let j = 0; j < V.length; j++) for (let i = 0; i < U.length - 1; i++) if (on(i, j - 1) !== on(i, j)) segs.push([[U[i], V[j]], [U[i + 1], V[j]]]);
  return segs;
}
