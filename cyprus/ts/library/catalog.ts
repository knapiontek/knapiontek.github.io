// ts/library/catalog.ts: the API of library/catalog.js, and what its files hold, as types; no code.
// The catalog reads library/*.json once; the products are typed by their group and their drawing (draw), not as an open record.
// Every size in mm, every angle in degrees, every price in zł gross per unit.

/* ---------- what every product has: as the shop sells it ---------- */

export interface Link { name: string; url: string }

export interface Sold {
  name: string;
  /** what the price is for: pc, set, pack, m², m … */
  unit?: string;
  /** null: not known */
  price?: number | null;
  /** YYYY-MM, when the price was checked */
  priced?: string;
  /** a key of shops.json */
  shop?: string;
  links?: Link[];
  spec?: string;
  /** where the maker's sizes come from */
  source?: string;
  maker?: string;
  code?: string;
  /** today: one product has it (shower-screen-made-to-measure), against "a product: no notes" */
  note?: string;
}

/** what may be chosen of a product: by field (metal, material, code, length), by its value, its own fields over the product's */
export type Options<P> = { [F in keyof P]?: Record<string, Partial<P>> };

/** a product's body as its maker gives it */
export interface Body { width: number; depth: number; height: number }

/* ---------- products not drawn ---------- */

export interface Board extends Sold {
  group: 'boards';
  thickness: number;
  /** a sheet: length × width; a worktop, a strip: depth */
  length?: number;
  width?: number;
  depth?: number;
  decor?: string;
  /** a key of textures/ */
  texture?: string;
  color?: string;
  lacquered?: boolean;
  /** its bare edge: colour, and chipboard or fibre */
  core?: string;
  coreSurface?: 'chipboard' | 'fibre';
  /** a shaker front: its frame */
  frameWidth?: number;
  factoryEdges?: string[];
  twoSided?: boolean;
}

export interface Tile extends Sold {
  group: 'tiles';
  look?: string;
  finish?: string;
  /** a key of textures/ */
  texture: string;
  /** its own size: len ≥ wid */
  len: number;
  wid: number;
  joint: number;
  pattern: string;
  /** the sizes it is made in: 'a x b' */
  formats?: string[];
}

/** fasteners, services and the rest bought but not drawn */
export interface Plain extends Sold {
  group: 'fasteners' | 'services' | 'building' | 'hardware' | 'sanitary';
  draw?: undefined;
  options?: Record<string, Record<string, Partial<Sold>>>;
}

/* ---------- products drawn: by draw (library/shapes.ts) ---------- */

interface Drawn<D extends string, G extends string> extends Sold { draw: D; group: G }

/* appliances */
export interface Oven extends Drawn<'oven', 'appliances'> {
  body: Body;
  fascia: { width: number; height: number; thickness: number; bottom: number };
  door: { hinge: string; angle: number };
  controlPanelHeight: number;
}
export interface Microwave extends Drawn<'microwave', 'appliances'> {
  body: Body;
  fascia: { width: number; height: number; thickness: number; bottom: number };
  door: { hinge: string; angle: number };
  controlColumnWidth: number;
}
export interface Dishwasher extends Drawn<'dishwasher', 'appliances'> {
  body: Body;
  door: { hinge: string; height: number; angle: number };
  baseSetback: number;
}
export interface FridgeFreezer extends Drawn<'fridgeFreezer', 'appliances'> {
  body: Body;
  doors: { angle: number; freezer: { bottom: number; top: number }; fridge: { bottom: number; top: number } };
  doorDepth: number;
}
export interface Hob extends Drawn<'hob', 'appliances'> {
  body: Body;
  glass: { width: number; depth: number };
  cutout: { width: number; depth: number };
}
export interface Sink extends Drawn<'sink', 'appliances'> {
  body: { width: number; depth: number };
  bowl: Body;
  rim: number;
  wall: number;
  cutout: { width: number; depth: number };
}
export interface Hood extends Drawn<'hood', 'appliances'> { body: Body; chimney: { width: number; depth: number } }
export interface CoffeeMachine extends Drawn<'coffeeMachine', 'appliances'> { body: Body }

/* hardware */
export interface Hinge extends Drawn<'hinge', 'hardware'> {
  angle: number;
  cup: { diameter: number; depth: number; fromEdge: number; inDoor: number };
  plate: { height: number; thickness: number; fromFront: number[]; holes: { diameter: number; depth: number; fromFront: number; spacing: number } };
  fromEnd: number;
  /** by the door's height: the hinges' count; the last row has no maxHeight */
  perDoor: { count: number; maxHeight?: number }[];
  post: number;
  aboveShelf: number;
}
export interface Bumper extends Drawn<'bumper', 'hardware'> { hole: { diameter: number; depth: number } }
export interface DrawerSystem extends Drawn<'drawerSystem', 'hardware'> {
  length: number;
  runnerWidth: number;
  sideThickness: number;
  sideFromCarcass: number;
  fromBack: number;
  fromFront: number;
  gallery?: boolean;
  box: {
    sideHeight: number; backHeight: number;
    bottom: { inset: number; depth: number; fromBack: number };
    back: { inset: number };
    lift: { bottom: number; above: number };
  };
  holes: { diameter: number; depth: number; fromFront: number[]; belowDrawer: number };
  /** an inner drawer: its gap over the outer, its front shorter by */
  inner?: { gap: number; frontDeduction: number };
}
export interface BallRunners extends Drawn<'ballRunners', 'hardware'> {
  height: number;
  clearance: number;
  /** none: each length's own (options.length) */
  holes?: { diameter: number; depth: number; fromFront: number[]; aboveBottom: number };
  /** none: chosen (options.length) */
  length?: number;
  options: Options<BallRunners>;
}
export interface PullOutRunners extends Drawn<'pullOutRunners', 'hardware'> {
  length: number;
  clearance: number;
  holes: { diameter: number; depth: number; fromFront: number[]; belowShelf: number };
}
export interface ShelfPin extends Drawn<'shelfPin', 'hardware'> { hole: { diameter: number; depth: number }; belowShelf: number }
export interface Bins extends Drawn<'bins', 'hardware'> { count: number; height: number }
export interface CupHandle extends Drawn<'cupHandle', 'hardware'> {
  length: number; width: number; depth: number;
  holes: { spacing: number; diameter: number };
  metal: string;
}
export interface Leg extends Drawn<'leg', 'hardware'> { radius: number; footRadius: number; footHeight: number }
export interface PlinthGrille extends Drawn<'plinthGrille', 'hardware'> { width: number; height: number }

/* sanitary */
export interface Basin extends Drawn<'basin', 'sanitary'> {
  body: Body;
  wall: number;
  shelf: number;
  /** none: chosen (options.material) */
  material?: string;
  holes: { for: 'tap' | 'drain'; diameter: number; along: number; fromBack: number }[];
  options?: Options<Basin>;
}
export interface BasinTap extends Drawn<'basinTap', 'sanitary'> { height: number; spout: number; metal?: string; options?: Options<BasinTap> }
export interface KitchenTap extends Drawn<'kitchenTap', 'sanitary'> {
  height: number;
  length: number;
  base: { diameter: number; height: number };
  tube: number;
  bend: number;
  spout: { height: number; reach: number };
  lever: { height: number; length: number };
  hole: number;
  worktopMax: number;
  metal: string;
}
export interface Trap extends Drawn<'trap', 'sanitary'> {
  drain: { diameter: number };
  /** [least, most] */
  drop: [number, number];
  reach: [number, number];
  outlet: { height: number; length: number; diameter: number; socket: number };
}
export interface Bath extends Drawn<'bath', 'sanitary'> { body: Body; rim: number; floor: number; material: string }
export interface FloorTap extends Drawn<'floorTap', 'sanitary'> {
  body: Body;
  column: { x: number; radius: number; height: number };
  plate: { radius: number };
  spout: { reach: number; h: number };
  metal?: string;
  options?: Options<FloorTap>;
}
export interface TowelRail extends Drawn<'towelRail', 'sanitary'> {
  body: Body;
  rail: { radius: number };
  bracket: { radius: number; at: number[] };
  inlet: { radius: number; h0: number; h1: number };
  bar: { radius: number; length: number; pitch: number; groups: number[][] };
  metal?: string;
  options?: Options<TowelRail>;
}
export interface WcFrame extends Drawn<'wcFrame', 'sanitary'> {
  body: Body;
  plate: { width: number; height: number; centre: number; thickness: number; slot: number[] };
  frame: { profile: number; fromWall: number[]; rail: number };
  cistern: { inset: number; fromWall: number[]; h0: number; h1: number };
  feet: { width: number; fromWall: number[]; height: number };
}
export interface WcBowl extends Drawn<'wcBowl', 'sanitary'> { body: Body; rim: number; bolts: { inset: number; h: number }; material: string }
export interface Mirror extends Drawn<'mirror', 'sanitary'> { body: Body }
export interface WallCabinet extends Drawn<'wallCabinet', 'sanitary'> { body: Body; material: string }
export interface ShowerScreen extends Drawn<'showerScreen', 'sanitary'> { body: Body; fixed: number; madeToMeasure?: boolean }
export interface ShowerCorner extends Drawn<'showerCorner', 'sanitary'> {
  body: Body;
  glass: number; front: number; side: number; fixed: number; height: number;
  door: { angle: number; sign: 1 | -1 };
}
export interface ShowerSet extends Drawn<'showerSet', 'sanitary'> {
  body: Body;
  arm: { x: number; h: number; reach: number; rise: number };
  head: { radius: number };
  thermostat: { x0: number; x1: number; h: number };
  handset: { x: number; h: number };
}
export interface LinearDrain extends Drawn<'linearDrain', 'sanitary'> { body: Body }

/* building */
export interface BuildingBox extends Drawn<'box', 'building'> { body: Body; material: string }
export interface Pipe extends Drawn<'pipe', 'building'> { body: Body; segments: number; material: string }
export interface Riser extends Drawn<'riser', 'building'> {
  body: Body; segments: number; material: string;
  socket: { radius: number; height: number; at: number };
}

export type Appliance = Oven | Microwave | Dishwasher | FridgeFreezer | Hob | Sink | Hood | CoffeeMachine;
export type Fitting = Hinge | Bumper | DrawerSystem | BallRunners | PullOutRunners | ShelfPin | Bins | CupHandle | Leg | PlinthGrille;
export type SanitaryWare = Basin | BasinTap | KitchenTap | Trap | Bath | FloorTap | TowelRail | WcFrame | WcBowl | Mirror | WallCabinet
  | ShowerScreen | ShowerCorner | ShowerSet | LinearDrain;
export type BuildingWork = BuildingBox | Pipe | Riser;

/** a product drawn: its drawing by draw */
export type DrawnProduct = Appliance | Fitting | SanitaryWare | BuildingWork;
export type Draw = DrawnProduct['draw'];
/** the product of a drawing */
export type ProductOf<D extends Draw> = Extract<DrawnProduct, { draw: D }>;

/** a product of the library; today in JS: an open record (types.js: Product & Record<string, unknown>) */
export type Product = Board | Tile | Plain | DrawnProduct;
export type Group = Product['group'];

/* ---------- the other files ---------- */

/** how a material looks; the scene reads it */
export interface Material {
  name?: string;
  color?: string;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  opacity?: number;
  reflect?: number;
  emissive?: string;
  glow?: number;
  finish?: 'metal';
  /** 2D: its fill, or a hatch of two colours */
  plan?: string | { hatch: [string, string] };
  /** made in code, one at a time */
  texture?: { strength: number; grain: number; tile: number };
  grass?: { tile: number };
  slabs?: { size: number; joint: string };
  wood?: { decor: string; board: number; vertical: boolean };
  image?: { key: string; turn: boolean };
  speckle?: {
    size: number; background: string; count: number; dot: [number, number]; tile: number;
    /** by a random number over above: its colour */
    dots: { above: number; color: string; alpha?: [number, number] }[];
  };
}

/** an image: size, mm it covers [along, across]; faces, data URLs */
export interface Texture {
  name: string;
  kind: 'wood' | 'stone';
  source: string;
  size: [number, number];
  grout?: string;
  faces: string[];
}

export interface Shop { name: string; links?: Link[] }

/* ---------- the API ---------- */

/** a product's key: the JSON's; the types cannot know the keys, so a wrong one throws */
export type Key = string;
/** what is chosen of a product: an option's value by its field (metal: 'brass') */
export type Chosen = Record<string, string>;

export interface Catalog {
  /** the groups, in order (catalog.json) */
  readonly groups: readonly Group[];
  /** the keys of a group's products, in order */
  products(group: Group): readonly Key[];
  /** a product by its key, its options chosen over it; an unknown key or option throws */
  product(key: Key, chosen?: Chosen): Product;
  /** every material's key */
  materials(): readonly string[];
  material(key: string): Material;
  /** read once, when first asked */
  texture(key: string): Promise<Texture>;
  shop(key: string): Shop;
}

/** the catalog, its files read and checked (format, version, a key in two groups, an option's own value) */
export declare function openCatalog(): Promise<Catalog>;
