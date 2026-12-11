// @ts-check
// core/geometry.js: the one geometry: vectors, exact operations on convex polygons, rectangles and boxes, prisms. Knows no
// project. Every solid is a prism along x over a convex polygon in the y-h plane: a box, cut at most by lines (a roof's slopes
// run along x). A line is a half-plane: what lies on its side. Units mm.

/** @typedef {number[]} Point2  [y, h] (or [u, v]) */
/** @typedef {Point2[]} Poly  a convex polygon, counter-clockwise */
/** @typedef {{ x1: number, x2: number, poly: Poly }} Prism  along x from x1 to x2, over poly in the y-h plane */
/** @typedef {{ p: number, q: number, c: number }} Line  a half-plane: p · u + q · v ≤ c, as a cut takes it */
/** @typedef {{ a: number, s: number }} Slope  a roof over y: its height h = a + s · y (a: at y 0; s: its rise a mm of y, the tangent of its pitch) */
/** @typedef {[number, number, number, number, number, number]} Box  [x1, x2, y1, y2, h1, h2] */
/** @typedef {[number, number, number, number]} Rect  [x1, x2, y1, y2] */
/** @typedef {'E' | 'W' | 'N' | 'S'} Side  a side by the compass */
/** @typedef {{ at: number[], turn: number }} Frame  a node's axes in another's: its zero, its quarter turns about h */

export const DEG = Math.PI / 180, INF = 1e7;
export const MM = 1;   // mm, the least size there is: a thinner piece is none, two points nearer are one

/* ================= TURNS ================= */
/** a point turned about h by quarter turns, counterclockwise @param {number[]} v @param {number} t @returns {number[]} */
export function turned([x, y, h], t) {
  const k = ((t % 4) + 4) % 4;
  return k === 0 ? [x, y, h] : k === 1 ? [-y, x, h] : k === 2 ? [-x, -y, h] : [y, -x, h];
}
/** @typedef {{ axis: 0 | 1, at: number, inward: 1 | -1, from: number, to: number }} FootprintSide  a side of a footprint: along x (0) or y (1), at its line, the footprint on its inward side, from … to along it */

/**
 * The sides round a footprint (its rectangles): each rectangle's sides, less what another rectangle covers beyond it.
 * @param {Rect[]} rects @returns {FootprintSide[]}
 */
export function outlineOf(rects) {
  /** @type {FootprintSide[]} */
  const out = [];
  for (const q of rects) for (const [axis, at, inward, from, to] of /** @type {[0 | 1, number, 1 | -1, number, number][]} */ ([[0, q[2], 1, q[0], q[1]], [0, q[3], -1, q[0], q[1]], [1, q[0], 1, q[2], q[3]], [1, q[1], -1, q[2], q[3]]])) {
    let parts = [[from, to]];
    for (const o of rects) if (o !== q) {   /* another rectangle beyond the side, touching it: no wall there */
      const lo = axis === 0 ? o[0] : o[2], hi = axis === 0 ? o[1] : o[3], line = axis === 0 ? [o[2], o[3]] : [o[0], o[1]];
      if (inward > 0 ? Math.abs(line[1] - at) > MM : Math.abs(line[0] - at) > MM) continue;
      parts = parts.flatMap(([a, b]) => [[a, Math.min(b, lo)], [Math.max(a, hi), b]].filter(([c, d]) => d - c > MM));
    }
    for (const [a, b] of parts) out.push({ axis, at, inward, from: a, to: b });
  }
  return out;
}

/** a slope's height over y @param {Slope} l @param {number} y */
export const heightAt = (l, y) => l.a + l.s * y;
/** what lies under a slope, as a cut takes it: the half-plane h ≤ a + s · y over y, h @param {Slope} l @returns {Line} */
export const lineUnder = l => ({ p: -l.s, q: 1, c: l.a });
/** where a product's zero goes: its anchor (its own axes; none: its zero) at point, it turned by quarter turns: the one rule a
 * product is placed by @param {number[]} point @param {number[] | undefined} anchor @param {number} [t] @returns {number[]} */
export function zeroAt(point, anchor = [0, 0, 0], t = 0) {
  const a = turned(anchor, t);
  return point.map((v, k) => v - a[k]);
}

/* ================= VECTORS ================= */
/** @typedef {number[]} Vec3  [x, y, h] */
export const sub3 = (/** @type {Vec3} */ a, /** @type {Vec3} */ b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot3 = (/** @type {Vec3} */ a, /** @type {Vec3} */ b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (/** @type {Vec3} */ a, /** @type {Vec3} */ b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* ================= CONVEX POLYGONS (2D) ================= */
export const area2 = (/** @type {Poly} */ P) => { let s = 0; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length]; s += P[i][0] * q[1] - q[0] * P[i][1]; } return s / 2; };
export const ccw = (/** @type {Poly} */ P) => area2(P) < 0 ? P.slice().reverse() : P;
/** @returns {Poly} */
export const rect2 = (/** @type {number} */ u1, /** @type {number} */ u2, /** @type {number} */ v1, /** @type {number} */ v2) => [[u1, v1], [u2, v1], [u2, v2], [u1, v2]];

/** the part of P where f(p) >= 0, f linear
    @param {Poly} P @param {(p: Point2) => number} f @returns {Poly} */
export function clipHalf(P, f) {
  /** @type {Poly} */ const out = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], fp = f(p), fq = f(q);
    if (fp > -MM) out.push(p);
    if ((fp >= MM && fq <= -MM) || (fp <= -MM && fq >= MM)) { const t = fp / (fp - fq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
  }
  return out;
}
export const leftOf = (/** @type {Point2} */ a, /** @type {Point2} */ b) => (/** @type {Point2} */ p) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
const rightOf = (/** @type {Point2} */ a, /** @type {Point2} */ b) => (/** @type {Point2} */ p) => -leftOf(a, b)(p);
/** the edges of a polygon, each [p, q] @template T @param {T[]} P @returns {T[][]} */
export const edgesOf = P => P.map((p, i) => [p, P[(i + 1) % P.length]]);
/* a polygon counts only if it is a millimetre wide or more (a strip w × L: w · L ≥ w + L − 1 just when w ≥ 1), so slivers never become faces */
const solidPoly = (/** @type {Poly} */ P) => P.length >= 3 && area2(P) >= MM * (perimeter(P) / 2 - MM);
const perimeter = (/** @type {Poly} */ P) => edgesOf(P).reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[1] - p[1]), 0);

/** @param {Poly} A @param {Poly} B @returns {Poly | null} */
export function intersect2(A, B) { let P = A; for (const [a, b] of edgesOf(B)) { if (P.length < 3) break; P = clipHalf(P, leftOf(a, b)); } return solidPoly(P) ? P : null; }
/** convex A minus convex B: convex pieces, both counter-clockwise
    @param {Poly} A @param {Poly} B @returns {Poly[]} */
export function minus2(A, B) {
  /** @type {Poly[]} */ const pieces = []; let rest = A;
  for (const [a, b] of edgesOf(B)) {
    if (rest.length < 3) break;
    const outside = clipHalf(rest, rightOf(a, b));
    if (solidPoly(outside)) pieces.push(outside);
    rest = clipHalf(rest, leftOf(a, b));
  }
  return pieces;
}

/** on a line's side: ≥ 0 @param {Line} l */
const side = l => (/** @type {Point2} */ p) => (l.c - l.p * p[0] - l.q * p[1]) / Math.hypot(l.p, l.q);
/**
 * A rectangle [u0, u1, v0, v1] on the side of lines: its outline, counter-clockwise; null: nothing there (under a millimetre);
 * the rectangle's own corners when no line cuts it.
 * @param {Rect} r @param {Line[]} lines @returns {Poly | null}
 */
export function under(r, lines) {
  let P = rect2(r[0], r[1], r[2], r[3]);
  for (const l of lines) {
    P = clipHalf(P, side(l));
    if (P.length < 3 || Math.abs(area2(P)) < MM * MM) return null;
  }
  return P;
}

/* ================= PRISMS =================
   A prism {x1, x2, poly}: poly is the counter-clockwise y-h section, cut by lines over y, h. */

/** a point of a frame's axes in the axes it is given in @param {Frame} f @param {number[]} v */
export const put = (f, v) => turned(v, f.turn).map((c, i) => c + f.at[i]);
/**
 * A part's extent in its node's axes, [x0, x1, y0, y1, h0, h1]: a box, a prism, a face; a round form along x, y or h (a
 * cylinder, a disc, a ring, a torus) or a sphere; null: another form (a mesh, a tube, a text, an extrusion, a slanted axis).
 * @param {Record<string, any>} p @returns {number[] | null}
 */
export function extentOf(p) {
  const span = (/** @type {number[][]} */ P) => [0, 1, 2].flatMap(k => [Math.min(...P.map(q => q[k])), Math.max(...P.map(q => q[k]))]);
  if (p.form === 'box') return [...p.box];
  if (p.form === 'prism') return [p.x[0], p.x[1], ...span(p.poly.map((/** @type {number[]} */ q) => [0, q[0], q[1]])).slice(2)];
  if (p.form === 'face') return span(p.points);
  const at = p.at || [0, 0, 0], r = Math.max(...(p.radius || [0])) + (p.tube || 0);
  if (p.form === 'sphere') return [0, 1, 2].flatMap(k => [at[k] - r, at[k] + r]);
  const axis = p.axis || [0, 0, 1], k = [0, 1, 2].find(i => Math.abs(axis[i]) === 1);
  if (k === undefined || !['cylinder', 'disc', 'ring', 'torus'].includes(p.form)) return null;
  const half = p.form === 'cylinder' ? p.length / 2 : p.form === 'torus' ? /** @type {number} */ (p.tube) : 0;
  return [0, 1, 2].flatMap(i => (i === k ? [at[i] - half, at[i] + half] : [at[i] - r, at[i] + r]));
}

/**
 * A part (types.js: Part) of a node as a prism in the axes its frame is given in: a box, or a prism along x (turned half a
 * turn at most); null: another form, or a prism turned a quarter (along y: not yet).
 * @param {{ form: string, box?: number[], x?: number[], poly?: number[][] }} p @param {Frame} f @returns {Prism | null}
 */
export function solidOf(p, f) {
  if (p.form === 'box') {
    const b = /** @type {number[]} */ (p.box), a = put(f, [b[0], b[2], b[4]]), c = put(f, [b[1], b[3], b[5]]);
    return prism([Math.min(a[0], c[0]), Math.max(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[1], c[1]), Math.min(a[2], c[2]), Math.max(a[2], c[2])]);
  }
  if (p.form === 'prism' && f.turn % 2 === 0) {
    const x = /** @type {number[]} */ (p.x), poly = /** @type {number[][]} */ (p.poly), [ax, ay, ah] = f.at;
    if (f.turn === 0) return { x1: x[0] + ax, x2: x[1] + ax, poly: poly.map(q => [q[0] + ay, q[1] + ah]) };
    return { x1: ax - x[1], x2: ax - x[0], poly: poly.map(q => [ay - q[0], q[1] + ah]).reverse() };   // half a turn: y against itself, the polygon's sense kept
  }
  return null;
}

/** a box (its section: its own, else the rectangle y × h), cut by the lines it stays under
    @param {Box} b @param {Line[]} [below] @param {Poly} [section] @returns {Prism} */
export function prism(b, below = [], section = rect2(b[2], b[3], b[4], b[5])) {
  let poly = section;
  for (const l of below) poly = clipHalf(poly, side(l));
  return { x1: b[0], x2: b[1], poly };
}
export const emptyPrism = (/** @type {Prism} */ S) => S.x2 - S.x1 < MM || !solidPoly(S.poly);
export const hRange = (/** @type {Prism} */ S) => [Math.min(...S.poly.map(p => p[1])), Math.max(...S.poly.map(p => p[1]))];
export const centreH = (/** @type {Prism} */ S) => S.poly.reduce((s, p) => s + p[1], 0) / S.poly.length;

/** @param {Prism} S @param {Prism} H @returns {Prism | null} */
export function prismIntersect(S, H) {
  const x1 = Math.max(S.x1, H.x1), x2 = Math.min(S.x2, H.x2);
  if (x2 - x1 < MM) return null;
  const poly = intersect2(S.poly, H.poly);
  return poly && { x1, x2, poly };
}
/** S minus H: convex prisms
    @param {Prism} S @param {Prism} H @returns {Prism[]} */
export function prismMinus(S, H) {
  const x1 = Math.max(S.x1, H.x1), x2 = Math.min(S.x2, H.x2);
  if (x2 - x1 < MM || !intersect2(S.poly, H.poly)) return [S];
  /** @type {Prism[]} */ const out = [];
  if (S.x1 < x1) out.push({ x1: S.x1, x2: x1, poly: S.poly });
  if (S.x2 > x2) out.push({ x1: x2, x2: S.x2, poly: S.poly });
  for (const poly of minus2(S.poly, H.poly)) out.push({ x1, x2, poly });
  return out;
}
/** the parts of S on each side of the plane at height h
    @param {Prism} S @param {number} h @returns {Prism[]} */
export function splitH(S, h) {
  const lo = clipHalf(S.poly, p => h - p[1]), hi = clipHalf(S.poly, p => p[1] - h);
  return [lo, hi].filter(P => solidPoly(P)).map(poly => ({ x1: S.x1, x2: S.x2, poly }));
}
/** the y interval of S at height h, or null
    @param {Prism} S @param {number} h @returns {number[] | null} */
export function sectionAt(S, h) {
  let lo = INF, hi = -INF;
  for (const [a, b] of edgesOf(S.poly)) {
    if ((a[1] - h) * (b[1] - h) > 0) continue;
    const ys = a[1] === b[1] ? [a[0], b[0]] : [a[0] + (h - a[1]) / (b[1] - a[1]) * (b[0] - a[0])];
    for (const y of ys) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
  }
  return hi - lo > MM ? [lo, hi] : null;
}
/* a section at h belongs to a solid whose h range holds it, its top included: a cut on a cell's top still caps it */
export const cutBy = (/** @type {Prism} */ S, /** @type {number} */ h) => { const [lo, hi] = hRange(S); return h > lo && h <= hi; };
export const subtractAll = (/** @type {Prism[]} */ cells, /** @type {Prism[]} */ prisms) => prisms.reduce((cs, H) => cs.flatMap(S => prismMinus(S, H)), cells);

/* ================= RECTANGLES [x1, x2, y1, y2] ================= */
export const rectArea = (/** @type {Rect} */ q) => (q[1] - q[0]) * (q[3] - q[2]);
/**
 * Rectangles less holes, as rectangles: one a hole cuts split along x (what lies before the hole, after it), then the rest,
 * narrowed to it, along y. A piece thinner than a millimetre: none.
 * @param {Rect[]} rects @param {Rect[]} holes @returns {Rect[]}
 */
export function rectsMinus(rects, holes) {
  return holes.reduce((rest, c) => rest.flatMap(r => {
    if (Math.min(r[1], c[1]) - Math.max(r[0], c[0]) < MM || Math.min(r[3], c[3]) - Math.max(r[2], c[2]) < MM) return [r];
    const x0 = Math.max(r[0], c[0]), x1 = Math.min(r[1], c[1]), y0 = Math.max(r[2], c[2]), y1 = Math.min(r[3], c[3]);
    /** @type {Rect[]} */
    const pieces = [[r[0], x0, r[2], r[3]], [x1, r[1], r[2], r[3]], [x0, x1, r[2], y0], [x0, x1, y1, r[3]]];
    return pieces.filter(q => q[1] - q[0] >= MM && q[3] - q[2] >= MM);
  }), rects);
}

/**
 * Boxes less holes, as boxes: one a hole cuts split along x (what lies before the hole, after it), then the slab between,
 * across (y, h), as its rectangle less the hole's. A piece thinner than a millimetre: none.
 * @param {Box[]} boxes @param {Box[]} holes @returns {Box[]}
 */
export function boxesMinus(boxes, holes) {
  return holes.reduce((rest, c) => rest.flatMap(b => {
    const x0 = Math.max(b[0], c[0]), x1 = Math.min(b[1], c[1]);
    if (x1 - x0 < MM || Math.min(b[3], c[3]) - Math.max(b[2], c[2]) < MM || Math.min(b[5], c[5]) - Math.max(b[4], c[4]) < MM) return [b];
    /** @type {Box[]} */
    const ends = [[b[0], x0, b[2], b[3], b[4], b[5]], [x1, b[1], b[2], b[3], b[4], b[5]]];
    /** @type {Box[]} */
    const across = rectsMinus([[b[2], b[3], b[4], b[5]]], [[c[2], c[3], c[4], c[5]]]).map(q => [x0, x1, q[0], q[1], q[2], q[3]]);
    return [...ends.filter(e => e[1] - e[0] >= MM), ...across];
  }), boxes);
}

/** a stable random number in [0, 1) of whole numbers: the same arguments give the same number (a layout looks the same every time)
    @param {...number} k @returns {number} */
export function hash01(...k) {
  let h = 2166136261;
  for (const v of k) { h ^= (v | 0) + 0x9e3779b9; h = Math.imul(h, 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/* the sides by the compass, in this project's axes (East, North, up: right-handed); sign: the end of the axis */
/** @type {Record<Side, { axis: 0 | 1, sign: 1 | -1 }>} */
export const SIDES = { E: { axis: 0, sign: 1 }, W: { axis: 0, sign: -1 }, N: { axis: 1, sign: 1 }, S: { axis: 1, sign: -1 } };
