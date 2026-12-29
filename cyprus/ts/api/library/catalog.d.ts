// ts/api/library/catalog.d.ts: the contract of library/catalog. Types only: nothing to run.
//
// The catalog: what the house is built of, as bought. Its products (each with its options, a
// value of each selected), its materials (how a surface looks), the images of its decors. A
// product knows itself: what its maker says and, in its kind, what a room asks of it (where a hinge
// goes on a door, how a trap fits) and its shape, drawn by library/shapes from its maker's
// dimensions and what the room gives of where it stands (the side, the door's gap, the room it fits
// in). A room knows what a product does, never how its maker made it: the library's files and
// their types are its own.
//
// Rules:
//   - a key not in the catalog, an option not of its product, a product asked as a kind it is
//     not: it throws, saying which.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Box, Range, Vec2, Vec3 } from '../core/geometry';
import type { Hand, Shape, Size, SolidPart } from './shapes';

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

/** how a board or a tile looks: its decor's or its face's image (a texture's key; a decor's
    colour, as a drawing of the fronts shows it: none, none given), or its colour; a board's
    core, as its bare edge shows it */
export type Look =
  | { readonly finish: 'decor'; readonly texture: string; readonly color?: string;
    readonly core?: BoardCore }
  | { readonly finish: 'lacquer' | 'matt'; readonly color: string; readonly core?: BoardCore }
  | { readonly finish: 'tile'; readonly texture: string };

/** a product as bought, with the options selected of it */
export interface Product {
  readonly key: string;
  /** its group: the file it is in (products/<group>.json: hardware, boards …) */
  readonly group: string;
  readonly name: string;
  /** what it is, as its maker and its shop give it (its model, its finish, what comes with it) */
  readonly spec?: string;
  readonly maker?: string;
  /** where its sizes were read (a maker's drawing, a catalogue's page) */
  readonly source?: string;
  /** what to know of it (a price meanwhile, a choice open) */
  readonly note?: string;
  /** how many of its own come as one sold (1000 screws in a box, 3 m of a profile in a bar;
      in its unit's thing: pieces, metres); none: one */
  readonly pack?: number;
  /** a board's code and decor */
  readonly code?: string;
  readonly decor?: string;
  /** the colour of metal it is sold in (a material of the library's: a tap's brass) */
  readonly metal?: string;
  /** how it is sold (sheet, m², piece) and its price per unit; none: not known */
  readonly unit?: string;
  readonly price?: Price;
  readonly links: readonly Link[];
  /** how it looks; none: it is drawn in its materials */
  readonly look?: Look;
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
  /** a sheet's or a piece's length, as it is sold (with its depth: its area); none: sold by
      the m² or the metre */
  readonly length?: number;
  readonly frameWidth: number;
  readonly lacquered: boolean;
  readonly factoryEdges: readonly string[];
  /** a piece of it cut to a box (in its node's axes), its faces finished and its grain, its
      cut-outs through it: as drawn (library/shapes: board; framed by its frame width) */
  solids(box: Box, finished: readonly Vec3[] | undefined, grain: 'x' | 'h' | undefined,
    cutouts: readonly Box[]): readonly SolidPart[];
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
  readonly openingAngle: number;
  /** its heights on a door (its bottom to its top), clear of the shelves (their middles, as
      thick as thickness) and the pins' holes; none (undefined): the door is over its maker's
      last row, a fault of the design */
  heights(door: Range, shelves: readonly number[], thickness: number,
    pins: readonly ShelfPinHole[]): readonly number[] | undefined;
  /** on the hand's side of the carcass, the door's back so far before its front, the door's
      hinged edge so far in from the side's face */
  shape(hand: Hand, doorGap: number, edgeOffset: number): Shape;
}

/** a drawer's box of a system: how high its bottom lies over the board under it; its boards
    (bottom, back) in the anchor's axes */
export interface DrawerBox {
  readonly lift: number;
  readonly boards: readonly Box[];
}
/** a drawer system */
export interface DrawerSystem {
  /** how far it pulls out, mm */
  readonly extension: number;
  /** a drawer's box of it, on the carcass's bottom or over another, of an inside width, its
      boards as thick as thickness */
  drawerBox(onBottom: boolean, width: number, thickness: number): DrawerBox;
  /** an inner drawer of a system over a drawer of this: its bottom over this one's */
  innerLift(inner: DrawerSystem): number;
  /** its metal in a carcass so wide and deep inside */
  shape(insideWidth: number, insideDepth: number): Shape;
}

/** runners: as long as they, the clearance each takes beside what they carry */
export interface Runners {
  readonly length: number;
  readonly clearance: number;
  /** how far they pull out, mm */
  readonly extension: number;
}
/** a drawer's box's ball runners */
export interface BallRunners extends Runners {
  /** beside a box so wide */
  shape(boxWidth: number): Shape;
}
/** a pull-out shelf's runners */
export interface PullOutRunners extends Runners {
  /** beside a shelf so wide, so far from the side on each hand */
  shape(shelfWidth: number, leftGap: number, rightGap: number): Shape;
}

/** a door's bumper */
export interface Bumper {
  /** the door's back so far before the carcass's front */
  shape(doorGap: number): Shape;
}
/** a shelf pin */
export interface ShelfPin {
  /** its hole in a carcass's side, so far from the front, under a shelf whose bottom is so high */
  hole(fromFront: number, shelfBottom: number): ShelfPinHole;
  /** in the side on the hand given */
  shape(hand: Hand): Shape;
}
/** waste bins in a drawer */
export interface Bins {
  /** in a carcass so wide and deep inside */
  shape(insideWidth: number, insideDepth: number): Shape;
}
/** a handle on a front */
export interface CupHandle {
  /** lying, or by the edge on the hand given; on a front so thick */
  shape(hand: Hand | 'lying', frontThickness: number): Shape;
}
/** a carcass's leg */
export interface Leg {
  /** under a carcass so high over the floor */
  shape(height: number): Shape;
}
/** a lamp in the ceiling */
export interface Downlight {
  /** under a ceiling so high */
  shape(ceilingHeight: number): Shape;
}
/** a lamp hanging from the ceiling */
export interface Pendant {
  /** under a ceiling so high, its shade's rim so high */
  shape(ceilingHeight: number, shadeHeight: number): Shape;
}
/** a grille in a plinth */
export interface PlinthGrille {
  /** where so wide is the most */
  shape(maxWidth: number): Shape;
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
  /** as laid out */
  shape(layout: TrapLayout): Shape;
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
  shape(): Shape;
}
/** a hob: its cut-out */
export interface Hob {
  readonly cutout: Cutout;
  shape(): Shape;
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
  shape(): Shape;
}

/** an appliance's heights, from its anchor: its body, an oven's fascia, a dishwasher's door; its
    feet's height (a dishwasher's, an oven's on its own) */
export interface ApplianceHeights {
  readonly feetHeight?: number;
  readonly body: Range;
  readonly fascia?: Range;
  readonly door?: Range;
}
/** an appliance built in (an oven, a microwave, a dishwasher, a fridge-freezer) */
export interface Appliance {
  readonly body: Size;
  /** where it stands, on feet so high (none for a fridge-freezer) */
  heights(feetHeight: number): ApplianceHeights;
}
/** an oven, a microwave built in */
export interface BuiltIn {
  /** on feet so high */
  shape(feetHeight: number): Shape;
}
/** a fridge-freezer built in */
export interface FridgeFreezer {
  /** its doors turning on the hand's side */
  shape(hand: Hand): Shape;
}
/** a chimney hood */
export interface Hood {
  /** over a worktop so far under its lowest point, its chimney up to so high over its zero */
  shape(worktopBelow: number, toCeiling: number): Shape;
}
/** a product that stands as its maker makes it, nothing of the room changing its shape: a
    dishwasher, a coffee machine, a tap */
export interface Freestanding {
  shape(): Shape;
}
/** a product drawn to the size the room builds it: a mirror, a bath, a pipe, a shower screen
    (its door opening out) */
export interface Fixture {
  /** in the size given, each one over its maker's; a size neither gives throws */
  shape(size?: Partial<Size>): Shape;
}
/** a glass door in a niche */
export interface GlassDoor {
  /** turning on the hand's side */
  shape(hand: Hand): Shape;
}

/** the kinds a room asks a product as */
export interface ProductKinds {
  readonly board: Board;
  readonly tile: Tile;
  readonly hinge: Hinge;
  readonly drawerSystem: DrawerSystem;
  readonly ballRunners: BallRunners;
  readonly pullOutRunners: PullOutRunners;
  readonly bumper: Bumper;
  readonly shelfPin: ShelfPin;
  readonly bins: Bins;
  readonly cupHandle: CupHandle;
  readonly leg: Leg;
  readonly downlight: Downlight;
  readonly pendant: Pendant;
  readonly plinthGrille: PlinthGrille;
  readonly trap: Trap;
  readonly sink: Sink;
  readonly hob: Hob;
  readonly basin: Basin;
  readonly appliance: Appliance;
  readonly builtIn: BuiltIn;
  readonly fridgeFreezer: FridgeFreezer;
  readonly hood: Hood;
  readonly standing: Freestanding;
  readonly fixture: Fixture;
  readonly glassDoor: GlassDoor;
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

/** a product's options as selected: each option's value of its set (metal: 'brass' of nickel,
    brass, black; length: '400' of 250, 300, 400) */
export type Options = { readonly [option: string]: string };

/** a product of the library as a file names it: its key, its options as selected */
export interface ProductRef {
  readonly product: string;
  readonly options?: Options;
}

export interface Catalog {
  /** a product, each option selected of it over its own */
  product(key: string, options?: Options): Product;
  /** the groups of products, in catalog.json's order (appliances, boards …) */
  groups(): readonly string[];
  /** the keys of a group's products, in its file's order (boards, tiles) */
  productKeys(group: string): readonly string[];
  /** what may be bought of a product: each of its options selected in turn (a runner of each
      length); none: itself ({}) */
  variants(key: string): readonly Options[];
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
