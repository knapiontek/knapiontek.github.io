// ts/api/library/shapes.ts: the contract of a product's shape. Types only: no code, nothing to run.
//
// A product as parts to draw, in its own axes (right-handed: zero at its back, its left end as
// one sees its front, its bottom; x from the left, y toward its back, so its front is at
// negative y; h up). The catalog's product gives it (Product.shape); its drawing is the
// library's own, by what the product's maker gives. A view draws the parts; a room places the
// shape by its anchor.
//
// Rules:
//   - nothing to draw: a shape with no parts, not undefined.
//   - every type is a type a caller reads: a part's form not drawn here is not here.

import type { Box, Vec2, Vec3 } from '../core/geometry';

/* ================= PARTS ================= */

/** what every part has: its look (a material's key; 'metal': the fittings' metal, as finished),
    the moving part it moves with (a mover's id), its own layer (holes: a drill's marker) */
interface AbstractPart {
  readonly material: string;
  readonly mover?: string;
  readonly layer?: string;
}

/** a box, as its ranges */
export interface BoxPart extends AbstractPart {
  readonly form: 'box';
  readonly box: Box;
}
/** a cylinder: its middle, its axis, its length; its radius at its bottom and its top */
export interface CylinderPart extends AbstractPart {
  readonly form: 'cylinder';
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly length: number;
  readonly radius: readonly [number, number];
  readonly segments: number;
}
/** a flat ring: its middle, the way it faces, its radii inside and out */
export interface RingPart extends AbstractPart {
  readonly form: 'ring';
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly radius: readonly [number, number];
  readonly segments: number;
}
/** a flat rectangle: its middle, the way it faces, its width and height */
export interface RectanglePart extends AbstractPart {
  readonly form: 'rectangle';
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly size: Vec2;
}
/** a section of [y, h] points pushed along the axis from at, length long; its ends' material */
export interface ExtrudePart extends AbstractPart {
  readonly form: 'extrude';
  readonly outline: readonly Vec2[];
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly length: number;
  readonly ends: string;
}
/** a text on a display: its middle, the way it faces, its width and height */
export interface TextPart extends AbstractPart {
  readonly form: 'text';
  readonly text: string;
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly size: Vec2;
}
/** a round tube along its points */
export interface TubePart extends AbstractPart {
  readonly form: 'tube';
  readonly points: readonly Vec3[];
  readonly radius: number;
  readonly segments: number;
}
/** triangles: x, y, h of each point, three points each; set in the product's axes by matrix
    (rows x, y, h of [a, b, c, d]: x = a·px + b·py + c·pz + d) */
export interface MeshPart extends AbstractPart {
  readonly form: 'mesh';
  readonly positions: readonly number[];
  readonly index: readonly number[];
  readonly matrix: readonly number[];
}

/** one solid of a shape */
export type Part =
  BoxPart | CylinderPart | RingPart | RectanglePart | ExtrudePart | TextPart | TubePart | MeshPart;

/* ================= WHAT MOVES, LIGHTS, IS DRILLED ================= */

/** a moving part: it turns about the axis through its pivot toward sign, travel degrees */
export interface Mover {
  readonly id: string;
  readonly pivot: Vec3;
  readonly axis: Vec3;
  readonly sign: 1 | -1;
  readonly travel: number;
}

/** a spot a product carries (a hood's), lit at night: at, toward target */
export interface Light {
  readonly at: Vec3;
  readonly target: Vec3;
  readonly color: string;
  readonly intensity: number;
  readonly distance: number;
  readonly angle: number;
  readonly penumbra: number;
  readonly decay: number;
}

/** what a hole is for */
export type HolePurpose = 'cup' | 'plate' | 'bumper' | 'runner' | 'shelfPin' | 'handle';

/** a hole a fitting needs drilled: its centre on the drilled face, its axis into the part; the
    mover it moves with (a cup in a door) */
export interface Hole {
  readonly purpose: HolePurpose;
  readonly diameter: number;
  readonly depth: number;
  readonly at: Vec3;
  readonly axis: Vec3;
  readonly mover?: string;
}

/** a product as drawn: its outer size, its parts; the point a room places it by */
export interface Shape {
  readonly size: Size;
  readonly parts: readonly Part[];
  readonly movers: readonly Mover[];
  readonly lights: readonly Light[];
  readonly holes: readonly Hole[];
  readonly anchor: Vec3;
}

/* ================= WHAT THE ROOM GIVES ================= */

/** a product's size: along x, along y, up */
export interface Size {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

/** what the room decides of how a product is drawn; each drawing reads its own */
export interface ShapeOptions {
  /** an oven's, a dishwasher's feet */
  readonly feet?: number;
  /** a hood: how far below its lowest point the worktop is */
  readonly worktop?: number;
  /** the side a fitting is on, a door hangs on; a handle lying */
  readonly hand?: 'left' | 'right' | 'lying';
  /** a door's back before the carcass's front */
  readonly gap?: number;
  /** a hinge: the door's hinged edge from the side's face */
  readonly edge?: number;
  /** the room it fits in: a drawer's, a shelf's, a plinth's */
  readonly width?: number;
  readonly depth?: number;
  readonly left?: number;
  readonly right?: number;
  /** a handle: the front's thickness */
  readonly front?: number;
  /** a leg: the carcass's bottom */
  readonly height?: number;
  /** a shower door: which way it opens, how far (degrees) */
  readonly opens?: 'in' | 'out';
  readonly angle?: number;
  /** a trap: from the drain's rim to its bottom, from the drain's axis to its own, its pipe to
      the wall */
  readonly drop?: number;
  readonly reach?: number;
  readonly toWall?: number;
}
