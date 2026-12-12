// ts/src/core/geometry.ts: core/geometry, implemented. Its contract: ts/api/core/geometry.ts.
//
// Figures in a plane: convex polygons clipped by half-planes (the prototype's way). Solids: each
// convex piece the points under a few planes (half-spaces); its corners and faces worked out when
// it is made and kept beside it, unseen (a convex piece is opaque to the rest of the project).

import type {
  Box, Convex, Edge, Face, Frame, Geometry, HalfPlane, HalfSpace, Plane, Poly, Range, Rect,
  Region, Slope, Solid, Turn, Vec2, Vec3
} from '../../api/core/geometry';

const MM = 1;
/** a point on a plane: within this of it (rounding, not the house's tolerance) */
const ON = 1e-4;

/* ================= VECTORS ================= */

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(a: Vec3): Vec3 {
  const L = length(a);
  if (L < 1e-3) throw new Error('geometry: no direction of a vector this short');
  return scale(a, 1 / L);
}

const near = (a: Vec3, b: Vec3): boolean => length(sub(a, b)) < MM;

/* ================= RANGES ================= */

function checked(r: Range, what: string): Range {
  if (!(r[0] <= r[1])) throw new Error(`geometry: ${what} [${r[0]}, ${r[1]}] upside down`);
  return r;
}

const wide = (r: Range): boolean => r[1] - r[0] >= MM;

/* ================= PLACING ================= */

function turned(v: Vec3, turn: Turn): Vec3 {
  const [x, y, h] = v;
  if (turn === 1) return [-y, x, h];
  if (turn === 2) return [-x, -y, h];
  if (turn === 3) return [y, -x, h];
  return [x, y, h];
}

function turnOf(n: number): Turn {
  const t = ((n % 4) + 4) % 4;
  return t === 1 ? 1 : t === 2 ? 2 : t === 3 ? 3 : 0;
}

const place = (f: Frame, p: Vec3): Vec3 => add(turned(p, f.turn), f.at);
const unplace = (f: Frame, p: Vec3): Vec3 => turned(sub(p, f.at), turnOf(4 - f.turn));

function compose(parent: Frame, child: Frame): Frame {
  const at = place(parent, child.at);
  const turn = turnOf(parent.turn + child.turn);
  return { at, turn };
}

function anchorAt(point: Vec3, anchor: Vec3, turn: Turn): Frame {
  const at = sub(point, turned(anchor, turn));
  return { at, turn };
}

function boxAround(points: readonly Vec3[]): Box {
  const along = (k: 0 | 1 | 2): Range => {
    const values = points.map(p => p[k]);
    return [Math.min(...values), Math.max(...values)];
  };
  return { x: along(0), y: along(1), h: along(2) };
}

function corners(b: Box): Vec3[] {
  const out: Vec3[] = [];
  for (const x of b.x) for (const y of b.y) for (const h of b.h) out.push([x, y, h]);
  return out;
}

const placeBox = (f: Frame, b: Box): Box => boxAround(corners(b).map(p => place(f, p)));

/* ================= POLYGONS ================= */

const area2 = (P: readonly Vec2[]): number => {
  let twice = 0;
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length] ?? p;
    twice += p[0] * q[1] - q[0] * p[1];
  });
  return twice / 2;
};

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

/** something left of a polygon: an area of MM² at least, wider than MM */
function solidPoly(P: readonly Vec2[]): boolean {
  if (P.length < 3) return false;
  const A = area2(P);
  if (A < MM * MM) return false;
  const longest = Math.max(...edgesOf(P).map(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1])));
  return (2 * A) / longest >= MM;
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

function intersectPolys(A: Poly, B: Poly): Poly[] {
  let P: Vec2[] = [...A];
  for (const [p, q] of edgesOf(B)) P = clipPoly(P, leftOf(p, q));
  return solidPoly(P) ? [P] : [];
}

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

function regionOf(r: Rect): Region {
  const a = checked(r.a, 'a'), b = checked(r.b, 'b');
  if (!wide(a) || !wide(b)) return [];
  return [[[a[0], b[0]], [a[1], b[0]], [a[1], b[1]], [a[0], b[1]]]];
}

function clip(R: Region, cuts: readonly HalfPlane[]): Region {
  return R.flatMap(P => {
    const piece = cuts.reduce<Vec2[]>((Q, cut) => clipPoly(Q, cut), [...P]);
    return solidPoly(piece) ? [piece] : [];
  });
}

const intersectRegions = (A: Region, B: Region): Region =>
  A.flatMap(a => B.flatMap(b => intersectPolys(a, b)));

const minusRegions = (A: Region, B: Region): Region =>
  B.reduce<Region>((pieces, b) => pieces.flatMap(p => minusPoly(p, b)), A);

const regionArea = (R: Region): number => R.reduce((s, P) => s + area2(P), 0);

/** the parts of the segment p → q no edge running against it covers */
function outline(R: Region): readonly (readonly [Vec2, Vec2])[] {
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

function rectsMinus(rects: readonly Rect[], holes: readonly Rect[]): readonly Rect[] {
  const one = (r: Rect, c: Rect): Rect[] => {
    const a0 = Math.max(r.a[0], c.a[0]), a1 = Math.min(r.a[1], c.a[1]);
    const b0 = Math.max(r.b[0], c.b[0]), b1 = Math.min(r.b[1], c.b[1]);
    if (a1 - a0 < MM || b1 - b0 < MM) return [r];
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

const rectsArea = (rects: readonly Rect[]): number =>
  rects.reduce((s, r) => s + (r.a[1] - r.a[0]) * (r.b[1] - r.b[0]), 0);

function rectsEdges(rects: readonly Rect[]): readonly Edge[] {
  const out: Edge[] = [];
  for (const q of rects) {
    const sides: Edge[] = [
      { along: 'a', at: q.b[0], span: q.a, inward: 1 },
      { along: 'a', at: q.b[1], span: q.a, inward: -1 },
      { along: 'b', at: q.a[0], span: q.b, inward: 1 },
      { along: 'b', at: q.a[1], span: q.b, inward: -1 }
    ];
    for (const side of sides) {
      let spans: Range[] = [side.span];
      for (const o of rects) {
        if (o === q) continue;
        const across = side.along === 'a' ? o.b : o.a, span = side.along === 'a' ? o.a : o.b;
        const beyond = side.inward > 0 ? across[1] : across[0];
        if (Math.abs(beyond - side.at) > MM) continue;
        const cutOut = ([a, b]: Range): Range[] =>
          [[a, Math.min(b, span[0])], [Math.max(a, span[1]), b]];
        spans = spans.flatMap(cutOut).filter(r => wide(r));
      }
      for (const span of spans) out.push({ ...side, span });
    }
  }
  return out;
}

function boxesMinus(boxes: readonly Box[], holes: readonly Box[]): readonly Box[] {
  const one = (b: Box, c: Box): Box[] => {
    const x0 = Math.max(b.x[0], c.x[0]), x1 = Math.min(b.x[1], c.x[1]);
    const common = rectsMinus([{ a: b.y, b: b.h }], [{ a: c.y, b: c.h }]);
    const touched = x1 - x0 >= MM && rectsArea(common) < rectsArea([{ a: b.y, b: b.h }]);
    if (!touched) return [b];
    const ends: Box[] = [{ ...b, x: [b.x[0], x0] }, { ...b, x: [x1, b.x[1]] }];
    const across = common.map((r): Box => ({ x: [x0, x1], y: r.a, h: r.b }));
    return [...ends.filter(e => wide(e.x)), ...across];
  };
  return holes.reduce<readonly Box[]>((rest, c) => rest.flatMap(b => one(b, c)), boxes);
}

const boxesVolume = (boxes: readonly Box[]): number => boxes.reduce((s, b) => {
  const dx = b.x[1] - b.x[0], dy = b.y[1] - b.y[0], dh = b.h[1] - b.h[0];
  return s + dx * dy * dh;
}, 0);

/* ================= SLOPES ================= */

const heightAt = (l: Slope, y: number): number => l.a + l.s * y;
/** h ≤ a + s · y, as −s · y + h ≤ a */
const under = (l: Slope): HalfSpace => ({ n: [0, -l.s, 1], c: l.a });

/* ================= CONVEX PIECES ================= */

/** what the geometry keeps of a piece: its planes (n of length 1), corners, faces */
interface Inside { readonly planes: readonly HalfSpace[]; readonly corners: readonly Vec3[];
  readonly faces: readonly Face[] }

const INSIDE = new WeakMap<Convex, Inside>();

function insideOf(piece: Convex): Inside {
  const inside = INSIDE.get(piece);
  if (!inside) throw new Error('geometry: a convex piece the geometry did not make');
  return inside;
}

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

/** a piece of the points under every plane: undefined when less than MM of it is left */
function convex(cuts: readonly HalfSpace[]): Convex | undefined {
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
  /* thinner than MM across any of its faces: nothing */
  const thin = kept.some(s => Math.max(...corners.map(p => s.c - dot(s.n, p))) < MM);
  if (faces.length < 4 || thin) return undefined;
  const piece: Convex = Object.freeze({ kind: 'convex' });
  INSIDE.set(piece, { planes: kept, corners, faces });
  return piece;
}

const planesOf = (piece: Convex): readonly HalfSpace[] => insideOf(piece).planes;
const outside = (s: HalfSpace): HalfSpace => ({ n: scale(s.n, -1), c: -s.c });

function pieceVolume(piece: Convex): number {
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

function solidOf(b: Box): Solid {
  const x = checked(b.x, 'x'), y = checked(b.y, 'y'), h = checked(b.h, 'h');
  const limits = [x[1], -x[0], y[1], -y[0], h[1], -h[0]];
  const cuts = BOX_NORMALS.map((n, i): HalfSpace => ({ n, c: limits[i] ?? 0 }));
  const piece = convex(cuts);
  return piece ? [piece] : [];
}

/** a section's point [first, second] on the axes across an extrusion */
function lift(axis: 'x' | 'y' | 'h', q: Vec2, t: number): Vec3 {
  if (axis === 'x') return [t, q[0], q[1]];
  if (axis === 'y') return [q[0], t, q[1]];
  return [q[0], q[1], t];
}

function extrude(section: Region, axis: 'x' | 'y' | 'h', along: Range): Solid {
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
    const piece = convex([...sides, end(1, t1), end(-1, t0)]);
    return piece ? [piece] : [];
  });
}

function cut(S: Solid, by: readonly HalfSpace[]): Solid {
  return S.flatMap(piece => {
    const made = convex([...planesOf(piece), ...by]);
    return made ? [made] : [];
  });
}

function placeSolid(f: Frame, S: Solid): Solid {
  return S.flatMap(piece => {
    const planes = planesOf(piece).map((s): HalfSpace => {
      const n = turned(s.n, f.turn);
      return { n, c: s.c + dot(n, f.at) };
    });
    const made = convex(planes);
    return made ? [made] : [];
  });
}

const intersect = (A: Solid, B: Solid): Solid =>
  A.flatMap(a => B.flatMap(b => cut([a], planesOf(b))));

/** a piece less a piece: the parts outside each of its planes in turn */
function minusPiece(a: Convex, b: Convex): Convex[] {
  if (intersect([a], [b]).length === 0) return [a];
  const pieces: Convex[] = [];
  let rest: Solid = [a];
  for (const s of planesOf(b)) {
    pieces.push(...cut(rest, [outside(s)]));
    rest = cut(rest, [s]);
    if (rest.length === 0) break;
  }
  return pieces;
}

const minus = (A: Solid, B: Solid): Solid =>
  B.reduce<Solid>((pieces, b) => pieces.flatMap(a => minusPiece(a, b)), A);

const union = (A: Solid, B: Solid): Solid => [...A, ...minus(B, A)];

function split(S: Solid, h: number): { readonly below: Solid; readonly above: Solid } {
  const below = cut(S, [{ n: [0, 0, 1], c: h }]);
  const above = cut(S, [{ n: [0, 0, -1], c: -h }]);
  return { below, above };
}

const volume = (S: Solid): number => S.reduce((s, piece) => s + pieceVolume(piece), 0);

/** a big square round the house: what a plan cut clips */
const PLAN: Poly = [[-1e6, -1e6], [1e6, -1e6], [1e6, 1e6], [-1e6, 1e6]];

function planAt(S: Solid, h: number): Region {
  return S.flatMap(piece => {
    /* each plane at the height h: a line in the plan */
    const cuts = planesOf(piece).map((s): HalfPlane => {
      const n: Vec2 = [s.n[0], s.n[1]];
      return { n, c: s.c - s.n[2] * h };
    });
    return clip([PLAN], cuts);
  });
}

function columnAt(S: Solid, x: number, y: number): readonly Range[] {
  const spans: Range[] = [];
  for (const piece of S) {
    let lo = -Infinity, hi = Infinity;
    for (const s of planesOf(piece)) {
      const room = s.c - s.n[0] * x - s.n[1] * y;
      if (s.n[2] > 1e-9) hi = Math.min(hi, room / s.n[2]);
      else if (s.n[2] < -1e-9) lo = Math.max(lo, room / s.n[2]);
      else if (room < -ON) lo = Infinity;
    }
    if (hi - lo > ON) spans.push([lo, hi]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const joined: Range[] = [];
  for (const span of spans) {
    const last = joined[joined.length - 1];
    const meets = last !== undefined && span[0] - last[1] < MM;
    if (last && meets) joined[joined.length - 1] = [last[0], Math.max(last[1], span[1])];
    else joined.push(span);
  }
  return joined;
}

const faces = (S: Solid): readonly Face[] => S.flatMap(piece => insideOf(piece).faces);

function bounds(S: Solid): Box | undefined {
  const points = S.flatMap(piece => insideOf(piece).corners);
  return points.length ? boxAround(points) : undefined;
}

function heights(S: Solid): Range | undefined {
  const b = bounds(S);
  return b ? b.h : undefined;
}

/* ================= PLANES ================= */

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

function to2(P: Plane, p: Vec3): Vec2 {
  const { a, b } = axesOf(P);
  return [dot(p, a), dot(p, b)];
}

function to3(P: Plane, q: Vec2): Vec3 {
  const { a, b } = axesOf(P);
  return add(add(scale(P.n, P.d), scale(a, q[0])), scale(b, q[1]));
}

function figure(P: Plane, face: Face): Region {
  const points = face.points.map(p => to2(P, p));
  const ccw = area2(points) < 0 ? [...points].reverse() : points;
  return solidPoly(ccw) ? [checkedPoly(ccw)] : [];
}

function planeCut(P: Plane, s: HalfSpace): HalfPlane {
  const { a, b } = axesOf(P);
  const n: Vec2 = [dot(s.n, a), dot(s.n, b)];
  const c = s.c - P.d * dot(s.n, P.n);
  return Math.hypot(n[0], n[1]) < 1e-9 ? { n: [0, 0], c } : { n, c };
}

/* ================= THE MODULE ================= */

export const geometry: Geometry = {
  MM,
  frame: { place, unplace, compose, anchorAt, box: placeBox },
  box: { minus: boxesMinus, volume: boxesVolume },
  rect: { minus: rectsMinus, area: rectsArea, edges: rectsEdges },
  region: {
    of: regionOf, clip, intersect: intersectRegions, minus: minusRegions, area: regionArea, outline
  },
  slope: { heightAt, under },
  solid: {
    of: solidOf, extrude, cut, place: placeSolid, intersect, minus, union, split, volume, planAt,
    columnAt, faces, bounds, heights
  },
  plane: { of: planeOf, to2, to3, figure, cut: planeCut },
  vec: { add, sub, scale, dot, cross, unit, near }
};
