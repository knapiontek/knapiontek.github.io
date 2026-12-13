// ts/api/core/geometry.ts: the contract of core/geometry. Types only: no code, nothing to run.
//
// Exact geometry, of three kinds of thing:
//   - frames: a thing's own axes in its parent's, moved and turned by quarter turns;
//   - regions: figures in a plane, of convex polygons (and rectangles, where a result must stay
//     rectangles);
//   - solids: of convex pieces with flat faces, cut by any plane, subtracted, sectioned.
// Regions and solids are opaque: only the geometry makes them and sees inside them, so what it
// promises of them (pieces convex, disjoint, at least 1 across) nothing else can break.
// Planes join them: a plane carries a figure into space (a sweep) and a solid back into a figure
// (a section). A slope is a tilted plane given by its height.
//
// Rules:
//   - one unit of length, whatever the project takes it for; less than 1 is nothing: thinner
//     than 1 is no shape, two points or two numbers nearer than 1 are one.
//   - nothing is an empty shape: a solid or a region with nothing in it (empty() says so), no
//     rectangles ([]); an area of nothing is 0. A single thing that may not be is
//     `| undefined`. Never null, never NaN.
//   - wrong input throws (a concave polygon, a range upside down); no common part is not
//     wrong, it is an empty shape.
//   - every value readonly; every operation gives a new value.
//   - every operation has a caller: an operation the project does not call is not here.

/* ================= VALUES ================= */

/** a point or a direction in space: [x, y, h], h up, right-handed */
export type Vec3 = readonly [x: number, y: number, h: number];
/** a point in a plane, in the plane's own axes [a, b] (see Plane) */
export type Vec2 = readonly [a: number, b: number];
/** an interval [lo, hi], lo ≤ hi */
export type Range = readonly [lo: number, hi: number];

/** quarter turns about h, counter-clockwise seen from above: 0, 90°, 180°, 270° */
export type Turn = 0 | 1 | 2 | 3;
/** a thing's axes in its parent's: where its zero stands, how far it is turned */
export interface Frame { readonly at: Vec3; readonly turn: Turn }

/** an axis-aligned box: an interval on each axis */
export interface Box { readonly x: Range; readonly y: Range; readonly h: Range }
/** an axis-aligned rectangle in a plane's axes */
export interface Rect { readonly a: Range; readonly b: Range }

/** the points p of a plane with n · p ≤ c; n = [0, 0]: all of it (c ≥ 0) or none (c < 0) */
export interface HalfPlane { readonly n: Vec2; readonly c: number }
/** a convex polygon: at least three points, at least 1 wide */
export type Poly = readonly Vec2[];
/** a figure in a plane, of disjoint convex polygons. Opaque: made and read by the geometry */
export interface Region { readonly kind: 'region' }

/** the points p with n · p ≤ c */
export interface HalfSpace { readonly n: Vec3; readonly c: number }
/** a tilted plane by its height over y: h = a + s · y (s: rise a unit of y) */
export interface Slope { readonly a: number; readonly s: number }
/**
 * a plane: the points p with n · p = d, n of length 1. Its own 2D axes are fixed by n:
 * b points up (h laid on the plane; on a level plane, y) and a = b × n.
 * Facing −y: a along x, b along h. Facing +x: a along y, b along h.
 * Facing up: a along x, b along y.
 */
export interface Plane { readonly n: Vec3; readonly d: number }

/**
 * a solid, of disjoint convex pieces, each bounded and at least 1 across. Opaque: made and read
 * by the geometry
 */
export interface Solid { readonly kind: 'solid' }
/**
 * a flat convex part of a solid's surface: its corners counter-clockwise seen from outside, its
 * outward normal
 */
export interface Face { readonly points: readonly Vec3[]; readonly n: Vec3 }

/* ================= OPERATIONS ================= */

/** frames: points, directions and boxes between a thing's axes and its parent's */
export interface Frames {
  /** a point given in the thing's axes, in its parent's */
  place(f: Frame, p: Vec3): Vec3;
  /** a direction given in the thing's axes, in its parent's: turned, not moved */
  rotate(f: Frame, d: Vec3): Vec3;
  /** the parent's axes in the thing's: place(inverse(f), place(f, p)) = p */
  inverse(f: Frame): Frame;
  /** the child's frame in the grandparent's: place(compose(P, C), p) = place(P, place(C, p)) */
  compose(parent: Frame, child: Frame): Frame;
  /** the frame that puts the thing's own point anchor at point, turned so */
  anchorAt(point: Vec3, anchor: Vec3, turn: Turn): Frame;
  /** a box given in the thing's axes, in its parent's */
  box(f: Frame, b: Box): Box;
}

/** numbers */
export interface Numbers {
  /** nearer than 1: the same length, the same height */
  near(a: number, b: number): boolean;
}

/** rectangles: a list of them, no figure; each one on its own */
export interface Rects {
  /** each rectangle less the holes: rectangles again */
  minus(rects: readonly Rect[], holes: readonly Rect[]): readonly Rect[];
}

/** regions: figures in a plane */
export interface Regions {
  /** a rectangle as a region; empty when thinner than 1 */
  of(r: Rect): Region;
  /** a convex polygon, either way round, as a region; a concave one throws */
  polygon(P: Poly): Region;
  /** whether nothing is in it */
  empty(R: Region): boolean;
  /** its convex polygons, counter-clockwise, to draw it */
  polys(R: Region): readonly Poly[];
  /** what lies on the inner side of every cut */
  clip(R: Region, cuts: readonly HalfPlane[]): Region;
  /** what lies in both */
  intersect(A: Region, B: Region): Region;
  /** what lies in A and not in B */
  minus(A: Region, B: Region): Region;
  /** what lies in either */
  union(A: Region, B: Region): Region;
  /** a convex polygon moved in by w on every side */
  inset(P: Poly, w: number): Region;
  /** its area */
  area(R: Region): number;
  /**
   * its outline: each straight side once, whole, the region on its left (none between its own
   * pieces)
   */
  outline(R: Region): readonly (readonly [Vec2, Vec2])[];
}

/** slopes: tilted planes given by height */
export interface Slopes {
  /** its height over y */
  heightAt(l: Slope, y: number): number;
  /** the space under it */
  under(l: Slope): HalfSpace;
}

/** solids */
export interface Solids {
  /** a box as a solid; empty when thinner than 1 */
  of(b: Box): Solid;
  /** whether nothing is in it */
  empty(S: Solid): boolean;
  /** a region of a plane swept along the plane's normal, from depth lo to hi */
  sweep(P: Plane, R: Region, depth: Range): Solid;
  /** what lies on the inner side of every cut */
  cut(S: Solid, by: readonly HalfSpace[]): Solid;
  /** a solid given in a thing's axes, in its parent's */
  place(f: Frame, S: Solid): Solid;
  /** what lies in both */
  intersect(A: Solid, B: Solid): Solid;
  /** what lies in A and not in B */
  minus(A: Solid, B: Solid): Solid;
  /** its parts under and over the height h */
  split(S: Solid, h: number): { readonly below: Solid; readonly above: Solid };
  /** where the plane meets it: a region in the plane's axes */
  section(S: Solid, P: Plane): Region;
  /** the heights it fills over the point [x, y]: intervals low to high, joined where they meet */
  columnAt(S: Solid, x: number, y: number): readonly Range[];
  /** its surface: where its pieces touch each other is inside, not surface */
  faces(S: Solid): readonly Face[];
  /** the least box round it; undefined for nothing */
  bounds(S: Solid): Box | undefined;
  /** its lowest and highest point; undefined for nothing */
  heights(S: Solid): Range | undefined;
}

/** planes: between space and a plane's own 2D axes */
export interface Planes {
  /** the plane a face lies in */
  of(face: Face): Plane;
  /** a point of space, on the plane: its 2D coordinates there (dropped onto it if off it) */
  to2(P: Plane, p: Vec3): Vec2;
  /** a point of the plane in space */
  to3(P: Plane, q: Vec2): Vec3;
  /** a face lying in the plane as a region there, whichever way it faces */
  figure(P: Plane, face: Face): Region;
  /** a half-space as met on the plane; when the plane lies all in or all out of it, n = [0, 0] */
  cut(P: Plane, s: HalfSpace): HalfPlane;
}

/** vectors */
export interface Vectors {
  add(a: Vec3, b: Vec3): Vec3;
  sub(a: Vec3, b: Vec3): Vec3;
  scale(a: Vec3, k: number): Vec3;
  dot(a: Vec3, b: Vec3): number;
  cross(a: Vec3, b: Vec3): Vec3;
  /** of length 1; a vector shorter than a thousandth throws */
  unit(a: Vec3): Vec3;
  /** nearer than 1 */
  near(a: Vec3, b: Vec3): boolean;
}

/** the module: what the implementation gives */
export interface Geometry {
  readonly frame: Frames;
  readonly num: Numbers;
  readonly rect: Rects;
  readonly region: Regions;
  readonly slope: Slopes;
  readonly solid: Solids;
  readonly plane: Planes;
  readonly vec: Vectors;
}
