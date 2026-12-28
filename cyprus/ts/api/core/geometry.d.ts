// ts/api/core/geometry.d.ts: the contract of core/geometry. Types only: no code, nothing to run.
//
// Exact geometry, of three kinds of thing:
//   - axes: a thing's own axes in its parent's, moved and turned by quarter turns;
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
//   - nothing is an empty shape: a solid or a region with nothing in it (isEmpty() says so), no
//     rectangles ([]); an area of nothing is 0. A single thing that may not be is
//     `| undefined`. Never null, never NaN.
//   - wrong input throws (a concave polygon, a range upside down); no common part is not
//     wrong, it is an empty shape.
//   - every value readonly; every operation gives a new value.
//   - every operation has a caller: an operation the project does not call is not here.

/* ================= VALUES ================= */

/** a point or a direction in space: [x, y, h], h up, right-handed */
export type Vec3 = readonly [x: number, y: number, h: number];
/** a point in a plane, in the plane's own axes [x, y] (see Plane) */
export type Vec2 = readonly [x: number, y: number];
/** an interval [low, high], low ≤ high */
export type Range = readonly [low: number, high: number];

/** quarter turns about h, counter-clockwise seen from above: 0, 90°, 180°, 270° */
export type Turn = 0 | 1 | 2 | 3;
/** a thing's axes in its parent's: its zero's offset from its parent's, how far it is turned */
export interface LocalAxes { readonly offset: Vec3; readonly turn: Turn }

/** an axis-aligned box: an interval on each axis */
export interface Box { readonly x: Range; readonly y: Range; readonly h: Range }
/** an axis-aligned rectangle in a plane's axes */
export interface Rect { readonly x: Range; readonly y: Range }

/** the points of a plane with normal · point ≤ offset; a normal [0, 0]: all of the plane
    (offset ≥ 0) or none of it (offset < 0) */
export interface HalfPlane { readonly normal: Vec2; readonly offset: number }
/** a convex polygon: at least three points, at least 1 wide */
export type Polygon = readonly Vec2[];
/** a figure in a plane, of disjoint convex polygons. Opaque: made and read by the geometry */
export interface Region { readonly kind: 'region' }

/** the points with normal · point ≤ offset */
export interface HalfSpace { readonly normal: Vec3; readonly offset: number }
/** a tilted plane by its height over y: h = height + rise · y (rise: a unit of y's) */
export interface Slope { readonly height: number; readonly rise: number }
/**
 * a plane: the points with normal · point = offset, its normal of length 1. Its own 2D axes
 * are fixed by its normal: its y points up (h laid on the plane; on a level plane, y) and its
 * x = y × normal. Facing −y: its x along x, its y along h. Facing +x: its x along y, its y
 * along h. Facing up: its x along x, its y along y.
 */
export interface Plane { readonly normal: Vec3; readonly offset: number }

/**
 * a solid, of disjoint convex pieces, each bounded and at least 1 across. Opaque: made and read
 * by the geometry
 */
export interface Solid { readonly kind: 'solid' }
/**
 * a flat convex part of a solid's surface: its corners counter-clockwise seen from outside, its
 * outward normal
 */
export interface Face { readonly points: readonly Vec3[]; readonly normal: Vec3 }

/* ================= OPERATIONS ================= */

/** axes: points, directions and boxes between a thing's axes and its parent's */
export interface Axes {
  /** a point given in the thing's axes, in its parent's */
  place(axes: LocalAxes, point: Vec3): Vec3;
  /** a direction given in the thing's axes, in its parent's: turned, not moved */
  rotate(axes: LocalAxes, direction: Vec3): Vec3;
  /** the parent's axes in the thing's: place(inverse(axes), place(axes, point)) = point */
  inverse(axes: LocalAxes): LocalAxes;
  /** the child's axes in the grandparent's:
      place(compose(parent, child), point) = place(parent, place(child, point)) */
  compose(parent: LocalAxes, child: LocalAxes): LocalAxes;
  /** the axes that put the thing's own point anchor at point, turned so */
  anchorAt(point: Vec3, anchor: Vec3, turn: Turn): LocalAxes;
  /** a box given in the thing's axes, in its parent's */
  placeBox(axes: LocalAxes, box: Box): Box;
}

/** numbers */
export interface Numbers {
  /** nearer than 1: the same length, the same height */
  near(first: number, second: number): boolean;
}

/** rectangles: a list of them, no figure; each one on its own */
export interface Rects {
  /** each rectangle less the holes: rectangles again */
  minus(rects: readonly Rect[], holes: readonly Rect[]): readonly Rect[];
}

/** regions: figures in a plane */
export interface Regions {
  /** a rectangle as a region; empty when thinner than 1 */
  ofRect(rect: Rect): Region;
  /** a convex polygon, either way round, as a region; a concave one throws */
  ofPolygon(polygon: Polygon): Region;
  /** whether nothing is in it */
  isEmpty(region: Region): boolean;
  /** its convex polygons, counter-clockwise, to draw it */
  polygons(region: Region): readonly Polygon[];
  /** what lies on the inner side of every cut */
  clip(region: Region, cuts: readonly HalfPlane[]): Region;
  /** what lies in both */
  intersect(first: Region, second: Region): Region;
  /** what lies in the region and not in the cut */
  minus(region: Region, cut: Region): Region;
  /** what lies in either */
  union(first: Region, second: Region): Region;
  /** a convex polygon moved in by width on every side */
  inset(polygon: Polygon, width: number): Region;
  /** its area */
  area(region: Region): number;
  /**
   * its outline: each straight side once, whole, the region on its left (none between its own
   * pieces)
   */
  outline(region: Region): readonly (readonly [Vec2, Vec2])[];
}

/** slopes: tilted planes given by height */
export interface Slopes {
  /** its height over y */
  heightAt(slope: Slope, y: number): number;
  /** the space under it */
  under(slope: Slope): HalfSpace;
}

/** solids */
export interface Solids {
  /** a box as a solid; empty when thinner than 1 */
  of(box: Box): Solid;
  /** whether nothing is in it */
  isEmpty(solid: Solid): boolean;
  /** a region of a plane swept along the plane's normal, over depth (low to high) */
  sweep(plane: Plane, region: Region, depth: Range): Solid;
  /** what lies on the inner side of every cut */
  cut(solid: Solid, cuts: readonly HalfSpace[]): Solid;
  /** a solid given in a thing's axes, in its parent's */
  place(axes: LocalAxes, solid: Solid): Solid;
  /** what lies in both */
  intersect(first: Solid, second: Solid): Solid;
  /** the pairs of things whose solids overlap, 1 or more each way, in their order; solidOf: a
      thing's solid; counts: whether a pair is measured at all (asked before measuring) */
  overlaps<Thing>(things: readonly Thing[], solidOf: (thing: Thing) => Solid,
    counts: (first: Thing, second: Thing) => boolean): readonly (readonly [Thing, Thing])[];
  /** what lies in the solid and not in the cut */
  minus(solid: Solid, cut: Solid): Solid;
  /** its parts under and over the height */
  split(solid: Solid, height: number): { readonly below: Solid; readonly above: Solid };
  /** where the plane meets it: a region in the plane's axes */
  section(solid: Solid, plane: Plane): Region;
  /** the heights it fills over the point [x, y]: intervals low to high, joined where they meet */
  columnAt(solid: Solid, x: number, y: number): readonly Range[];
  /** its surface: where its pieces touch each other is inside, not surface */
  faces(solid: Solid): readonly Face[];
  /** the least box round it; undefined for nothing */
  bounds(solid: Solid): Box | undefined;
  /** its lowest and highest point; undefined for nothing */
  heights(solid: Solid): Range | undefined;
}

/** planes: between space and a plane's own 2D axes */
export interface Planes {
  /** the plane a face lies in */
  of(face: Face): Plane;
  /** a point of space, on the plane: its 2D coordinates there (dropped onto it if off it) */
  project(plane: Plane, point: Vec3): Vec2;
  /** a point of the plane in space */
  unproject(plane: Plane, point: Vec2): Vec3;
  /** a face lying in the plane as a region there, whichever way it faces */
  region(plane: Plane, face: Face): Region;
  /** a half-space as met on the plane; when the plane lies all in or all out of it, its normal is
      [0, 0] */
  cut(plane: Plane, halfSpace: HalfSpace): HalfPlane;
}

/** vectors */
export interface Vectors {
  add(first: Vec3, second: Vec3): Vec3;
  /** from less the vector */
  subtract(from: Vec3, vector: Vec3): Vec3;
  scale(vector: Vec3, factor: number): Vec3;
  dot(first: Vec3, second: Vec3): number;
  cross(first: Vec3, second: Vec3): Vec3;
  /** of length 1; a vector shorter than a thousandth throws */
  unit(vector: Vec3): Vec3;
  /** nearer than 1 */
  near(first: Vec3, second: Vec3): boolean;
}

/** the module: what the implementation gives */
export interface Geometry {
  readonly axes: Axes;
  readonly number: Numbers;
  readonly rect: Rects;
  readonly region: Regions;
  readonly slope: Slopes;
  readonly solid: Solids;
  readonly plane: Planes;
  readonly vector: Vectors;
}
