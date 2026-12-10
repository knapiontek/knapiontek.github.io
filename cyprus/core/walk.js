// @ts-check
// core/walk.js: a walk through solids (prisms along x, mm): where one stands at a point (the highest top within a step) and
// whether one may stand there (nothing solid within reach between a step over one's feet and one's head). Every solid counts
// whether it is shown or not; a moving part open (a door's leaf) does not. It knows prisms only: what they are, the view knows;
// the walker (its eye, its step, its reach) its caller's.

import { sectionAt } from './geometry.js';

/** @typedef {import('./geometry.js').Prism} Prism */
/** @typedef {{ S: Prism, mover?: string, group?: string }} Solid  a solid; mover: the moving part it is of (its key); group: what shows and hides it (the view's) */
/** @typedef {{ near: (x: number, y: number, r: number) => Solid[] }} WalkMap  the solids round a point */

/** @typedef {{ eye: number, low: number, step: number, head: number, reach: number }} Walker  a walker (mm): its eye standing and stooping, the highest step, the room over its eye, its reach round its point */
const CELL = 1000;

/**
 * The solids filed by the metre squares they cover, to find those round a point fast.
 * @param {Solid[]} solids @returns {WalkMap}
 */
export function walkMap(solids) {
  /** @type {Map<string, Solid[]>} */ const grid = new Map();
  for (const s of solids) {
    const ys = s.S.poly.map(p => p[0]), [y1, y2] = [Math.min(...ys), Math.max(...ys)];
    for (let i = Math.floor(s.S.x1 / CELL); i <= Math.floor(s.S.x2 / CELL); i++)
      for (let j = Math.floor(y1 / CELL); j <= Math.floor(y2 / CELL); j++) (grid.get(i + ':' + j) || grid.set(i + ':' + j, []).get(i + ':' + j))?.push(s);
  }
  return {
    near(x, y, r) {
      /** @type {Set<Solid>} */ const out = new Set();
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
        for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) for (const s of grid.get(i + ':' + j) || []) out.add(s);
      return [...out];
    }
  };
}

/** the highest point of a prism's section over y, or null: y outside it @param {Prism} S @param {number} y */
function topAt(S, y) {
  let top = -Infinity;
  const P = S.poly;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    if ((a[0] - y) * (b[0] - y) > 0) continue;
    top = Math.max(top, a[0] === b[0] ? Math.max(a[1], b[1]) : a[1] + (y - a[0]) / (b[0] - a[0]) * (b[1] - a[1]));
  }
  return top === -Infinity ? null : top;
}

/**
 * Where one stands at a point: the highest top under it no higher than a step over one's feet (a tile, a tread, a slab);
 * none: null.
 * @param {WalkMap} map @param {Walker} w @param {number} x @param {number} y @param {number} feet @param {(key: string) => boolean} open
 * @returns {number | null}
 */
export function groundAt(map, w, x, y, feet, open) {
  let best = null;
  for (const s of map.near(x, y, 0)) {
    if (x < s.S.x1 || x > s.S.x2 || (s.mover && open(s.mover))) continue;
    const t = topAt(s.S, y);
    if (t !== null && t <= feet + w.step && (best === null || t > best)) best = t;
  }
  return best;
}

/**
 * Whether something solid is within reach of a point, from a step over the feet up to the head (at the step, half way, the
 * head): a wall, a window, a balustrade, a closed door, the furniture; under a slope, the roof where it is lower than the head.
 * @param {WalkMap} map @param {Walker} w @param {number} x @param {number} y @param {number} feet @param {number} head @param {(key: string) => boolean} open
 * @returns {boolean}
 */
export function blockedAt(map, w, x, y, feet, head, open) {
  const r = w.reach, hs = [feet + w.step + 1, (feet + w.step + head) / 2, head];
  for (const s of map.near(x, y, r)) {
    if (s.S.x2 < x - r || s.S.x1 > x + r || (s.mover && open(s.mover))) continue;
    for (const h of hs) { const sec = sectionAt(s.S, h); if (sec && sec[1] >= y - r && sec[0] <= y + r) return true; }
  }
  return false;
}
