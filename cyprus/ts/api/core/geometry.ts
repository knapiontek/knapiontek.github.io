// ts/api/core/geometry.ts: the contract of core/geometry. Types only: no code, nothing to run.
//
// What it is for: the exact geometry of the house, mm. Three things:
//   1. placing: a thing has its own axes; its parent moves it and turns it by quarter turns;
//   2. solids: an element cut by the roof, less its openings, split between the floors; whether two things overlap;
//      the plan's cut at a height; the floor under one's feet;
//   3. figures in a plane: a wall's tiles under a slope, less its openings; the seen part of a face; a worktop's outline.
//
// Who asks it (by what they need, not by the old functions):
//   house    an element's solid cut by the roof, less cuts and openings, split at the floors; a room's walls from its footprint
//   room     a product placed by its anchor; built-ins: boxes less cuts, under the slopes; whether two things overlap
//   tiles    a wall's field under the slopes less the openings, kept rectangles; areas
//   hierarchy  frames composed; a point to the root and back; a box in the root's axes
//   surfaces a solid's faces; a face less what an opposite face covers; 3D to a face's plane and back
//   walk     what a solid fills over a point
//   plan     a solid's cut at a height as a plan figure; its heights; a figure's outline
//
// Not here: random numbers for textures (the view's), the compass (the house's), degrees to radians (Math's), the extents
// of drawn forms such as cylinders (their owner's: library/shapes), welding points (surfaces').
//
// Rules, for every module of the project:
//   - mm everywhere; angles in degrees. MM = 1: thinner than MM is nothing; two points nearer than MM are one.
//   - nothing is an empty collection: a shape with nothing left is [] (a solid, a region, rectangles, boxes);
//     a measure of nothing is 0 (a volume, an area). A single thing that may not be is `| undefined`. Never null, never NaN.
//   - wrong input throws (a concave section, a range upside down); no common part is not wrong, it is [].
//   - every value readonly; every operation gives a new value.

/* ================= VALUES ================= */

/** [x, y, h], h up, right-handed */
export type Vec3 = readonly [x: number, y: number, h: number];
/** a point in a plane, in its own axes [a, b] (a wall: a along it, b up; the plan: a = x, b = y) */
export type Vec2 = readonly [a: number, b: number];
/** [lo, hi], lo ≤ hi */
export type Range = readonly [lo: number, hi: number];

/** quarter turns about h, counter-clockwise */
export type Turn = 0 | 1 | 2 | 3;
/** a thing's axes in its parent's: where its zero is, how it is turned */
export interface Frame { readonly at: Vec3; readonly turn: Turn }

export interface Box { readonly x: Range; readonly y: Range; readonly h: Range }
/** a rectangle in a plane's axes */
export interface Rect { readonly a: Range; readonly b: Range }
/** a side of a figure of rectangles: along a (at b = at) or along b (at a = at), the figure on its inward side */
export interface Edge { readonly along: 'a' | 'b'; readonly at: number; readonly span: Range; readonly inward: 1 | -1 }

/** the points p with n · p ≤ c. n = [0, 0]: the whole plane (c ≥ 0) or nothing (c < 0) */
export interface HalfPlane { readonly n: Vec2; readonly c: number }
/** convex, counter-clockwise, at least three points, an area of at least MM² */
export type Poly = readonly Vec2[];
/** a figure: disjoint convex pieces; [] is nothing */
export type Region = readonly Poly[];

/** the points p with n · p ≤ c */
export interface HalfSpace { readonly n: Vec3; readonly c: number }
/** a roof over y: h = a + s · y (s: the tangent of its pitch, its sign its fall) */
export interface Slope { readonly a: number; readonly s: number }
/**
 * a plane: the points p with n · p = d, n of length 1. Its own axes, fixed by n: b is up (h laid on the plane; on a level
 * plane, y), a = b × n. A wall facing −y: a along x, b up; one facing +x: a along y, b up.
 */
export interface Plane { readonly n: Vec3; readonly d: number }

/** one convex piece of a solid, bounded, at least MM thick. Opaque: made and asked by the geometry only */
export interface Convex { readonly kind: 'convex' }
/** a solid: disjoint convex pieces; [] is nothing */
export type Solid = readonly Convex[];
/** a flat side of a solid: its corners counter-clockwise seen from outside, its outward normal */
export interface Face { readonly points: readonly Vec3[]; readonly n: Vec3 }

/* ================= OPERATIONS, BY WHAT THEY WORK ON ================= */

export interface Frames {
  /** a point of the thing in its parent's axes */
  place(f: Frame, p: Vec3): Vec3;
  /** a point of the parent in the thing's axes */
  unplace(f: Frame, p: Vec3): Vec3;
  /** the child's axes in the grandparent's: place(compose(parent, child), p) = place(parent, place(child, p)) */
  compose(parent: Frame, child: Frame): Frame;
  /** the frame of a thing turned so, its anchor (a point in its own axes) standing at point */
  anchorAt(point: Vec3, anchor: Vec3, turn: Turn): Frame;
  /** a box of the thing in its parent's axes */
  box(f: Frame, b: Box): Box;
}

/** axis-aligned: what stays a box or a rectangle (boards, built-ins, tile fields) */
export interface Boxes {
  minus(boxes: readonly Box[], holes: readonly Box[]): readonly Box[];
  volume(boxes: readonly Box[]): number;
}
export interface Rects {
  minus(rects: readonly Rect[], holes: readonly Rect[]): readonly Rect[];
  area(rects: readonly Rect[]): number;
  /** the sides of a figure of rectangles, less where they touch each other (a room's walls from its footprint) */
  edges(rects: readonly Rect[]): readonly Edge[];
}

export interface Regions {
  of(r: Rect): Region;
  /** what lies on the inner side of every cut */
  clip(R: Region, cuts: readonly HalfPlane[]): Region;
  intersect(A: Region, B: Region): Region;
  minus(A: Region, B: Region): Region;
  area(R: Region): number;
  /** its outline: the segments between it and what is not it; no joints between its pieces (a worktop of two boards) */
  outline(R: Region): readonly (readonly [Vec2, Vec2])[];
}

export interface Slopes {
  heightAt(l: Slope, y: number): number;
  /** what lies under it */
  under(l: Slope): HalfSpace;
}

export interface Solids {
  of(b: Box): Solid;
  /**
   * a section along an axis: along x its points are [y, h]; along y, [x, h]; along h, [x, y].
   * The section a region: an L-shaped slab is one call.
   */
  extrude(section: Region, axis: 'x' | 'y' | 'h', along: Range): Solid;
  /** what lies on the inner side of every cut (under the roof) */
  cut(S: Solid, by: readonly HalfSpace[]): Solid;
  place(f: Frame, S: Solid): Solid;
  intersect(A: Solid, B: Solid): Solid;
  minus(A: Solid, B: Solid): Solid;
  union(A: Solid, B: Solid): Solid;
  split(S: Solid, h: number): { readonly below: Solid; readonly above: Solid };
  volume(S: Solid): number;
  /** the plan's cut at h: a figure in [x, y] */
  planAt(S: Solid, h: number): Region;
  /** the heights it fills over the point [x, y], low to high, joined where they meet; [] nothing there */
  columnAt(S: Solid, x: number, y: number): readonly Range[];
  faces(S: Solid): readonly Face[];
  /** undefined: nothing has no bounds */
  bounds(S: Solid): Box | undefined;
  heights(S: Solid): Range | undefined;
}

export interface Planes {
  /** the plane a face lies in */
  of(face: Face): Plane;
  to2(P: Plane, p: Vec3): Vec2;
  to3(P: Plane, q: Vec2): Vec3;
  /** a face lying in the plane as a figure there, whichever way it faces (a face and the one against it, compared) */
  figure(P: Plane, face: Face): Region;
  /** a cut as met on the plane (a roof on a wall); one the plane lies all inside or all outside: n = [0, 0] */
  cut(P: Plane, s: HalfSpace): HalfPlane;
}

export interface Vectors {
  add(a: Vec3, b: Vec3): Vec3;
  sub(a: Vec3, b: Vec3): Vec3;
  scale(a: Vec3, k: number): Vec3;
  dot(a: Vec3, b: Vec3): number;
  cross(a: Vec3, b: Vec3): Vec3;
  /** of length 1; a vector shorter than a thousandth of MM throws */
  unit(a: Vec3): Vec3;
  /** within MM */
  near(a: Vec3, b: Vec3): boolean;
}

/** the module: what an implementation gives (ts/src/core/geometry.ts) and a use case is given (ts/test/core/geometry.ts) */
export interface Geometry {
  readonly MM: 1;
  readonly frame: Frames;
  readonly box: Boxes;
  readonly rect: Rects;
  readonly region: Regions;
  readonly slope: Slopes;
  readonly solid: Solids;
  readonly plane: Planes;
  readonly vec: Vectors;
}
