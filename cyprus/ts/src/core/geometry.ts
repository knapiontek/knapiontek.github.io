// ts/src/core/geometry.ts: core/geometry, implemented. Its contract: api/core/geometry.d.ts.
//
// Figures in a plane: convex polygons, clipped by half-planes one edge at a time.
// Solids: each convex piece is the points under a few planes (half-spaces); its corners and faces
// are worked out when it is made and kept beside it, unseen: a piece is opaque outside this file.

import type {
  Box, Face, LocalAxes, Geometry, HalfPlane, HalfSpace, Plane, Polygon, Range, Rect, Region,
  Slope, Solid, Turn, Vec2, Vec3
} from '../../api/core/geometry.js';

/** the least size: thinner than this is no shape, points nearer than it are one */
const LEAST = 1;
/** a region's inside: disjoint convex polygons */
type Polygons = readonly Polygon[];
/** one convex piece of a solid; what is known of it is kept in INSIDE */
interface Piece { readonly kind: 'piece' }
/** a solid's inside: disjoint convex pieces */
type Pieces = readonly Piece[];
/** a point on a plane: within this of it (rounding error, not LEAST) */
const TOLERANCE = 1e-4;

/* ================= VECTORS ================= */

const add = (first: Vec3, second: Vec3): Vec3 =>
  [first[0] + second[0], first[1] + second[1], first[2] + second[2]];
const subtract = (from: Vec3, vector: Vec3): Vec3 =>
  [from[0] - vector[0], from[1] - vector[1], from[2] - vector[2]];
const scale = (vector: Vec3, factor: number): Vec3 =>
  [vector[0] * factor, vector[1] * factor, vector[2] * factor];
const dot = (first: Vec3, second: Vec3): number =>
  first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
const length = (vector: Vec3): number => Math.hypot(vector[0], vector[1], vector[2]);

function cross(first: Vec3, second: Vec3): Vec3 {
  const x = first[1] * second[2] - first[2] * second[1];
  const y = first[2] * second[0] - first[0] * second[2];
  const h = first[0] * second[1] - first[1] * second[0];
  return [x, y, h];
}

/** the vector at length 1 */
function unit(vector: Vec3): Vec3 {
  const size = length(vector);
  if (size < 1e-3) throw new Error('geometry: no direction of a vector this short');
  return scale(vector, 1 / size);
}

/** nearer than LEAST */
const near = (first: Vec3, second: Vec3): boolean => length(subtract(first, second)) < LEAST;

/** number.near */
const nearNumbers = (first: number, second: number): boolean =>
  Math.abs(first - second) < LEAST;

/* ================= RANGES ================= */

/** a range as given, or it throws when upside down */
function checked(range: Range, what: string): Range {
  if (!(range[0] <= range[1])) {
    throw new Error(`geometry: ${what} [${range[0]}, ${range[1]}] upside down`);
  }
  return range;
}

/** at least LEAST long */
const wide = (range: Range): boolean => range[1] - range[0] >= LEAST;

/* ================= PLACING ================= */

/** a vector turned by quarter turns about h */
function turned(vector: Vec3, turn: Turn): Vec3 {
  const [x, y, h] = vector;
  if (turn === 1) return [-y, x, h];
  if (turn === 2) return [-x, -y, h];
  if (turn === 3) return [y, -x, h];
  return [x, y, h];
}

/** any whole number of quarter turns, as 0 … 3 */
function turnOf(quarters: number): Turn {
  const turns = ((quarters % 4) + 4) % 4;
  return turns === 1 ? 1 : turns === 2 ? 2 : turns === 3 ? 3 : 0;
}

/** axes.place */
const place = (axes: LocalAxes, point: Vec3): Vec3 => add(turned(point, axes.turn), axes.offset);
/** axes.rotate */
const rotate = (axes: LocalAxes, direction: Vec3): Vec3 => turned(direction, axes.turn);

/** axes.inverse: turned back, and its zero where the parent's zero lies in its axes */
function inverse(axes: LocalAxes): LocalAxes {
  const turn = turnOf(4 - axes.turn);
  const offset = scale(turned(axes.offset, turn), -1);
  return { offset, turn };
}

/** axes.compose */
function compose(parent: LocalAxes, child: LocalAxes): LocalAxes {
  const offset = place(parent, child.offset);
  const turn = turnOf(parent.turn + child.turn);
  return { offset, turn };
}

/** axes.anchorAt: the zero is the point less the anchor, turned */
function anchorAt(point: Vec3, anchor: Vec3, turn: Turn): LocalAxes {
  const offset = subtract(point, turned(anchor, turn));
  return { offset, turn };
}

/** the least box round points */
function boxAround(points: readonly Vec3[]): Box {
  const along = (axis: 0 | 1 | 2): Range => {
    const values = points.map(point => point[axis]);
    return [Math.min(...values), Math.max(...values)];
  };
  return { x: along(0), y: along(1), h: along(2) };
}

/** a box's eight corners */
function boxCorners(box: Box): Vec3[] {
  const out: Vec3[] = [];
  for (const x of box.x) for (const y of box.y) for (const h of box.h) out.push([x, y, h]);
  return out;
}

/** axes.placeBox: the box round the placed corners */
const placeBox = (axes: LocalAxes, box: Box): Box =>
  boxAround(boxCorners(box).map(corner => place(axes, corner)));

/* ================= POLYGONS ================= */

/** a polygon's area, signed: > 0 counter-clockwise */
const signedArea = (polygon: readonly Vec2[]): number => {
  let twice = 0;
  polygon.forEach((point, i) => {
    const next = polygon[(i + 1) % polygon.length] ?? point;
    twice += point[0] * next[1] - next[0] * point[1];
  });
  return twice / 2;
};

/** a polygon's edges, each [from, to], the last back to the first */
function edgesOf<Point>(polygon: readonly Point[]): (readonly [Point, Point])[] {
  const out: (readonly [Point, Point])[] = [];
  polygon.forEach((point, i) => {
    const next = polygon[(i + 1) % polygon.length];
    if (next !== undefined) out.push([point, next]);
  });
  return out;
}

/** a polygon as the contract wants it: convex, counter-clockwise; else it throws */
function checkedPolygon(polygon: readonly Vec2[]): Polygon {
  if (polygon.length < 3) throw new Error('geometry: a polygon of fewer than three points');
  if (signedArea(polygon) < 0) throw new Error('geometry: a polygon clockwise');
  for (const [i, point] of polygon.entries()) {
    const next = polygon[(i + 1) % polygon.length] ?? point;
    const after = polygon[(i + 2) % polygon.length] ?? point;
    const first: Vec2 = [next[0] - point[0], next[1] - point[1]];
    const second: Vec2 = [after[0] - next[0], after[1] - next[1]];
    const bend = first[0] * second[1] - first[1] * second[0];
    if (bend < -TOLERANCE * Math.hypot(first[0], first[1])) {
      throw new Error('geometry: a polygon not convex');
    }
  }
  return polygon;
}

/** something left of a polygon: an area of LEAST² at least, wider than LEAST */
function isSolidPolygon(polygon: readonly Vec2[]): boolean {
  if (polygon.length < 3) return false;
  const area = signedArea(polygon);
  if (area < LEAST * LEAST) return false;
  const sides = edgesOf(polygon).map(([from, to]) => Math.hypot(to[0] - from[0], to[1] - from[1]));
  const longest = Math.max(...sides);
  return (2 * area) / longest >= LEAST;
}

/** the part of a polygon on the inner side of the cut: normal · point ≤ offset */
function clipPolygon(polygon: readonly Vec2[], cut: HalfPlane): Vec2[] {
  const size = Math.hypot(cut.normal[0], cut.normal[1]);
  if (size < 1e-9) return cut.offset >= 0 ? [...polygon] : [];
  const inside = (point: Vec2): number =>
    (cut.offset - cut.normal[0] * point[0] - cut.normal[1] * point[1]) / size;
  const out: Vec2[] = [];
  for (const [from, to] of edgesOf(polygon)) {
    const insideFrom = inside(from);
    const insideTo = inside(to);
    if (insideFrom >= -TOLERANCE) out.push(from);
    const crossesOut = insideFrom > TOLERANCE && insideTo < -TOLERANCE;
    const crossesIn = insideFrom < -TOLERANCE && insideTo > TOLERANCE;
    if (crossesOut || crossesIn) {
      const share = insideFrom / (insideFrom - insideTo);
      out.push([from[0] + share * (to[0] - from[0]), from[1] + share * (to[1] - from[1])]);
    }
  }
  return out;
}

/** the half-plane on the left of the edge from → to (inside a counter-clockwise polygon) */
function leftOf(from: Vec2, to: Vec2): HalfPlane {
  const normal: Vec2 = [to[1] - from[1], from[0] - to[0]];
  return { normal, offset: normal[0] * from[0] + normal[1] * from[1] };
}

/** the other side of a half-plane */
const outsideOf = (halfPlane: HalfPlane): HalfPlane =>
  ({ normal: [-halfPlane.normal[0], -halfPlane.normal[1]], offset: -halfPlane.offset });

/** two convex polygons' common part: the first clipped by each edge of the second */
function intersectPolygons(first: Polygon, second: Polygon): Polygon[] {
  let clipped: Vec2[] = [...first];
  for (const [from, to] of edgesOf(second)) clipped = clipPolygon(clipped, leftOf(from, to));
  return isSolidPolygon(clipped) ? [clipped] : [];
}

/** a convex polygon less another: the parts of it outside each edge of the cut in turn */
function minusPolygon(polygon: Polygon, cut: Polygon): Polygon[] {
  if (intersectPolygons(polygon, cut).length === 0) return [polygon];
  const pieces: Polygon[] = [];
  let rest: Vec2[] = [...polygon];
  for (const [from, to] of edgesOf(cut)) {
    const edge = leftOf(from, to);
    const outer = clipPolygon(rest, outsideOf(edge));
    if (isSolidPolygon(outer)) pieces.push(outer);
    rest = clipPolygon(rest, edge);
    if (rest.length < 3) break;
  }
  return pieces;
}

/* ================= REGIONS ================= */

/** region.ofRect */
function polygonsOfRect(rect: Rect): Polygons {
  const x = checked(rect.x, 'x');
  const y = checked(rect.y, 'y');
  if (!wide(x) || !wide(y)) return [];
  return [[[x[0], y[0]], [x[1], y[0]], [x[1], y[1]], [x[0], y[1]]]];
}

/** region.clip: each polygon by each cut */
function clipPolygons(polygons: Polygons, cuts: readonly HalfPlane[]): Polygons {
  return polygons.flatMap(polygon => {
    const piece = cuts.reduce<Vec2[]>((clipped, cut) => clipPolygon(clipped, cut), [...polygon]);
    return isSolidPolygon(piece) ? [piece] : [];
  });
}

/** region.intersect: every pair of polygons */
const intersectRegions = (first: Polygons, second: Polygons): Polygons =>
  first.flatMap(one => second.flatMap(other => intersectPolygons(one, other)));

/** region.minus: every polygon of the region less each of the cut in turn */
const minusRegions = (region: Polygons, cut: Polygons): Polygons =>
  cut.reduce<Polygons>((rest, hole) => rest.flatMap(piece => minusPolygon(piece, hole)), region);

/** region.area */
const regionArea = (polygons: Polygons): number =>
  polygons.reduce((sum, polygon) => sum + signedArea(polygon), 0);

/**
 * region.outline: every edge, less where an edge of another polygon runs back over it (two
 * pieces side by side share it the opposite ways)
 */
function outlineOf(polygons: Polygons): readonly (readonly [Vec2, Vec2])[] {
  const edges = polygons.flatMap(polygon => edgesOf(polygon));
  const out: (readonly [Vec2, Vec2])[] = [];
  for (const [from, to] of edges) {
    const direction: Vec2 = [to[0] - from[0], to[1] - from[1]];
    const size = Math.hypot(direction[0], direction[1]);
    const along = (point: Vec2): number =>
      ((point[0] - from[0]) * direction[0] + (point[1] - from[1]) * direction[1]) / size;
    const off = (point: Vec2): number =>
      ((point[0] - from[0]) * direction[1] - (point[1] - from[1]) * direction[0]) / size;
    let spans: Range[] = [[0, size]];
    for (const [otherFrom, otherTo] of edges) {
      const otherDirection: Vec2 = [otherTo[0] - otherFrom[0], otherTo[1] - otherFrom[1]];
      const back = otherDirection[0] * direction[0] + otherDirection[1] * direction[1] < 0;
      const onIt = Math.abs(off(otherFrom)) <= TOLERANCE && Math.abs(off(otherTo)) <= TOLERANCE;
      if (!back || !onIt) continue;
      const low = Math.min(along(otherFrom), along(otherTo));
      const high = Math.max(along(otherFrom), along(otherTo));
      const less = ([start, end]: Range): Range[] =>
        [[start, Math.min(end, low)], [Math.max(start, high), end]];
      spans = spans.flatMap(less).filter(([start, end]) => end - start > TOLERANCE);
    }
    for (const [start, end] of spans) {
      const at = (distance: number): Vec2 =>
        [from[0] + (direction[0] * distance) / size, from[1] + (direction[1] * distance) / size];
      out.push([at(start), at(end)]);
    }
  }
  return joined(out);
}

/** segments joined where one ends where the next begins, running the same way */
function joined(segments: readonly (readonly [Vec2, Vec2])[]): (readonly [Vec2, Vec2])[] {
  const out = [...segments];
  const same = (first: Vec2, second: Vec2): boolean =>
    Math.hypot(first[0] - second[0], first[1] - second[1]) < TOLERANCE * 10;
  const parallel = (first: readonly [Vec2, Vec2], second: readonly [Vec2, Vec2]): boolean => {
    const one: Vec2 = [first[1][0] - first[0][0], first[1][1] - first[0][1]];
    const other: Vec2 = [second[1][0] - second[0][0], second[1][1] - second[0][1]];
    const crossed = one[0] * other[1] - one[1] * other[0];
    const along = one[0] * other[0] + one[1] * other[1];
    const sizes = Math.hypot(one[0], one[1]) * Math.hypot(other[0], other[1]);
    return along > 0 && Math.abs(crossed) < TOLERANCE * sizes;
  };
  for (let i = 0; i < out.length; i++) {
    for (let j = 0; j < out.length; j++) {
      const current = out[i];
      const next = out[j];
      const meets = current && next && same(current[1], next[0]) && parallel(current, next);
      if (i === j || !current || !next || !meets) continue;
      out[i] = [current[0], next[1]];
      out.splice(j, 1);
      if (j < i) i--;
      j = -1;
    }
  }
  return out;
}

/* ================= RECTANGLES ================= */

/** rect.minus: each hole cuts a rectangle into up to four round it */
function rectsMinus(rects: readonly Rect[], holes: readonly Rect[]): readonly Rect[] {
  const less = (rect: Rect, hole: Rect): Rect[] => {
    const xLow = Math.max(rect.x[0], hole.x[0]);
    const xHigh = Math.min(rect.x[1], hole.x[1]);
    const yLow = Math.max(rect.y[0], hole.y[0]);
    const yHigh = Math.min(rect.y[1], hole.y[1]);
    if (xHigh - xLow < LEAST || yHigh - yLow < LEAST) return [rect];
    const pieces: Rect[] = [
      { x: [rect.x[0], xLow], y: rect.y },
      { x: [xHigh, rect.x[1]], y: rect.y },
      { x: [xLow, xHigh], y: [rect.y[0], yLow] },
      { x: [xLow, xHigh], y: [yHigh, rect.y[1]] }
    ];
    return pieces.filter(piece => wide(piece.x) && wide(piece.y));
  };
  return holes.reduce<readonly Rect[]>((rest, hole) => rest.flatMap(rect => less(rect, hole)),
    rects);
}

/* ================= SLOPES ================= */

/** slope.heightAt */
const heightAt = (slope: Slope, y: number): number => slope.height + slope.rise * y;

/** slope.under: h ≤ height + rise · y, written −rise · y + h ≤ height */
const under = (slope: Slope): HalfSpace => ({ normal: [0, -slope.rise, 1], offset: slope.height });

/* ================= CONVEX PIECES ================= */

/** what the geometry keeps of a piece: its planes (normals of length 1), corners, faces */
interface Inside {
  readonly planes: readonly HalfSpace[];
  readonly corners: readonly Vec3[];
  readonly faces: readonly Face[];
}

const INSIDE = new WeakMap<Piece, Inside>();

/** what is kept of a piece; a piece made elsewhere throws */
function insideOf(piece: Piece): Inside {
  const inside = INSIDE.get(piece);
  if (!inside) throw new Error('geometry: a convex piece the geometry did not make');
  return inside;
}

/** a half-space with a normal of length 1; one with no normal: all of space or none */
function normalized(halfSpace: HalfSpace): HalfSpace | 'all' | 'none' {
  const size = length(halfSpace.normal);
  if (size < 1e-9) return halfSpace.offset >= 0 ? 'all' : 'none';
  return { normal: scale(halfSpace.normal, 1 / size), offset: halfSpace.offset / size };
}

/** where three planes meet; undefined: two of them run alike */
function meet(first: HalfSpace, second: HalfSpace, third: HalfSpace): Vec3 | undefined {
  const secondByThird = cross(second.normal, third.normal);
  const determinant = dot(first.normal, secondByThird);
  if (Math.abs(determinant) < 1e-9) return undefined;
  const fromFirst = scale(secondByThird, first.offset);
  const fromSecond = scale(cross(third.normal, first.normal), second.offset);
  const fromThird = scale(cross(first.normal, second.normal), third.offset);
  return scale(add(add(fromFirst, fromSecond), fromThird), 1 / determinant);
}

/** a plane's corners in turn round it, counter-clockwise seen from outside */
function ordered(points: readonly Vec3[], normal: Vec3): Vec3[] {
  const centre = scale(points.reduce(add, [0, 0, 0]), 1 / points.length);
  const across = unit(subtract(points[0] ?? centre, centre));
  const up = cross(normal, across);
  const angle = (point: Vec3): number =>
    Math.atan2(dot(subtract(point, centre), up), dot(subtract(point, centre), across));
  return [...points].sort((first, second) => angle(first) - angle(second));
}

/** the corners of planes: where each three meet, under all the others */
function cornersOf(planes: readonly HalfSpace[]): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      for (let k = j + 1; k < planes.length; k++) {
        const [one, two, three] = [planes[i], planes[j], planes[k]];
        const corner = one && two && three ? meet(one, two, three) : undefined;
        if (!corner) continue;
        const beyond = planes.some(plane => dot(plane.normal, corner) > plane.offset + TOLERANCE);
        const known = out.some(other => length(subtract(corner, other)) < TOLERANCE * 10);
        if (!beyond && !known) out.push(corner);
      }
    }
  }
  return out;
}

/**
 * the one convex piece under every cut: its planes, corners and faces worked out and kept;
 * undefined when nothing is left, or less than LEAST across
 */
function pieceOf(cuts: readonly HalfSpace[]): Piece | undefined {
  const planes: HalfSpace[] = [];
  for (const cut of cuts) {
    const plane = normalized(cut);
    if (plane === 'none') return undefined;
    if (plane !== 'all') planes.push(plane);
  }
  const corners = cornersOf(planes);
  const faces: Face[] = [];
  const kept: HalfSpace[] = [];
  for (const plane of planes) {
    const onIt = corners.filter(corner =>
      Math.abs(dot(plane.normal, corner) - plane.offset) < TOLERANCE * 10);
    const twice = kept.some(other =>
      near(other.normal, plane.normal) && Math.abs(other.offset - plane.offset) < TOLERANCE);
    if (onIt.length < 3 || twice) continue;
    kept.push(plane);
    faces.push({ points: ordered(onIt, plane.normal), normal: plane.normal });
  }
  /* thinner than LEAST across any of its faces: nothing */
  const depthUnder = (plane: HalfSpace): number =>
    Math.max(...corners.map(corner => plane.offset - dot(plane.normal, corner)));
  const thin = kept.some(plane => depthUnder(plane) < LEAST);
  if (faces.length < 4 || thin) return undefined;
  const piece: Piece = Object.freeze({ kind: 'piece' });
  INSIDE.set(piece, { planes: kept, corners, faces });
  return piece;
}

/** the planes that bound a piece */
const planesOf = (piece: Piece): readonly HalfSpace[] => insideOf(piece).planes;
/** the other side of a half-space */
const outside = (halfSpace: HalfSpace): HalfSpace =>
  ({ normal: scale(halfSpace.normal, -1), offset: -halfSpace.offset });

/* ================= SOLIDS ================= */

const BOX_NORMALS: readonly Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1],
  [0, 0, -1]];

/** solid.of: the six planes of a box */
function piecesOfBox(box: Box): Pieces {
  const x = checked(box.x, 'x');
  const y = checked(box.y, 'y');
  const h = checked(box.h, 'h');
  const limits = [x[1], -x[0], y[1], -y[0], h[1], -h[0]];
  const cuts = BOX_NORMALS.map((normal, i): HalfSpace =>
    ({ normal, offset: limits[i] ?? 0 }));
  const piece = pieceOf(cuts);
  return piece ? [piece] : [];
}

/** solid.sweep: each polygon's edges as planes along the plane's normal, two planes at its ends */
function sweepPieces(plane: Plane, section: Polygons, depth: Range): Pieces {
  const [depthLow, depthHigh] = checked(depth, 'depth');
  const normal = unit(plane.normal);
  const nearCap: HalfSpace = { normal: scale(normal, -1), offset: -(plane.offset + depthLow) };
  const farCap: HalfSpace = { normal, offset: plane.offset + depthHigh };
  return section.flatMap(polygon => {
    const sum = polygon.reduce<Vec2>((total, point) =>
      [total[0] + point[0], total[1] + point[1]], [0, 0]);
    const centre = unproject(plane, [sum[0] / polygon.length, sum[1] / polygon.length]);
    const sides = edgesOf(polygon).map(([from, to]): HalfSpace => {
      const start = unproject(plane, from);
      const end = unproject(plane, to);
      const sideNormal = cross(subtract(end, start), normal);
      const side: HalfSpace = { normal: sideNormal, offset: dot(sideNormal, start) };
      return dot(sideNormal, centre) <= side.offset ? side : outside(side);
    });
    const piece = pieceOf([...sides, nearCap, farCap]);
    return piece ? [piece] : [];
  });
}

/** solid.cut: each piece under its own planes and the cuts */
function cutPieces(pieces: Pieces, cuts: readonly HalfSpace[]): Pieces {
  return pieces.flatMap(piece => {
    const made = pieceOf([...planesOf(piece), ...cuts]);
    return made ? [made] : [];
  });
}

/** solid.place: each plane turned and moved */
function placePieces(axes: LocalAxes, pieces: Pieces): Pieces {
  return pieces.flatMap(piece => {
    const planes = planesOf(piece).map((plane): HalfSpace => {
      const normal = turned(plane.normal, axes.turn);
      return { normal, offset: plane.offset + dot(normal, axes.offset) };
    });
    const made = pieceOf(planes);
    return made ? [made] : [];
  });
}

/** solid.intersect: every pair of pieces, under both their planes */
const intersectPieces = (first: Pieces, second: Pieces): Pieces =>
  first.flatMap(one => second.flatMap(other => cutPieces([one], planesOf(other))));

/** a piece less a piece: the parts outside each of the hole's planes in turn */
function minusPiece(piece: Piece, hole: Piece): Piece[] {
  if (intersectPieces([piece], [hole]).length === 0) return [piece];
  const pieces: Piece[] = [];
  let rest: Pieces = [piece];
  for (const plane of planesOf(hole)) {
    pieces.push(...cutPieces(rest, [outside(plane)]));
    rest = cutPieces(rest, [plane]);
    if (rest.length === 0) break;
  }
  return pieces;
}

/** solid.minus: every piece of the solid less each piece of the cut in turn */
const minusPieces = (pieces: Pieces, cut: Pieces): Pieces =>
  cut.reduce<Pieces>((rest, hole) => rest.flatMap(piece => minusPiece(piece, hole)), pieces);

/** solid.split: cut under and over the height */
function splitPieces(pieces: Pieces, height: number):
  { readonly below: Pieces; readonly above: Pieces } {
  const below = cutPieces(pieces, [{ normal: [0, 0, 1], offset: height }]);
  const above = cutPieces(pieces, [{ normal: [0, 0, -1], offset: -height }]);
  return { below, above };
}

/** a square far round anything measured: what a section clips */
const PLAN: Polygon = [[-1e6, -1e6], [1e6, -1e6], [1e6, 1e6], [-1e6, 1e6]];

/** solid.section: each piece's planes met on the plane, as lines there */
function sectionOf(pieces: Pieces, plane: Plane): Polygons {
  return pieces.flatMap(piece =>
    clipPolygons([PLAN], planesOf(piece).map(halfSpace => planeCut(plane, halfSpace))));
}

/** solid.columnAt: each piece's planes bound h over the point; the intervals joined */
function columnOf(pieces: Pieces, x: number, y: number): readonly Range[] {
  const spans: Range[] = [];
  for (const piece of pieces) {
    let low = -Infinity;
    let high = Infinity;
    for (const plane of planesOf(piece)) {
      const left = plane.offset - plane.normal[0] * x - plane.normal[1] * y;
      if (plane.normal[2] > 1e-9) high = Math.min(high, left / plane.normal[2]);
      else if (plane.normal[2] < -1e-9) low = Math.max(low, left / plane.normal[2]);
      else if (left < -TOLERANCE) low = Infinity;
    }
    if (high - low > TOLERANCE) spans.push([low, high]);
  }
  spans.sort((first, second) => first[0] - second[0]);
  const joinedSpans: Range[] = [];
  for (const span of spans) {
    const last = joinedSpans[joinedSpans.length - 1];
    const meets = last !== undefined && span[0] - last[1] < LEAST;
    if (last && meets) joinedSpans[joinedSpans.length - 1] = [last[0], Math.max(last[1], span[1])];
    else joinedSpans.push(span);
  }
  return joinedSpans;
}

/**
 * solid.faces: each piece's faces, less where a face of another piece lies against it (in the
 * same plane, facing the other way); what is left of a face, in convex parts
 */
function facesOf(pieces: Pieces): readonly Face[] {
  const all = pieces.flatMap(piece => insideOf(piece).faces.map(face => ({ piece, face })));
  return all.flatMap(({ piece, face }) => {
    const plane = planeOf(face);
    const others = all.filter(other => other.piece !== piece && facesAgainst(plane, other.face));
    if (others.length === 0) return [face];
    const covered = others.flatMap(other => faceRegion(plane, other.face));
    const left = minusRegions(faceRegion(plane, face), covered);
    return left.map((polygon): Face =>
      ({ points: polygon.map(point => unproject(plane, point)), normal: face.normal }));
  });
}

/** a face lying in the plane and facing against it */
function facesAgainst(plane: Plane, face: Face): boolean {
  const first = face.points[0];
  if (!first) return false;
  const opposite = dot(face.normal, plane.normal) < -1 + 1e-9;
  const onIt = Math.abs(dot(plane.normal, first) - plane.offset) < TOLERANCE * 10;
  return opposite && onIt;
}

/** solid.bounds */
function boundsOf(pieces: Pieces): Box | undefined {
  const points = pieces.flatMap(piece => insideOf(piece).corners);
  return points.length ? boxAround(points) : undefined;
}

/** solid.overlaps: boxes first (apart by less than 1 on an axis: no overlap), then the solids */
function overlapsOf<Thing>(things: readonly Thing[], piecesOfThing: (thing: Thing) => Pieces,
  counts: (first: Thing, second: Thing) => boolean): readonly (readonly [Thing, Thing])[] {
  const pieces = things.map(piecesOfThing);
  const boxes = pieces.map(boundsOf);
  const pairs: (readonly [Thing, Thing])[] = [];
  things.forEach((first, i) => {
    const a = boxes[i];
    const own = pieces[i];
    for (let j = i + 1; j < things.length; j++) {
      const second = things[j];
      const b = boxes[j];
      const other = pieces[j];
      if (second === undefined || a === undefined || b === undefined || own === undefined
        || other === undefined || !counts(first, second)) continue;
      const apart = OVERLAP_AXES.some(axis =>
        Math.min(a[axis][1], b[axis][1]) - Math.max(a[axis][0], b[axis][0]) < 1);
      if (!apart && intersectPieces(own, other).length > 0) pairs.push([first, second]);
    }
  });
  return pairs;
}
const OVERLAP_AXES: readonly ('x' | 'y' | 'h')[] = ['x', 'y', 'h'];

/** solid.heights */
function heightsOf(pieces: Pieces): Range | undefined {
  const bounds = boundsOf(pieces);
  return bounds ? bounds.h : undefined;
}

/* ================= PLANES ================= */

/** plane.of */
function planeOf(face: Face): Plane {
  const normal = unit(face.normal);
  const point = face.points[0];
  if (!point) throw new Error('geometry: a face without points');
  return { normal, offset: dot(normal, point) };
}

/** a plane's own axes: y up (h laid on it; on a level plane, y), x = y × normal */
function axesOf(plane: Plane): { readonly x: Vec3; readonly y: Vec3 } {
  const level = Math.abs(plane.normal[2]) > 1 - 1e-9;
  const up: Vec3 = level ? [0, 1, 0] : [0, 0, 1];
  const y = unit(subtract(up, scale(plane.normal, dot(up, plane.normal))));
  return { x: cross(y, plane.normal), y };
}

/** plane.project */
function project(plane: Plane, point: Vec3): Vec2 {
  const axes = axesOf(plane);
  return [dot(point, axes.x), dot(point, axes.y)];
}

/** plane.unproject */
function unproject(plane: Plane, point: Vec2): Vec3 {
  const axes = axesOf(plane);
  const origin = scale(plane.normal, plane.offset);
  return add(add(origin, scale(axes.x, point[0])), scale(axes.y, point[1]));
}

/** plane.region */
function faceRegion(plane: Plane, face: Face): Polygons {
  const points = face.points.map(point => project(plane, point));
  const counterClockwisePoints = signedArea(points) < 0 ? [...points].reverse() : points;
  return isSolidPolygon(counterClockwisePoints) ? [checkedPolygon(counterClockwisePoints)] : [];
}

/** plane.cut: the half-space's normal split onto the plane's axes; its offset less its part
    across */
function planeCut(plane: Plane, halfSpace: HalfSpace): HalfPlane {
  const axes = axesOf(plane);
  const normal: Vec2 = [dot(halfSpace.normal, axes.x), dot(halfSpace.normal, axes.y)];
  const offset = halfSpace.offset - plane.offset * dot(halfSpace.normal, plane.normal);
  return Math.hypot(normal[0], normal[1]) < 1e-9 ? { normal: [0, 0], offset } : { normal, offset };
}

/* ================= OPAQUE REGIONS AND SOLIDS ================= */

/** what the geometry knows of each region and solid it made: its polygons, its pieces */
const POLYGONS = new WeakMap<Region, Polygons>();
const PIECES = new WeakMap<Solid, Pieces>();

function toRegion(polygons: Polygons): Region {
  const region: Region = Object.freeze({ kind: 'region' });
  POLYGONS.set(region, Object.freeze([...polygons]));
  return region;
}

function polygonsOf(region: Region): Polygons {
  const polygons = POLYGONS.get(region);
  if (!polygons) throw new Error('geometry: a region the geometry did not make');
  return polygons;
}

function toSolid(pieces: Pieces): Solid {
  const solid: Solid = Object.freeze({ kind: 'solid' });
  PIECES.set(solid, Object.freeze([...pieces]));
  return solid;
}

function piecesOf(solid: Solid): Pieces {
  const pieces = PIECES.get(solid);
  if (!pieces) throw new Error('geometry: a solid the geometry did not make');
  return pieces;
}

/** a polygon made counter-clockwise and checked */
const counterClockwise = (polygon: Polygon): Polygon =>
  checkedPolygon(signedArea(polygon) < 0 ? [...polygon].reverse() : polygon);

/** region.ofPolygon: one polygon, made counter-clockwise, checked */
function regionOfPolygon(polygon: Polygon): Region {
  const checkedOne = counterClockwise(polygon);
  return toRegion(isSolidPolygon(checkedOne) ? [checkedOne] : []);
}

/** region.inset: the polygon under each of its edges moved in by width */
function insetPolygon(polygon: Polygon, width: number): Polygons {
  const checkedOne = counterClockwise(polygon);
  const cuts = edgesOf(checkedOne).map(([from, to]): HalfPlane => {
    const cut = leftOf(from, to);
    const size = Math.hypot(cut.normal[0], cut.normal[1]);
    return { normal: cut.normal, offset: cut.offset - width * size };
  });
  return clipPolygons([checkedOne], cuts);
}

/** region.union: the first, and what of the second is not in it (the polygons stay disjoint) */
const unionRegions = (first: Polygons, second: Polygons): Polygons =>
  [...first, ...minusRegions(second, first)];

/* ================= THE MODULE ================= */

export const geometry: Geometry = {
  axes: { place, rotate, inverse, compose, anchorAt, placeBox },
  number: { near: nearNumbers },
  rect: { minus: rectsMinus },
  region: {
    ofRect: rect => toRegion(polygonsOfRect(rect)),
    ofPolygon: regionOfPolygon,
    isEmpty: region => polygonsOf(region).length === 0,
    polygons: region => polygonsOf(region),
    clip: (region, cuts) => toRegion(clipPolygons(polygonsOf(region), cuts)),
    intersect: (first, second) =>
      toRegion(intersectRegions(polygonsOf(first), polygonsOf(second))),
    minus: (region, cut) => toRegion(minusRegions(polygonsOf(region), polygonsOf(cut))),
    union: (first, second) => toRegion(unionRegions(polygonsOf(first), polygonsOf(second))),
    inset: (polygon, width) => toRegion(insetPolygon(polygon, width)),
    area: region => regionArea(polygonsOf(region)),
    outline: region => outlineOf(polygonsOf(region))
  },
  slope: { heightAt, under },
  solid: {
    of: box => toSolid(piecesOfBox(box)),
    isEmpty: solid => piecesOf(solid).length === 0,
    sweep: (plane, region, depth) => toSolid(sweepPieces(plane, polygonsOf(region), depth)),
    cut: (solid, cuts) => toSolid(cutPieces(piecesOf(solid), cuts)),
    place: (axes, solid) => toSolid(placePieces(axes, piecesOf(solid))),
    intersect: (first, second) => toSolid(intersectPieces(piecesOf(first), piecesOf(second))),
    overlaps: (things, solidOf, counts) => overlapsOf(things, thing => piecesOf(solidOf(thing)),
      counts),
    minus: (solid, cut) => toSolid(minusPieces(piecesOf(solid), piecesOf(cut))),
    split(solid, height) {
      const { below, above } = splitPieces(piecesOf(solid), height);
      return { below: toSolid(below), above: toSolid(above) };
    },
    section: (solid, plane) => toRegion(sectionOf(piecesOf(solid), plane)),
    columnAt: (solid, x, y) => columnOf(piecesOf(solid), x, y),
    faces: solid => facesOf(piecesOf(solid)),
    bounds: solid => boundsOf(piecesOf(solid)),
    heights: solid => heightsOf(piecesOf(solid))
  },
  plane: {
    of: planeOf,
    project,
    unproject,
    region: (plane, face) => toRegion(faceRegion(plane, face)),
    cut: planeCut
  },
  vector: { add, subtract, scale, dot, cross, unit, near }
};
