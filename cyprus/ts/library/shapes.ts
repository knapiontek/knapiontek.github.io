// ts/library/shapes.ts: the API of library/shapes.js as types; no code.
// A product as parts to draw, by its draw, and its maker's rules a room asks for.
// Axes as the model's: x from the left, y toward the wall (the front at −y), h up; mm; angles in degrees.

import type {
  BallRunners, Basin, Board, Body, Bumper, Catalog, Chosen, CupHandle, Dishwasher, Draw, DrawerSystem, FridgeFreezer,
  Hinge, Hob, Microwave, Oven, Product, ProductOf, PullOutRunners, ShelfPin, Sink, Tile, Trap
} from './catalog';

/* ---------- geometry (today in types.js and core/geometry.js) ---------- */

/** [x, y, h], mm, in the node's own axes */
export type Vec = [number, number, number];
/** [x0, x1, y0, y1, h0, h1] */
export type Box = [number, number, number, number, number, number];
/** [x, y], mm, a point of a surface */
export type Point = [number, number];

/** what every solid may have, whatever its form */
interface Look {
  /** a key of materials.json, or 'metal': the fittings' metal, set by Finish */
  material?: string;
  /** or a product's look: a board's, a tile's */
  product?: string;
  color?: string;
  layer?: string;
  floor?: string;
  /** the moving part it moves with */
  mover?: string;
  /** the material when its finish's layer is off */
  raw?: string;
  finish?: string;
  /** its cut, in a section (2D) */
  cap?: string;
  edges?: false;
  grain?: 'x' | 'h';
  banded?: Vec[];
  uvAt?: Vec;
  side?: 'back' | 'double';
  segments?: number;
  /** tiles on a face; today the comment says u, v */
  tile?: { size: [number, number]; joint: number; shift: number; along: 0 | 1 };
}

/** one solid of a node, by its form; today in JS one record with every form's fields optional */
export type Part = Look & (
  | { form: 'box'; box: Box }
  | { form: 'prism'; x: [number, number]; poly: [number, number][]; faces?: Record<string, string>; eaves?: number[] }
  | { form: 'face'; points: Vec[]; n: Vec }
  | { form: 'cylinder'; at: Vec; axis?: Vec; radius: [number, number]; length: number; arc?: [number, number]; open?: boolean }
  | { form: 'ring'; at: Vec; axis: Vec; radius: [number, number] }
  | { form: 'disc'; at: Vec; axis: Vec; radius: [number]; arc?: [number, number] }
  | { form: 'plane'; at: Vec; axis: Vec; size: [number, number] }
  | { form: 'sphere'; at: Vec; radius: [number]; arc?: [number, number] }
  | { form: 'torus'; at: Vec; axis: Vec; radius: [number]; tube: number }
  | { form: 'extrude'; at: Vec; axis: Vec; outline: [number, number][]; length: number; ends?: string }
  | { form: 'tube'; points: Vec[]; radius: [number] }
  | { form: 'mesh'; positions: number[]; index: number[]; matrix: number[] }
  | { form: 'text'; at: Vec; axis: Vec; size: [number, number]; text: string }
);

/** a moving part: turning about the axis through its pivot, travel degrees; slide: along it, travel mm */
export interface Mover { id: string; pivot: Vec; axis: Vec; sign: 1 | -1; travel: number; slide?: true; behind?: string }

export interface Light {
  kind: 'spot' | 'point'; at: Vec; target?: Vec; color: string; intensity: number; distance: number;
  angle?: number; penumbra?: number; decay: number; shadow: boolean;
}

export type HoleKind = 'cup' | 'plate' | 'bumper' | 'runner' | 'shelfPin' | 'handle';
/** a hole a fitting needs drilled: its centre on the drilled face, axis into the part */
export interface Hole { kind: HoleKind; diameter: number; depth: number; at: Vec; axis: Vec; mover?: string }

/** a product as drawn: size, its outer box; anchor: the point the room places it by (none: its zero) */
export interface Shape { size: Vec; parts: Part[]; movers: Mover[]; lights: Light[]; holes?: Hole[]; anchor?: Vec }

/* ---------- what the room decides, by drawing ---------- */

export type Hand = 'left' | 'right';

/** today in JS one bag (types.js: ShapeOptions) of 16 optional fields for every drawing */
export interface OptionsByDraw {
  oven: { /** today: 0 if none */ feet?: number };
  microwave: { /** today: 0 if none */ feet?: number };
  /** today optional in the type, and a hood without it throws */
  hood: { worktop: number };
  fridgeFreezer: { /** today: 'right' if none */ hand?: Hand };
  /** today: the maker's least drop and reach, 0 to the wall, if none */
  trap: { drop?: number; reach?: number; toWall?: number };
  /** today: 'left', 2, 0 if none */
  hinge: { hand?: Hand; gap?: number; edge?: number };
  /** today: 2 if none */
  bumper: { gap?: number };
  /** today: 564 × 550 if none: guessed */
  drawerSystem: { width?: number; depth?: number };
  /** today: 564 × 550 if none: guessed */
  bins: { width?: number; depth?: number };
  /** today: 500 if none: guessed */
  ballRunners: { width?: number };
  /** today: 500, 5, 5 if none: guessed */
  pullOutRunners: { width?: number; left?: number; right?: number };
  /** today: 'left' if none */
  shelfPin: { hand?: Hand };
  /** today: 'lying', a front 19 thick, if none: guessed */
  cupHandle: { hand?: Hand | 'lying'; front?: number };
  /** today: 150 if none: guessed */
  leg: { height?: number };
  /** today: the grille's own width if none */
  plinthGrille: { width?: number };
  /** today: 90° if none: guessed, while the corner shower has its angle in its product */
  showerScreen: { opens?: 'in' | 'out'; angle?: number };
}
/** what the room decides for a drawing; most drawings: nothing */
export type OptionsOf<D extends Draw> = D extends keyof OptionsByDraw ? OptionsByDraw[D] : Record<string, never>;

/* ---------- drawing ---------- */

/** a node as drawn: its product, the options chosen of it, its size, its options; or its own parts */
export interface DrawnNode<D extends Draw = Draw> {
  product?: string;
  chosen?: Chosen;
  size?: Vec;
  options?: OptionsOf<D>;
  parts?: Part[];
}

/** the one rule the views draw by; null: the node has its own parts, no product, no size, or its product has no drawing */
export declare function shapeOfNode(n: DrawnNode, catalog: Pick<Catalog, 'product'>): Shape | null;

/**
 * A product's shape, by its draw. size: its node's, for what fits to it; none: the maker's body.
 * today: throws when a drawing needs a size and has neither (mirror, wall cabinet, shower screen, drain, towel rail, WC frame …).
 */
export declare function shapeOf<P extends ProductOf<Draw>>(product: P, size?: Vec, options?: OptionsOf<P['draw']>): Shape;

/** what is drilled for it */
export type Drilled = Hinge | Bumper | DrawerSystem | BallRunners | PullOutRunners | ShelfPin | CupHandle;
/** the holes a fitting needs, from its anchor */
export declare function holesOf<P extends Drilled>(product: P, options?: OptionsOf<P['draw']>): Hole[];

/** what a product lacks for its drawing: dotted paths (body.width …); none: []. today: 7 drawings have no list (hood, coffee machine,
 *  basin tap, mirror, wall cabinet, shower screen, linear drain): nothing checked */
export declare function faultsOf(product: Product): string[];

/* ---------- the makers' rules a room asks for ---------- */

/** a shelf pin's hole in a carcass's side: from its front, its height, its diameter */
export interface PinHole { x: number; y: number; d: number }

/** where the hinges of a door between h0 and h1 go, clear of the shelves (their middles, t thick) and the pins' holes;
 *  null: a door higher than the maker's last row */
export declare function hingeHeights(hinge: Hinge, h0: number, h1: number, shelves: number[], t: number, pins?: PinHole[]): number[] | null;
/** the post a hinge needs on a door short of the side */
export declare function hingePost(hinge: Hinge): number;
/** how far it opens: a hinge in degrees, a drawer or runners in mm; today one function, two units */
export declare function travelOf(p: Hinge | DrawerSystem | BallRunners | PullOutRunners): number;

/** a drawer of a system: its bottom's lift over the board under it, its boards (bottom, back) for an inside width */
export declare function systemDrawer(system: DrawerSystem, onBottom: boolean, width: number, boards: number): { lift: number; boards: [Box, Box] };
/** an inner drawer's bottom over the outer's */
export declare function innerOver(outer: DrawerSystem, inner: DrawerSystem & Required<Pick<DrawerSystem, 'inner'>>): number;
/** D for a front higher than frontAbove, else M */
export declare function systemFor(D: DrawerSystem, M: DrawerSystem, front: number, frontAbove: number): DrawerSystem;
/** a drawer on runners: as long as they, their gap each side; the runners with their length chosen */
export declare function runnerFit(runners: BallRunners & { length: number }): { length: number; gap: number };
/** a pull-out shelf on its runners; today the same as runnerFit */
export declare function pullOutFit(runners: PullOutRunners): { length: number; gap: number };

/** a board as the cabinets cut it; frameWidth 0: a plain board */
export declare function boardOf(board: Board): { thickness: number; depth: number; frameWidth: number };

/** an appliance in its place, from its anchor's height */
export interface Fit { feet?: number; bodyH0: number; bodyH1: number; fasciaH0?: number; fasciaH1?: number; doorH0?: number; doorH1?: number }
/** today: any product, null for one not of these four */
export declare function fitOf(appliance: Oven | Microwave | FridgeFreezer | Dishwasher, options?: { feet?: number }): Fit;

/** the hole in the worktop */
export declare function cutoutOf(p: Sink | Hob): { width: number; depth: number };
/** a sink's drain, from its anchor (its middle on the worktop) */
export declare function drainOf(sink: Sink): Vec;
/** a basin's hole, from its anchor; undefined: the basin has none of that kind */
export declare function holeOf(basin: Basin, kind: 'tap' | 'drain'): Vec | undefined;
/** a trap under a drain y from the wall: as short as its maker allows; null: the drain is too near the wall */
export declare function trapFit(trap: Trap, y: number): OptionsByDraw['trap'] | null;

/** how a board or a tile looks */
export type Finish =
  | { finish: 'tile'; texture: string }
  | { finish: 'decor'; texture: string; core?: { color: string; surface: string } }
  | { finish: 'lacquer' | 'matt'; color: string; core?: { color: string; surface: string } };
/** today: any product */
export declare function lookOf(p: Board | Tile): Finish;

/** a tile as laid: len along, wid across, the joint */
export interface TileSize { len: number; wid: number; joint: number }
/** the size chosen, one of its formats (none: its own); null: a size it is not made in. today: any product, null for one not a tile */
export declare function tileOf(tile: Tile, size?: [number, number]): TileSize | null;
/** the sizes it is made in */
export declare function formatsOf(tile: Tile): [number, number][];

/** [width, depth, height]: the room's own sizes over the maker's */
export declare function bodyOf(p: { body: Body }, own?: Partial<Body>): Vec;

