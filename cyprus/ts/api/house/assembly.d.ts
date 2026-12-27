// ts/api/house/assembly.d.ts: the contract of house/assembly: the site and its house from
// their model, its rooms assembled in it.
//
// The model (data/house/model.json) is the house as built, from the architect's drawings
// (doc/archon.md): the site at the root, the house on it; under the house its foundation, its
// floors, its facade, its roof, its stair. A floor holds its elements (walls, slabs, beams) and
// its rooms; an element its openings (windows, doors, gates). An element is of a type the model
// names once (block 240, EPS 200): its material, its thickness, its layer, what it does (it
// hosts openings, openings cut it). A room is a place on its floor: its area (the floor it has),
// its number and name as the drawings give them, its files (data/room/<room>.*.json).
//
// Assembled, the house is a tree (core/hierarchy): the model's nodes, each room's shell worked
// out of the house round it (its walls and their openings, its ceiling, the roof's slopes over
// it, its doorways: room/assembly's RoomShell), and what stands in each room with a scene under
// it (room/assembly). What is drawn of the house (house/shapes) on the nodes drawn.
//
// The house's axes: doc/archon.md's: x East, y North, h up (right-handed), zero at its front
// right (South-West) corner at ±0.00. A node's offset: from its parent's zero; no node is turned.
//
// Rules:
//   - mm. The model's sizes as built.
//   - a fault in the model (an id twice, a cut naming nothing, a type not named, an opening in
//     no wall) throws, saying where; so does a room's scene (room/assembly).
//   - every operation has a caller: an operation the project does not call is not here.

import type { Range, Rect, Vec2, Vec3 } from '../core/geometry';
import type { Check, NodeIn } from '../core/hierarchy';
import type { Catalog } from '../library/catalog';
import type { Room, RoomNode, RoomShell, SceneFile, Facing } from '../room/assembly';
import type { CabinetsFile, Problem } from '../room/cabinets';
import type { HouseShape } from './shapes';

/* ================= THE MODEL ================= */

/** a side of the house: a compass side, or under it */
export type Side = Facing | 'down';

/** a line over y, h (a wall's top under the roof, a finish's edge): at y it is h high, rising
    the roof's pitch toward +y (1) or −y (−1) */
export interface HouseLine {
  readonly h: number;
  readonly y: number;
  readonly pitch: 1 | -1;
}

/** what every node of the model has: its id (once in the model), its name (none: its id's),
    its offset from its parent's zero, its size (its box from its zero: x, y, h) */
export interface ModelNode {
  readonly id: string;
  readonly name?: string;
  readonly offset: Vec3;
  readonly size: Vec3;
}

/** an element's type, by its key in the model: its name, its material (seen), its cap (its cut
    faces), its thickness, its layer, its floor (none: the floor it is on, cut at the split);
    whether openings cut it, whether it hosts them (a wall: the rooms' walls are its faces),
    whether a room under it has its ceiling at its underside (a slab); its raw material under a
    finish of the facade (EPS under its render) */
export interface ElementType {
  readonly name: string;
  readonly material: string;
  readonly cap: string;
  readonly thickness?: number;
  readonly layer: string;
  readonly floor?: string;
  readonly opened?: boolean;
  readonly host?: boolean;
  readonly ceiling?: boolean;
  readonly facade?: { readonly raw: string };
}

/** the element types, by key */
export type ElementTypes = { readonly [key: string]: ElementType };

/** an element: its type (a key of the element types); its top under the roof; its section over
    y, h (none: its box's); the lines its top is under; what it is cut by (ids of elements or
    voids); the side it faces out (an element of the facade); its floor (none: its type's); its
    openings */
export interface Element extends ModelNode {
  readonly type: string;
  readonly floor?: string;
  readonly top?: 'roof';
  readonly section?: readonly Vec2[];
  readonly below?: readonly HouseLine[];
  readonly cuts?: readonly string[];
  readonly outer?: Side;
  readonly openings?: readonly Opening[];
}

/** a window or a glass door, glazed: its label (the drawings' width/height; none: not labelled,
    a window beside a door's leaf), the side it faces out; its columns of panes (none: one), the
    heights of its transoms, the lines its head is under */
export interface Glazed extends ModelNode {
  readonly kind: 'window' | 'glassDoor';
  readonly label?: string;
  readonly outer: Facing;
  readonly cols?: number;
  readonly transoms?: readonly number[];
  readonly below?: readonly HouseLine[];
}

/** a leaf of an outer door: its handle's middle along it (none: no handle) */
export interface Leaf extends ModelNode {
  readonly handle?: number;
}

/** a gate or an entrance door: its label, the side it faces out, its leaves, the windows
    beside them */
export interface OuterDoor extends ModelNode {
  readonly kind: 'gate' | 'entrance';
  readonly label: string;
  readonly outer: Facing;
  readonly leaves: readonly Leaf[];
  readonly windows?: readonly Glazed[];
}

/** an inner door, hidden: its label, the side its hinge is on, the side it opens to, the side
    its leaf is flush with the wall; its product (the library's), what comes with it */
export interface InnerDoor extends ModelNode {
  readonly kind: 'door';
  readonly label: string;
  readonly hinge: Facing;
  readonly opens: Facing;
  readonly flush: Facing;
  readonly product: string;
  readonly extras?: readonly string[];
}

/** an opening of a wall */
export type Opening = Glazed | OuterDoor | InnerDoor;

/** a room, a place on its floor: what it is (room, bathroom, wardrobe), its number and its area
    as the drawings give them (m²), its area as built (rects in its axes; none: its box's), its
    files (data/room/<id>.<file>.json) */
export interface RoomPlace extends ModelNode {
  readonly use: string;
  readonly number: number;
  readonly drawnArea: number;
  readonly area?: readonly Rect[];
  readonly files: readonly ('cabinets' | 'docs' | 'scene')[];
}

/** a floor: its name for what is on it (ground, upper), its inside (the rects the plan shows),
    its elements, its rooms */
export interface Floor extends ModelNode {
  readonly level: string;
  readonly inside: readonly Rect[];
  readonly elements: readonly Element[];
  readonly rooms: readonly RoomPlace[];
}

/** a group of elements: the foundation, the facade */
export interface Elements extends ModelNode {
  readonly elements: readonly Element[];
}

/** a roof window, in its slope: its label, the room it lights */
export interface RoofWindow extends ModelNode {
  readonly label: string;
  readonly place: string;
}

/** the roof's faces: its top, its underside, its ends, its eaves, the reveals of its windows */
export interface RoofFaces {
  readonly top: string;
  readonly bottom: string;
  readonly ends: string;
  readonly eaves: string;
  readonly reveals: string;
}

/** a roof window's frame: its width, its frame and its glass from the roof's top (in, out), its
    materials, its layer */
export interface RoofWindowFrame {
  readonly width: number;
  readonly frame: Range;
  readonly glass: Range;
  readonly material: string;
  readonly glazing: string;
  readonly layer: string;
}

/** the roof: its pitch (degrees), its underside's height at its eaves, its width (eave to
    eave, along y), its thickness (across the slope), its run along x; its faces, its cap, what
    cuts it (ids), its layer, its floor; its windows' frame; the elements under it (the ceiling,
    the loft's wall), its windows */
export interface Roof extends ModelNode {
  readonly pitch: number;
  readonly eave: number;
  readonly width: number;
  readonly thickness: number;
  readonly x: Range;
  readonly faces: RoofFaces;
  readonly cap: string;
  readonly cuts: readonly string[];
  readonly layer: string;
  readonly floor: string;
  readonly windowFrame: RoofWindowFrame;
  readonly elements: readonly Element[];
  readonly windows: readonly RoofWindow[];
}

/** a flight of the stair: from x[0] to x[1], y[0] to y[1] (its run, the way it climbs), its
    first riser's number, how many */
export interface Flight {
  readonly x: Vec2;
  readonly y: Vec2;
  readonly first: number;
  readonly count: number;
}

/** a void, cut out of what names it: its boxes */
export interface Void extends ModelNode {
  readonly boxes: readonly ModelNode[];
}

/** the stair: its risers, its treads' thickness, their material, its layer, its flights; the
    voids it needs (cut out of the slabs) */
export interface Stair extends ModelNode {
  readonly risers: number;
  readonly tread: number;
  readonly material: string;
  readonly layer: string;
  readonly flights: readonly Flight[];
  readonly voids: readonly Void[];
}

/** a rect of the facade's finish: on the elements named (none: on every element of a facade
    type facing its side; no side: every side), within x, y, h (an end none: no limit), under
    its lines; its material */
export interface Finish {
  readonly elements?: readonly string[];
  readonly side?: Side;
  readonly x?: OpenRange;
  readonly y?: OpenRange;
  readonly h?: OpenRange;
  readonly below?: readonly HouseLine[];
  readonly material: string;
}

/** a range with an end left open: none, no limit */
export interface OpenRange {
  readonly from?: number;
  readonly to?: number;
}

/** an inner door's frame and leaf: its frame's and its stop's width, the gap round the leaf,
    the leaf's gap at the floor, the leaf's depth, how far it opens (degrees), its materials,
    its handle */
export interface InnerDoorFrame {
  readonly frame: number;
  readonly stop: number;
  readonly gap: number;
  readonly bottom: number;
  readonly depth: number;
  readonly angle: number;
  readonly material: string;
  readonly frameMaterial: string;
  readonly handle: {
    readonly height: number;
    readonly inset: number;
    readonly rosette: number;
    readonly rosetteDepth: number;
    readonly offset: number;
    readonly lever: number;
    readonly width: number;
    readonly material: string;
  };
}

/** an outer door's leaf: its material, its depth from the wall's outer face (from, to), its
    grooves (how many, their material, their depth, their height), its handle */
export interface LeafLook {
  readonly material: string;
  readonly depth: Range;
  readonly grooves: number;
  readonly groove: string;
  readonly grooveDepth: Range;
  readonly grooveHeight: number;
  readonly handle?: {
    readonly length: number;
    readonly width: number;
    readonly depth: Range;
    readonly centre: number;
    readonly material: string;
  };
}

/** the openings' frames: a glazed frame's width, depth, bars, glass; the inner doors'; the outer
    doors' leaves, a gate's and an entrance's */
export interface Frames {
  readonly width: number;
  readonly depth: number;
  readonly bar: number;
  readonly glassDepth: number;
  readonly material: string;
  readonly glass: string;
  readonly innerDoor: InnerDoorFrame;
  readonly leaves: { readonly gate: LeafLook; readonly entrance: LeafLook };
}

/** the house: its source and its notes (the house's Documents); the height the floors split at
    (an element across it is two, one on each floor), its element types, its frames, its
    facade's finishes; its foundation, its floors (lowest first), its facade, its roof, its
    stair */
export interface HouseModel extends ModelNode {
  readonly source: string;
  readonly notes: readonly string[];
  readonly split: number;
  readonly types: ElementTypes;
  readonly frames: Frames;
  readonly finishes: readonly Finish[];
  readonly foundation: Elements;
  readonly floors: readonly Floor[];
  readonly facade: Elements;
  readonly roof: Roof;
  readonly stair: Stair;
}

/** a rect of the site's surface: its name, where, its top's height, its material */
export interface SiteSurface {
  readonly name: string;
  readonly rect: Rect;
  readonly h: number;
  readonly material: string;
}

/** the lawn: where, its top's height, how deep, its material; round the house only (none:
    under it too) */
export interface Lawn {
  readonly rect: Rect;
  readonly h: number;
  readonly depth: number;
  readonly material: string;
  readonly aroundHouse?: boolean;
}

/** the model file (data/house/model.json): the site, its lawn and surfaces, its layer and
    floor, the house on it */
export interface ModelFile extends ModelNode {
  readonly lawn: Lawn;
  readonly surfaces: readonly SiteSurface[];
  readonly layer: string;
  readonly floor: string;
  readonly house: HouseModel;
}

/* ================= THE HOUSE ASSEMBLED ================= */

/** a node of the house: its kind, its name, its layer and floor (an element's: its type's;
    none: drawn on none); a node drawn, its shape (house/shapes) */
export type HouseNode =
  | { readonly kind: 'site'; readonly name: string; readonly layer: string;
      readonly floor: string }
  | { readonly kind: 'house'; readonly name: string }
  | { readonly kind: 'group'; readonly name: string }
  | { readonly kind: 'floor'; readonly name: string; readonly level: string }
  | { readonly kind: 'element'; readonly name: string; readonly element: Element;
      readonly type: ElementType; readonly layer: string; readonly shape: HouseShape }
  | { readonly kind: 'opening'; readonly name: string; readonly opening: Opening;
      readonly layer: string; readonly shape: HouseShape }
  | { readonly kind: 'leaf'; readonly name: string; readonly layer: string;
      readonly shape: HouseShape }
  | { readonly kind: 'roof'; readonly name: string; readonly layer: string;
      readonly shape: HouseShape }
  | { readonly kind: 'roofWindow'; readonly name: string; readonly window: RoofWindow;
      readonly layer: string; readonly shape: HouseShape }
  | { readonly kind: 'stair'; readonly name: string; readonly layer: string;
      readonly shape: HouseShape }
  | { readonly kind: 'void'; readonly name: string }
  | { readonly kind: 'room'; readonly name: string; readonly place: RoomPlace;
      readonly shell: RoomShell };

/** a room's own files: its scene, its cabinets (none: it has none) */
export interface RoomFiles {
  readonly scene: SceneFile;
  readonly cabinets?: CabinetsFile;
}

/** a room's files, by its id */
export type RoomFilesById = { readonly [room: string]: RoomFiles };

/** a room with a scene, assembled: its id, the room */
export interface AssembledRoom {
  readonly id: string;
  readonly room: Room;
}

/** a problem of a room's cabinets, with its room */
export interface RoomProblem extends Problem {
  readonly room: string;
}

/** the house assembled: its tree (the site at its root; what stands in a room under it), each
    room with a scene, the problems of their cabinets */
export interface House {
  readonly tree: NodeIn<HouseNode | RoomNode>;
  readonly rooms: readonly AssembledRoom[];
  readonly problems: readonly RoomProblem[];
}

/** the menu's places: a floor, its rooms */
export interface FloorPlaces {
  readonly id: string;
  readonly name: string;
  readonly rooms: readonly RoomPlace[];
}

export interface Houses {
  /** the model read and checked (its format, its version, every key known, each id once, each
      type and cut named) */
  read(url: URL): Promise<ModelFile>;
  /** the files of every room with a scene, read from the folder of the rooms (data/room/) */
  readRooms(model: ModelFile, folder: URL): Promise<RoomFilesById>;
  /** the house assembled from its model, its rooms' files (an editor's draft in place of the
      repo's), the products of the catalog */
  assemble(model: ModelFile, rooms: RoomFilesById, catalog: Catalog): House;
  /** the menu's places: each floor and its rooms, as the model has them */
  places(model: ModelFile): readonly FloorPlaces[];
  /** the house's own check: no solid of the house (its elements, the roof, the openings, the
      stair) in another, nor in what stands in a room (a door in a fixture); what stands in a
      room against itself is the room's own check (room/assembly) */
  check(house: House): Check;
}
