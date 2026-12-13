// ts/src/core/geometry.ts: core/geometry, implemented. Its contract: ts/api/core/geometry.ts.
//
// Figures in a plane: convex polygons, clipped by half-planes one edge at a time.
// Solids: each convex piece is the points under a few planes (half-spaces); its corners and faces
// are worked out when it is made and kept beside it, unseen: a piece is opaque outside this file.

import type {
  Box, Edge, Face, Frame, Geometry, HalfPlane, HalfSpace, Plane, Poly, Range, Rect, Region,
  Slope, Solid, Turn, Vec2, Vec3
} from '../../api/core/geometry';

/** the least size: thinner than this is no shape, points nearer than it are one */
const LEAST = 1;
/** a region's inside: disjoint convex polygons */
type Polys = readonly Poly[];
/** one convex piece of a solid; what is known of it is kept in INSIDE */
interface Piece { readonly kind: 'piece' }
/** a solid's inside: disjoint convex pieces */
type Pieces = readonly Piece[];

/** a point on a plane: within this of it (rounding error, not LEAST) */
const ON = 1e-4;

/* ================= VECTORS ================= */

/** a + b */
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** a − b */
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** a · k */
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
/** a · b */
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** |a| */
const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);

/** a × b */
function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** a / |a| */
function unit(a: Vec3): Vec3 {
  const L = length(a);
  if (L < 1e-3) throw new Error('geometry: no direction of a vector this short');
  return scale(a, 1 / L);
}

/** nearer than LEAST */
const near = (a: Vec3, b: Vec3): boolean => length(sub(a, b)) < LEAST;

/* ================= RANGES ================= */

/** a range as given, or it throws when upside down */
function checked(r: Range, what: string): Range {
  if (!(r[0] <= r[1])) throw new Error(`geometry: ${what} [${r[0]}, ${r[1]}] upside down`);
  return r;
}

/** at least LEAST long */
const wide = (r: Range): boolean => r[1] - r[0] >= LEAST;

/* ================= PLACING ================= */

/** a vector turned by quarter turns about h */
function turned(v: Vec3, turn: Turn): Vec3 {
  const [x, y, h] = v;
  if (turn === 1) return [-y, x, h];
  if (turn === 2) return [-x, -y, h];
  if (turn === 3) return [y, -x, h];
  return [x, y, h];
}

/** any whole number of quarter turns, as 0 … 3 */
function turnOf(n: number): Turn {
  const t = ((n % 4) + 4) % 4;
  return t === 1 ? 1 : t === 2 ? 2 : t === 3 ? 3 : 0;
}

/** frames.place */
const place = (f: Frame, p: Vec3): Vec3 => add(turned(p, f.turn), f.at);
/** frames.unplace: back by the frame's offset, turned the other way */
const unplace = (f: Frame, p: Vec3): Vec3 => turned(sub(p, f.at), turnOf(4 - f.turn));

/** frames.compose */
function compose(parent: Frame, child: Frame): Frame {
  const at = place(parent, child.at);
  const turn = turnOf(parent.turn + child.turn);
  return { at, turn };
}

/** frames.anchorAt: the zero is the point less the anchor, turned */
function anchorAt(point: Vec3, anchor: Vec3, turn: Turn): Frame {
  const at = sub(point, turned(anchor, turn));
  return { at, turn };
}

/** the least box round points */
function boxAround(points: readonly Vec3[]): Box {
  const along = (k: 0 | 1 | 2): Range => {
    const values = points.map(p => p[k]);
    return [Math.min(...values), Math.max(...values)];
  };
  return { x: along(0), y: along(1), h: along(2) };
}

/** a box's eight corners */
function corners(b: Box): Vec3[] {
  const out: Vec3[] = [];
  for (const x of b.x) for (const y of b.y) for (const h of b.h) out.push([x, y, h]);
  return out;
}

/** frames.box: the box round the placed corners */
const placeBox = (f: Frame, b: Box): Box => boxAround(corners(b).map(p => place(f, p)));

/* ================= POLYGONS ================= */

/** a polygon's area, signed: > 0 counter-clockwise */
const area2 = (P: readonly Vec2[]): number => {
  let twice = 0;
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length] ?? p;
    twice += p[0] * q[1] - q[0] * p[1];
  });
  return twice / 2;
};

/** a polygon's edges, each [from, to], the last back to the first */
function edgesOf<T>(P: readonly T[]): (readonly [T, T])[] {
  const out: (readonly [T, T])[] = [];
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length];
    if (q !== undefined) out.push([p, q]);
  });
  return out;
}

/** a polygon as the contract wants it: convex, counter-clockwise; else it throws */
function checkedPoly(P: readonly Vec2[]): Poly {
  if (P.length < 3) throw new Error('geometry: a polygon of fewer than three points');
  if (area2(P) < 0) throw new Error('geometry: a polygon clockwise');
  for (const [i, p] of P.entries()) {
    const q = P[(i + 1) % P.length] ?? p, r = P[(i + 2) % P.length] ?? p;
    const turn = (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]);
    if (turn < -ON * Math.hypot(q[0] - p[0], q[1] - p[1])) {
      throw new Error('geometry: a polygon not convex');
    }
  }
  return P;
}

/** something left of a polygon: an area of LEAST² at least, wider than LEAST */
function solidPoly(P: readonly Vec2[]): boolean {
  if (P.length < 3) return false;
  const A = area2(P);
  if (A < LEAST * LEAST) return false;
  const longest = Math.max(...edgesOf(P).map(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1])));
  return (2 * A) / longest >= LEAST;
}

/** the part of P on the inner side of n · p ≤ c */
function clipPoly(P: readonly Vec2[], cut: HalfPlane): Vec2[] {
  const L = Math.hypot(cut.n[0], cut.n[1]);
  if (L < 1e-9) return cut.c >= 0 ? [...P] : [];
  const inside = (p: Vec2): number => (cut.c - cut.n[0] * p[0] - cut.n[1] * p[1]) / L;
  const out: Vec2[] = [];
  for (const [p, q] of edgesOf(P)) {
    const fp = inside(p), fq = inside(q);
    if (fp >= -ON) out.push(p);
    if ((fp > ON && fq < -ON) || (fp < -ON && fq > ON)) {
      const t = fp / (fp - fq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  return out;
}

/** the half-plane on the left of the edge p → q (inside a counter-clockwise polygon) */
function leftOf(p: Vec2, q: Vec2): HalfPlane {
  const n: Vec2 = [q[1] - p[1], p[0] - q[0]];
  return { n, c: n[0] * p[0] + n[1] * p[1] };
}

const outsideOf = (h: HalfPlane): HalfPlane => ({ n: [-h.n[0], -h.n[1]], c: -h.c });

/** two convex polygons' common part: A clipped by each edge of B */
function intersectPolys(A: Poly, B: Poly): Poly[] {
  let P: Vec2[] = [...A];
  for (const [p, q] of edgesOf(B)) P = clipPoly(P, leftOf(p, q));
  return solidPoly(P) ? [P] : [];
}

/** a convex polygon less another: the parts of A outside each edge of B in turn */
function minusPoly(A: Poly, B: Poly): Poly[] {
  if (intersectPolys(A, B).length === 0) return [A];
  const pieces: Poly[] = [];
  let rest: Vec2[] = [...A];
  for (const [p, q] of edgesOf(B)) {
    const cut = leftOf(p, q);
    const outside = clipPoly(rest, outsideOf(cut));
    if (solidPoly(outside)) pieces.push(outside);
    rest = clipPoly(rest, cut);
    if (rest.length < 3) break;
  }
  return pieces;
}

/* ================= REGIONS ================= */

/** regions.of */
function regionOf(r: Rect): Polys {
  const a = checked(r.a, 'a'), b = checked(r.b, 'b');
  if (!wide(a) || !wide(b)) return [];
  return [[[a[0], b[0]], [a[1], b[0]], [a[1], b[1]], [a[0], b[1]]]];
}

/** regions.clip: each polygon by each cut */
function clip(R: Polys, cuts: readonly HalfPlane[]): Polys {
  return R.flatMap(P => {
    const piece = cuts.reduce<Vec2[]>((Q, cut) => clipPoly(Q, cut), [...P]);
    return solidPoly(piece) ? [piece] : [];
  });
}

/** regions.intersect: every pair of polygons */
const intersectRegions = (A: Polys, B: Polys): Polys =>
  A.flatMap(a => B.flatMap(b => intersectPolys(a, b)));

/** regions.minus: every polygon of A less each of B in turn */
const minusRegions = (A: Polys, B: Polys): Polys =>
  B.reduce<Polys>((pieces, b) => pieces.flatMap(p => minusPoly(p, b)), A);

/** regions.area */
const regionArea = (R: Polys): number => R.reduce((s, P) => s + area2(P), 0);

/**
 * regions.outline: every edge, less where an edge of another polygon runs back over it (two
 * pieces side by side share it the opposite ways)
 */
function outline(R: Polys): readonly (readonly [Vec2, Vec2])[] {
  const edges = R.flatMap(P => edgesOf(P));
  const out: (readonly [Vec2, Vec2])[] = [];
  for (const [p, q] of edges) {
    const d: Vec2 = [q[0] - p[0], q[1] - p[1]], L = Math.hypot(d[0], d[1]);
    const along = (v: Vec2): number => ((v[0] - p[0]) * d[0] + (v[1] - p[1]) * d[1]) / L;
    const off = (v: Vec2): number => ((v[0] - p[0]) * d[1] - (v[1] - p[1]) * d[0]) / L;
    let spans: Range[] = [[0, L]];
    for (const [r, s] of edges) {
      const back = (s[0] - r[0]) * d[0] + (s[1] - r[1]) * d[1] < 0;
      if (!back || Math.abs(off(r)) > ON || Math.abs(off(s)) > ON) continue;
      const lo = Math.min(along(r), along(s)), hi = Math.max(along(r), along(s));
      spans = spans.flatMap(([a, b]): Range[] => [[a, Math.min(b, lo)], [Math.max(a, hi), b]])
        .filter(([a, b]) => b - a > ON);
    }
    for (const [a, b] of spans) {
      const at = (t: number): Vec2 => [p[0] + (d[0] * t) / L, p[1] + (d[1] * t) / L];
      out.push([at(a), at(b)]);
    }
  }
  return out;
}

/* ================= RECTANGLES, BOXES ================= */

/** rects.minus: each hole cuts a rectangle into up to four round it */
function rectsMinus(rects: readonly Rect[], holes: readonly Rect[]): readonly Rect[] {
  const one = (r: Rect, c: Rect): Rect[] => {
    const a0 = Math.max(r.a[0], c.a[0]), a1 = Math.min(r.a[1], c.a[1]);
    const b0 = Math.max(r.b[0], c.b[0]), b1 = Math.min(r.b[1], c.b[1]);
    if (a1 - a0 < LEAST || b1 - b0 < LEAST) return [r];
    const pieces: Rect[] = [
      { a: [r.a[0], a0], b: r.b },
      { a: [a1, r.a[1]], b: r.b },
      { a: [a0, a1], b: [r.b[0], b0] },
      { a: [a0, a1], b: [b1, r.b[1]] }
    ];
    return pieces.filter(q => wide(q.a) && wide(q.b));
  };
  return holes.reduce<readonly Rect[]>((rest, c) => rest.flatMap(r => one(r, c)), rects);
}

/** rects.area */
const rectsArea = (rects: readonly Rect[]): number =>
  rects.reduce((s, r) => s + (r.a[1] - r.a[0]) * (r.b[1] - r.b[0]), 0);

/** rects.edges: each rectangle's four sides, less where another rectangle lies beyond */
function rectsEdges(rects: readonly Rect[]): readonly Edge[] {
  const out: Edge[] = [];
  for (const q of rects) {
    const sides: Edge[] = [
      { line: 'a', at: q.b[0], span: q.a, inside: 1 },
      { line: 'a', at: q.b[1], span: q.a, inside: -1 },
      { line: 'b', at: q.a[0], span: q.b, inside: 1 },
      { line: 'b', at: q.a[1], span: q.b, inside: -1 }
    ];
    for (const side of sides) {
      let spans: Range[] = [side.span];
      for (const o of rects) {
        if (o === q) continue;
        const across = side.line === 'a' ? o.b : o.a, span = side.line === 'a' ? o.a : o.b;
        const beyond = side.inside > 0 ? across[1] : across[0];
        if (Math.abs(beyond - side.at) > LEAST) continue;
        const cutOut = ([a, b]: Range): Range[] =>
          [[a, Math.min(b, span[0])], [Math.max(a, span[1]), b]];
        spans = spans.flatMap(cutOut).filter(r => wide(r));
      }
      for (const span of spans) out.push({ ...side, span });
    }
  }
  return out;
}

/** boxes.minus: each hole cuts a box into its ends along x and what is round it across */
function boxesMinus(boxes: readonly Box[], holes: readonly Box[]): readonly Box[] {
  const one = (b: Box, c: Box): Box[] => {
    const x0 = Math.max(b.x[0], c.x[0]), x1 = Math.min(b.x[1], c.x[1]);
    const common = rectsMinus([{ a: b.y, b: b.h }], [{ a: c.y, b: c.h }]);
    const touched = x1 - x0 >= LEAST && rectsArea(common) < rectsArea([{ a: b.y, b: b.h }]);
    if (!touched) return [b];
    const ends: Box[] = [{ ...b, x: [b.x[0], x0] }, { ...b, x: [x1, b.x[1]] }];
    const across = common.map((r): Box => ({ x: [x0, x1], y: r.a, h: r.b }));
    return [...ends.filter(e => wide(e.x)), ...across];
  };
  return holes.reduce<readonly Box[]>((rest, c) => rest.flatMap(b => one(b, c)), boxes);
}

/** boxes.volume */
const boxesVolume = (boxes: readonly Box[]): number => boxes.reduce((s, b) => {
  const dx = b.x[1] - b.x[0], dy = b.y[1] - b.y[0], dh = b.h[1] - b.h[0];
  return s + dx * dy * dh;
}, 0);

/* ================= SLOPES ================= */

/** slopes.heightAt */
const heightAt = (l: Slope, t: number): number => l.a + l.s * t;

/** slopes.under: h ≤ a + s · t, written −s · t + h ≤ a */
function under(l: Slope): HalfSpace {
  const n: Vec3 = l.along === 'x' ? [-l.s, 0, 1] : [0, -l.s, 1];
  return { n, c: l.a };
}

/* ================= CONVEX PIECES ================= */

/** what the geometry keeps of a piece: its planes (n of length 1), corners, faces */
interface Inside { readonly planes: readonly HalfSpace[]; readonly corners: readonly Vec3[];
  readonly faces: readonly Face[] }

const INSIDE = new WeakMap<Piece, Inside>();

/** what is kept of a piece; a piece made elsewhere throws */
function insideOf(piece: Piece): Inside {
  const inside = INSIDE.get(piece);
  if (!inside) throw new Error('geometry: a convex piece the geometry did not make');
  return inside;
}

/** a half-space with n of length 1; one with no n: all of space or none */
function normalized(s: HalfSpace): HalfSpace | 'all' | 'none' {
  const L = length(s.n);
  if (L < 1e-9) return s.c >= 0 ? 'all' : 'none';
  return { n: scale(s.n, 1 / L), c: s.c / L };
}

/** where three planes meet; undefined: two of them run alike */
function meet(a: HalfSpace, b: HalfSpace, c: HalfSpace): Vec3 | undefined {
  const bc = cross(b.n, c.n), det = dot(a.n, bc);
  if (Math.abs(det) < 1e-9) return undefined;
  const sum = add(add(scale(bc, a.c), scale(cross(c.n, a.n), b.c)), scale(cross(a.n, b.n), c.c));
  return scale(sum, 1 / det);
}

/** a plane's corners in turn round it, counter-clockwise seen from outside */
function ordered(points: readonly Vec3[], n: Vec3): Vec3[] {
  const c = scale(points.reduce(add, [0, 0, 0]), 1 / points.length);
  const u = unit(sub(points[0] ?? c, c)), v = cross(n, u);
  const angle = (p: Vec3): number => Math.atan2(dot(sub(p, c), v), dot(sub(p, c), u));
  return [...points].sort((p, q) => angle(p) - angle(q));
}

/**
 * the one convex piece under every cut: its planes, corners and faces worked out and kept;
 * undefined when nothing is left, or less than LEAST across
 */
function pieceOf(cuts: readonly HalfSpace[]): Piece | undefined {
  const planes: HalfSpace[] = [];
  for (const cut of cuts) {
    const s = normalized(cut);
    if (s === 'none') return undefined;
    if (s !== 'all') planes.push(s);
  }
  const corners: Vec3[] = [];
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      for (let k = j + 1; k < planes.length; k++) {
        const [a, b, c] = [planes[i], planes[j], planes[k]];
        const p = a && b && c ? meet(a, b, c) : undefined;
        if (!p || planes.some(s => dot(s.n, p) > s.c + ON)) continue;
        if (!corners.some(q => length(sub(p, q)) < ON * 10)) corners.push(p);
      }
    }
  }
  const faces: Face[] = [], kept: HalfSpace[] = [];
  for (const s of planes) {
    const on = corners.filter(p => Math.abs(dot(s.n, p) - s.c) < ON * 10);
    if (on.length < 3 || kept.some(k => near(k.n, s.n) && Math.abs(k.c - s.c) < ON)) continue;
    kept.push(s);
    faces.push({ points: ordered(on, s.n), n: s.n });
  }
  /* thinner than LEAST across any of its faces: nothing */
  const thin = kept.some(s => Math.max(...corners.map(p => s.c - dot(s.n, p))) < LEAST);
  if (faces.length < 4 || thin) return undefined;
  const piece: Piece = Object.freeze({ kind: 'piece' });
  INSIDE.set(piece, { planes: kept, corners, faces });
  return piece;
}

/** the planes that bound a piece */
const planesOf = (piece: Piece): readonly HalfSpace[] => insideOf(piece).planes;
/** the other side of a half-space */
const outside = (s: HalfSpace): HalfSpace => ({ n: scale(s.n, -1), c: -s.c });

/** a piece's volume: a cone from its centre over each face */
function pieceVolume(piece: Piece): number {
  const { corners, faces } = insideOf(piece);
  const c = scale(corners.reduce(add, [0, 0, 0]), 1 / corners.length);
  let six = 0;
  for (const f of faces) {
    const [p0, ...rest] = f.points;
    if (!p0) continue;
    for (let i = 0; i + 1 < rest.length; i++) {
      const p1 = rest[i], p2 = rest[i + 1];
      if (p1 && p2) six += dot(sub(p0, c), cross(sub(p1, c), sub(p2, c)));
    }
  }
  return six / 6;
}

/* ================= SOLIDS ================= */

const BOX_NORMALS: readonly Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1],
  [0, 0, -1]];

/** solids.of: the six planes of a box */
function solidOf(b: Box): Pieces {
  const x = checked(b.x, 'x'), y = checked(b.y, 'y'), h = checked(b.h, 'h');
  const limits = [x[1], -x[0], y[1], -y[0], h[1], -h[0]];
  const cuts = BOX_NORMALS.map((n, i): HalfSpace => ({ n, c: limits[i] ?? 0 }));
  const piece = pieceOf(cuts);
  return piece ? [piece] : [];
}

/** a section's point [first, second] on the axes across an extrusion */
function lift(axis: 'x' | 'y' | 'h', q: Vec2, t: number): Vec3 {
  if (axis === 'x') return [t, q[0], q[1]];
  if (axis === 'y') return [q[0], t, q[1]];
  return [q[0], q[1], t];
}

/** solids.extrude: each polygon's edges as planes along the axis, two planes at its ends */
function extrude(section: Polys, axis: 'x' | 'y' | 'h', along: Range): Pieces {
  const [t0, t1] = checked(along, 'along');
  const k = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const end = (sign: 1 | -1, t: number): HalfSpace => {
    const n: Vec3 = k === 0 ? [sign, 0, 0] : k === 1 ? [0, sign, 0] : [0, 0, sign];
    return { n, c: sign * t };
  };
  return section.flatMap(P => {
    const poly = checkedPoly(P);
    const sum = poly.reduce<Vec2>((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]);
    const centre: Vec2 = [sum[0] / poly.length, sum[1] / poly.length];
    const middle = lift(axis, centre, (t0 + t1) / 2);
    const sides = edgesOf(poly).map(([p, q]): HalfSpace => {
      const a = lift(axis, p, 0), b = lift(axis, q, 0), dir = lift(axis, [0, 0], 1);
      const n = cross(sub(b, a), dir);
      const s: HalfSpace = { n, c: dot(n, a) };
      return dot(n, middle) <= s.c ? s : outside(s);
    });
    const piece = pieceOf([...sides, end(1, t1), end(-1, t0)]);
    return piece ? [piece] : [];
  });
}

/** solids.cut: each piece under its own planes and the cuts */
function cut(S: Pieces, by: readonly HalfSpace[]): Pieces {
  return S.flatMap(piece => {
    const made = pieceOf([...planesOf(piece), ...by]);
    return made ? [made] : [];
  });
}

/** solids.place: each plane turned and moved */
function placeSolid(f: Frame, S: Pieces): Pieces {
  return S.flatMap(piece => {
    const planes = planesOf(piece).map((s): HalfSpace => {
      const n = turned(s.n, f.turn);
      return { n, c: s.c + dot(n, f.at) };
    });
    const made = pieceOf(planes);
    return made ? [made] : [];
  });
}

/** solids.intersect: every pair of pieces, under both their planes */
const intersect = (A: Pieces, B: Pieces): Pieces =>
  A.flatMap(a => B.flatMap(b => cut([a], planesOf(b))));

/** a piece less a piece: the parts outside each of its planes in turn */
function minusPiece(a: Piece, b: Piece): Piece[] {
  if (intersect([a], [b]).length === 0) return [a];
  const pieces: Piece[] = [];
  let rest: Pieces = [a];
  for (const s of planesOf(b)) {
    pieces.push(...cut(rest, [outside(s)]));
    rest = cut(rest, [s]);
    if (rest.length === 0) break;
  }
  return pieces;
}

/** solids.minus: every piece of A less each piece of B in turn */
const minus = (A: Pieces, B: Pieces): Pieces =>
  B.reduce<Pieces>((pieces, b) => pieces.flatMap(a => minusPiece(a, b)), A);

/** solids.union: A, and what of B is not in A (the pieces stay disjoint) */
const union = (A: Pieces, B: Pieces): Pieces => [...A, ...minus(B, A)];

/** solids.split: cut under and over the height */
function split(S: Pieces, h: number): { readonly below: Pieces; readonly above: Pieces } {
  const below = cut(S, [{ n: [0, 0, 1], c: h }]);
  const above = cut(S, [{ n: [0, 0, -1], c: -h }]);
  return { below, above };
}

/** solids.volume */
const volume = (S: Pieces): number => S.reduce((s, piece) => s + pieceVolume(piece), 0);

/** a square far round anything measured: what a section clips */
const PLAN: Poly = [[-1e6, -1e6], [1e6, -1e6], [1e6, 1e6], [-1e6, 1e6]];

/** solids.planAt: each piece's planes met at the height h, as lines in [x, y] */
function planAt(S: Pieces, h: number): Polys {
  return S.flatMap(piece => {
    /* each plane at the height h: a line in the plan */
    const cuts = planesOf(piece).map((s): HalfPlane => {
      const n: Vec2 = [s.n[0], s.n[1]];
      return { n, c: s.c - s.n[2] * h };
    });
    return clip([PLAN], cuts);
  });
}

/** solids.columnAt: each piece's planes bound h over the point; the intervals joined */
function columnAt(S: Pieces, x: number, y: number): readonly Range[] {
  const spans: Range[] = [];
  for (const piece of S) {
    let lo = -Infinity, hi = Infinity;
    for (const s of planesOf(piece)) {
      const left = s.c - s.n[0] * x - s.n[1] * y;
      if (s.n[2] > 1e-9) hi = Math.min(hi, left / s.n[2]);
      else if (s.n[2] < -1e-9) lo = Math.max(lo, left / s.n[2]);
      else if (left < -ON) lo = Infinity;
    }
    if (hi - lo > ON) spans.push([lo, hi]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const joined: Range[] = [];
  for (const span of spans) {
    const last = joined[joined.length - 1];
    const meets = last !== undefined && span[0] - last[1] < LEAST;
    if (last && meets) joined[joined.length - 1] = [last[0], Math.max(last[1], span[1])];
    else joined.push(span);
  }
  return joined;
}

/**
 * solids.faces: each piece's faces, less where a face of another piece lies against it (in the
 * same plane, facing the other way); what is left of a face, in convex parts
 */
function faces(S: Pieces): readonly Face[] {
  const all = S.flatMap(piece => insideOf(piece).faces.map(face => ({ piece, face })));
  return all.flatMap(({ piece, face }) => {
    const P = planeOf(face);
    const against = all.filter(o => o.piece !== piece && facesAgainst(P, o.face)).map(o => o.face);
    if (against.length === 0) return [face];
    const covered = against.flatMap(o => figure(P, o));
    const left = minusRegions(figure(P, face), covered);
    return left.map((poly): Face => ({ points: poly.map(q => to3(P, q)), n: face.n }));
  });
}

/** a face lying in the plane P and facing against it */
function facesAgainst(P: Plane, face: Face): boolean {
  const first = face.points[0];
  if (!first) return false;
  return dot(face.n, P.n) < -1 + 1e-9 && Math.abs(dot(P.n, first) - P.d) < ON * 10;
}

/** solids.bounds */
function bounds(S: Pieces): Box | undefined {
  const points = S.flatMap(piece => insideOf(piece).corners);
  return points.length ? boxAround(points) : undefined;
}

/** solids.heights */
function heights(S: Pieces): Range | undefined {
  const b = bounds(S);
  return b ? b.h : undefined;
}

/* ================= PLANES ================= */

/** planes.of */
function planeOf(face: Face): Plane {
  const n = unit(face.n), p = face.points[0];
  if (!p) throw new Error('geometry: a face without points');
  return { n, d: dot(n, p) };
}

/** a plane's own axes: b up (h laid on it; on a level plane, y), a = b × n */
function axesOf(P: Plane): { readonly a: Vec3; readonly b: Vec3 } {
  const up: Vec3 = Math.abs(P.n[2]) > 1 - 1e-9 ? [0, 1, 0] : [0, 0, 1];
  const b = unit(sub(up, scale(P.n, dot(up, P.n))));
  return { a: cross(b, P.n), b };
}

/** planes.to2 */
function to2(P: Plane, p: Vec3): Vec2 {
  const { a, b } = axesOf(P);
  return [dot(p, a), dot(p, b)];
}

/** planes.to3 */
function to3(P: Plane, q: Vec2): Vec3 {
  const { a, b } = axesOf(P);
  return add(add(scale(P.n, P.d), scale(a, q[0])), scale(b, q[1]));
}

/** planes.figure */
function figure(P: Plane, face: Face): Polys {
  const points = face.points.map(p => to2(P, p));
  const ccw = area2(points) < 0 ? [...points].reverse() : points;
  return solidPoly(ccw) ? [checkedPoly(ccw)] : [];
}

/** planes.cut: the half-space's n split onto the plane's axes; c less its part across */
function planeCut(P: Plane, s: HalfSpace): HalfPlane {
  const { a, b } = axesOf(P);
  const n: Vec2 = [dot(s.n, a), dot(s.n, b)];
  const c = s.c - P.d * dot(s.n, P.n);
  return Math.hypot(n[0], n[1]) < 1e-9 ? { n: [0, 0], c } : { n, c };
}

/* ================= OPAQUE REGIONS AND SOLIDS ================= */

/** what the geometry knows of each region and solid it made: its polygons, its pieces */
const POLYS = new WeakMap<Region, Polys>();
const PIECES = new WeakMap<Solid, Pieces>();

function region(polys: Polys): Region {
  const R: Region = Object.freeze({ kind: 'region' });
  POLYS.set(R, Object.freeze([...polys]));
  return R;
}

function polysOf(R: Region): Polys {
  const polys = POLYS.get(R);
  if (!polys) throw new Error('geometry: a region the geometry did not make');
  return polys;
}

function solid(pieces: Pieces): Solid {
  const S: Solid = Object.freeze({ kind: 'solid' });
  PIECES.set(S, Object.freeze([...pieces]));
  return S;
}

function piecesOf(S: Solid): Pieces {
  const pieces = PIECES.get(S);
  if (!pieces) throw new Error('geometry: a solid the geometry did not make');
  return pieces;
}

/** regions.polygon: one polygon, checked */
function polygon(P: Poly): Region {
  const poly = checkedPoly(P);
  return region(solidPoly(poly) ? [poly] : []);
}

/** regions.union: A, and what of B is not in A (the polygons stay disjoint) */
const unionPolys = (A: Polys, B: Polys): Polys => [...A, ...minusRegions(B, A)];

/* ================= THE MODULE ================= */

export const geometry: Geometry = {
  frame: { place, unplace, compose, anchorAt, box: placeBox },
  box: { minus: boxesMinus, volume: boxesVolume },
  rect: { minus: rectsMinus, area: rectsArea, edges: rectsEdges },
  region: {
    of: r => region(regionOf(r)),
    polygon,
    empty: R => polysOf(R).length === 0,
    polys: R => polysOf(R),
    clip: (R, cuts) => region(clip(polysOf(R), cuts)),
    intersect: (A, B) => region(intersectRegions(polysOf(A), polysOf(B))),
    minus: (A, B) => region(minusRegions(polysOf(A), polysOf(B))),
    union: (A, B) => region(unionPolys(polysOf(A), polysOf(B))),
    area: R => regionArea(polysOf(R)),
    outline: R => outline(polysOf(R))
  },
  slope: { heightAt, under },
  solid: {
    of: b => solid(solidOf(b)),
    empty: S => piecesOf(S).length === 0,
    extrude: (section, axis, along) => solid(extrude(polysOf(section), axis, along)),
    cut: (S, by) => solid(cut(piecesOf(S), by)),
    place: (f, S) => solid(placeSolid(f, piecesOf(S))),
    intersect: (A, B) => solid(intersect(piecesOf(A), piecesOf(B))),
    minus: (A, B) => solid(minus(piecesOf(A), piecesOf(B))),
    union: (A, B) => solid(union(piecesOf(A), piecesOf(B))),
    split(S, h) {
      const { below, above } = split(piecesOf(S), h);
      return { below: solid(below), above: solid(above) };
    },
    volume: S => volume(piecesOf(S)),
    planAt: (S, h) => region(planAt(piecesOf(S), h)),
    columnAt: (S, x, y) => columnAt(piecesOf(S), x, y),
    faces: S => faces(piecesOf(S)),
    bounds: S => bounds(piecesOf(S)),
    heights: S => heights(piecesOf(S))
  },
  plane: { of: planeOf, to2, to3, figure: (P, face) => region(figure(P, face)), cut: planeCut },
  vec: { add, sub, scale, dot, cross, unit, near }
};
