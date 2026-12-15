// ts/api/library/catalog.ts: the contract of library/catalog. Types only: no code, nothing to run.
//
// The catalog: what the house is built of, as bought. Its products (each with what may be
// chosen of it), its materials (how a surface looks), the images of its decors. A product
// knows itself: its shape, the holes it needs drilled, what its maker says, and, in its kind,
// what a room asks of it (where a hinge goes on a door, how a trap fits). A room knows what a
// product does, never how its maker made it: the library's files and their types are its own.
//
// Rules:
//   - a key not in the catalog, an option not of its product, a product asked as a kind it is
//     not: it throws, saying which.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Box, Range, Vec2, Vec3 } from '../core/geometry';
import type { Hole, Shape, ShapeOptions, Size } from './shapes';

/* ================= A PRODUCT ================= */

/** a page about it */
export interface Link {
  readonly name: string;
  readonly url?: string;
}

/** a shop: its name, its pages */
export interface Shop {
  readonly name: string;
  readonly links: readonly Link[];
}

/** a price as checked: per unit, in a shop, in a month (YYYY-MM) */
export interface Price {
  readonly amount: number;
  readonly shop?: Shop;
  readonly checked?: string;
}

/** a board's bare edge: its core's colour and what it is */
export interface BoardCore {
  readonly color: string;
  readonly surface: 'chipboard' | 'fibre';
}

/** how a board or a tile looks: its decor's or its face's image (a texture's key), or its
    colour; a board's core, as its bare edge shows it */
export type Look =
  | { readonly finish: 'decor'; readonly texture: string; readonly core?: BoardCore }
  | { readonly finish: 'lacquer' | 'matt'; readonly color: string; readonly core?: BoardCore }
  | { readonly finish: 'tile'; readonly texture: string };

/** a product as bought, with what was chosen of it */
export interface Product {
  readonly key: string;
  readonly name: string;
  /** a board's code and decor */
  readonly code?: string;
  readonly decor?: string;
  /** how it is sold (sheet, m², piece) and its price per unit; none: not known */
  readonly unit?: string;
  readonly price?: Price;
  readonly links: readonly Link[];
  /** how it looks; none: it is drawn in its materials */
  readonly look?: Look;
  /** its shape: in the size the room builds it (each one given over its maker's), as the room's
      options say */
  shape(size?: Partial<Size>, options?: ShapeOptions): Shape;
  /** the holes it needs drilled, from its anchor */
  holes(options?: ShapeOptions): readonly Hole[];
  /** itself as a product of its kind */
  kind<Name extends keyof ProductKinds>(kind: Name): ProductKinds[Name];
}

/* ================= ITS KIND: WHAT A ROOM ASKS OF IT ================= */

/** a board: its thickness, its depth (a worktop's, a strip's; a sheet's width), a shaker
    front's frame (0: plain), its lacquer, the edges finished by its maker */
export interface Board {
  readonly thickness: number;
  /** none: its maker gives neither a depth nor a sheet's width */
  readonly depth?: number;
  readonly frameWidth: number;
  readonly lacquered: boolean;
  readonly factoryEdges: readonly string[];
}

/** a tile's module: its length (the longer side), its width, its joint */
export interface TileModule {
  readonly length: number;
  readonly width: number;
  readonly joint: number;
}
/** a tile: the sizes it is made in, its joint */
export interface Tile {
  readonly formats: readonly Vec2[];
  readonly joint: number;
  /** its module in a size it is made in (none: its own); another size throws */
  module(size?: Vec2): TileModule;
}

/** a shelf pin's hole in a carcass's side: from its front, its height, its diameter */
export interface ShelfPinHole {
  readonly fromFront: number;
  readonly height: number;
  readonly diameter: number;
}
/** a concealed hinge */
export interface Hinge {
  /** the post it needs on a door short of the carcass's side */
  readonly post: number;
  /** how far it opens, degrees */
  readonly travel: number;
  /** its heights on a door (its bottom to its top), clear of the shelves (their middles, as
      thick as thickness) and the pins' holes; none: the door is over its maker's last row */
  heights(door: Range, shelves: readonly number[], thickness: number,
    pins: readonly ShelfPinHole[]): readonly number[];
}

/** a drawer's box of a system: how high its bottom lies over the board under it; its boards
    (bottom, back) in the anchor's axes */
export interface DrawerBox {
  readonly lift: number;
  readonly boards: readonly Box[];
}
/** a drawer system */
export interface DrawerSystem {
  /** how far it opens, mm */
  readonly travel: number;
  /** a drawer's box of it, on the carcass's bottom or over another, of an inside width, its
      boards as thick as thickness */
  drawerBox(onBottom: boolean, width: number, thickness: number): DrawerBox;
  /** an inner drawer of a system over a drawer of this: its bottom over this one's */
  innerLift(inner: DrawerSystem): number;
}

/** runners (a drawer's box, a pull-out shelf): as long as they, their gap each side */
export interface Runners {
  readonly length: number;
  readonly gap: number;
  /** how far they open, mm */
  readonly travel: number;
}

/** how a trap lies under a drain */
export interface TrapLayout {
  readonly drop: number;
  readonly reach: number;
  readonly toWall: number;
}
/** a sink's trap */
export interface Trap {
  /** under a drain fromWall from the wall, as short as its maker allows; none: the drain is too
      near */
  layout(fromWall: number): TrapLayout | undefined;
}

/** the hole a product needs in the worktop */
export interface Cutout {
  readonly width: number;
  readonly depth: number;
}
/** a sink: its cut-out, its drain from its anchor */
export interface Sink {
  readonly cutout: Cutout;
  readonly drain: Vec3;
}
/** a hob: its cut-out */
export interface Hob {
  readonly cutout: Cutout;
}

/** a hole of a basin: what for, its diameter, along from its middle, from its back */
export interface BasinHole {
  readonly purpose: 'tap' | 'drain';
  readonly diameter: number;
  readonly along: number;
  readonly fromBack: number;
}
/** a basin */
export interface Basin {
  readonly holes: readonly BasinHole[];
  /** the hole for a tap or the drain, from its anchor, on its top; none: it has none */
  hole(purpose: 'tap' | 'drain'): Vec3 | undefined;
}

/** an appliance's heights, from its anchor: its body, an oven's fascia, a dishwasher's door; its
    feet (a dishwasher's, an oven's on its own) */
export interface ApplianceHeights {
  readonly feet?: number;
  readonly body: Range;
  readonly fascia?: Range;
  readonly door?: Range;
}
/** an appliance built in (an oven, a microwave, a dishwasher, a fridge-freezer) */
export interface Appliance {
  readonly body: Size;
  heights(options?: ShapeOptions): ApplianceHeights;
}

/** the kinds a room asks a product as */
export interface ProductKinds {
  readonly board: Board;
  readonly tile: Tile;
  readonly hinge: Hinge;
  readonly drawerSystem: DrawerSystem;
  readonly runners: Runners;
  readonly trap: Trap;
  readonly sink: Sink;
  readonly hob: Hob;
  readonly basin: Basin;
  readonly appliance: Appliance;
}

/* ================= MATERIALS, IMAGES ================= */

/** how a surface looks in 3D (and in a plan: its colour or hatch); a metal of the fittings has
    finish metal and a name */
export interface Material {
  readonly name?: string;
  readonly finish?: 'metal';
  readonly color?: string;
  readonly roughness?: number;
  readonly metalness?: number;
  readonly clearcoat?: number;
  readonly clearcoatRoughness?: number;
  readonly opacity?: number;
  readonly reflect?: number;
  readonly emissive?: string;
  readonly glow?: number;
  /** its colour in a plan; or hatched: its ground and its lines' colours */
  readonly plan?: string;
  readonly hatch?: readonly [string, string];
  /** drawn on it: a noise (its strength, its grain, mm a copy), grass, slabs, boards of a decor,
      an image, speckles */
  readonly noise?: { readonly strength: number; readonly grain: number; readonly tile: number };
  readonly grass?: { readonly tile: number };
  readonly slabs?: { readonly size: number; readonly jointColor: string };
  readonly wood?: { readonly decor: string; readonly board: number; readonly vertical: boolean };
  readonly image?: { readonly key: string; readonly turn: boolean };
  readonly speckle?: Speckle;
}
/** a stone's speckles: an image size across, a background, count dots of a size range, tile mm
    a copy; each dot's colour by the first band its random number is above */
export interface Speckle {
  readonly size: number;
  readonly background: string;
  readonly count: number;
  readonly dot: Vec2;
  readonly tile: number;
  readonly dots: readonly { readonly above: number; readonly color: string;
    readonly alpha?: Vec2 }[];
}

/** an image of a decor or a tile's face: mm one image covers (along, across), its faces as
    data URLs */
export interface Texture {
  readonly kind: 'wood' | 'stone';
  readonly size: Vec2;
  readonly faces: readonly string[];
}

/* ================= THE CATALOG ================= */

export interface Catalog {
  /** a product, each option chosen of it (metal: 'brass') over its own */
  product(key: string, chosen?: Readonly<Record<string, string>>): Product;
  /** the keys of a group's products, in its file's order (boards, tiles) */
  productKeys(group: string): readonly string[];
  /** the materials' keys */
  materialKeys(): readonly string[];
  material(key: string): Material;
  /** an image, read once */
  texture(key: string): Promise<Texture>;
}

/** the module: what the implementation gives */
export interface Catalogs {
  /** the catalog of the library's files in folder */
  open(folder: URL): Promise<Catalog>;
}
