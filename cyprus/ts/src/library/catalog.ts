// ts/src/library/catalog.ts: library/catalog, implemented. Its contract: api/library/catalog.d.ts.
//
// The library's files, read when the catalog opens: the groups, the shops, the materials, the
// products. Their types are the library's own, kept here, never in api/. Each is read by its
// schema (core/json), which the compiler sees has every field of the type and no other; a key
// not of it is a fault in the file, said where it is. A product is made from its
// entry when asked, with what was chosen of it; every product with each of its options is made
// once when the catalog opens, so a fault in the data shows then, where it is.

import type { Box, Range, Vec2, Vec3 } from '../../api/core/geometry.js';
import type { Fields, Schema } from '../../api/core/json.js';
import type {
  Appliance, ApplianceHeights, BallRunners, Basin, Board, Catalog, Catalogs, Options, Cutout,
  DrawerBox, DrawerSystem, Fixture, Hinge, Look, Material, Price, Product, ProductKinds,
  PullOutRunners, ShelfPinHole, Shop, Sink, Speckle, Texture, Tile, TileModule, Trap, TrapLayout
} from '../../api/library/catalog.js';
import type {
  BallRunnersDimensions, BasinDimensions, BasinTapDimensions, BathDimensions, BinsDimensions,
  CupHandleDimensions, DishwasherDimensions, DoorSpan, DownlightDimensions, DrawerSystemDimensions,
  Drilling, Fascia, FloorTapDimensions, Footprint, FridgeFreezerDimensions, GlassDoorDimensions,
  Hand, HingedDoor, HingeDimensions, HobDimensions, HoodDimensions, KitchenTapDimensions,
  LegDimensions, MicrowaveDimensions, OvenDimensions, PendantDimensions, PipeDimensions,
  PlinthGrilleDimensions, PullOutRunnersDimensions, RiserDimensions, Shape, ShelfPinDimensions,
  ShowerCornerDimensions, ShowerSetDimensions, SinkDimensions, Size, TowelRailDimensions,
  TrapDimensions, WcBowlDimensions, WcFrameDimensions
} from '../../api/library/shapes.js';
import * as v from 'valibot';
import { json } from '../core/json.js';
import { shapes } from './shapes.js';

/** a product drawn in its material: a wall cabinet, a box */
interface MaterialEntry {
  readonly material: string;
}
/** a door's bumper: its hole */
interface BumperEntry {
  readonly hole: Drilling;
}
/** a product drawn as its maker makes it, its body alone: a coffee machine */
interface BodyEntry {
  readonly body: Size;
}
/** a walk-in shower screen: its fixed pane's width */
interface ScreenEntry {
  readonly fixedWidth: number;
}


/* ================= SCHEMAS OF VALUES ================= */

const number = v.number();
const text = v.string();
const flag = v.boolean();
const { vec2 } = json;
const { range } = json;
const optional = v.exactOptional;
const texts = v.array(text);
const numbers = v.array(number);
/** 1 or −1 */
const SIGN: Schema<1 | -1> = v.picklist([1, -1]);

/* ================= THE INDEX, THE SHOPS ================= */

/** catalog.json: the groups of products, each a file products/<group>.json */
interface CatalogFile {
  readonly groups: readonly string[];
}
const CATALOG_FILE = v.strictObject({ groups: texts } satisfies Fields<CatalogFile>);

/** a page: its name, its address */
interface LinkEntry {
  readonly name: string;
  readonly url?: string;
}
const LINK = v.strictObject({ name: text, url: optional(text) } satisfies Fields<LinkEntry>);

/** a shop of shops.json, by its key */
interface ShopEntry {
  readonly name: string;
  readonly links?: readonly LinkEntry[];
}
const SHOPS_FILE = v.strictObject({
    shops: v.pipe(v.record(v.string(), v.strictObject({
      name: text, links: optional(v.array(LINK))
    })), v.transform(Object.entries))
  } satisfies Fields<{ readonly shops: readonly (readonly [string, ShopEntry])[] }>);

/* ================= MATERIALS, TEXTURES ================= */

const SPECKLE = v.strictObject({
  size: number, background: text, count: number, dot: vec2, tile: number,
  dots: v.array(v.strictObject({ above: number, color: text, alpha: optional(vec2) }))
} satisfies Fields<Speckle>);
const MATERIAL = v.strictObject({
  name: optional(text), finish: optional(v.picklist(['metal'])), color: optional(text),
  roughness: optional(number), metalness: optional(number), clearcoat: optional(number),
  clearcoatRoughness: optional(number), opacity: optional(number), reflect: optional(number),
  emissive: optional(text), glow: optional(number), plan: optional(text),
  hatch: optional(v.strictTuple([text, text])),
  noise: optional(v.strictObject({ strength: number, grain: number, tile: number })),
  grass: optional(v.strictObject({ tile: number })),
  slabs: optional(v.strictObject({ size: number, jointColor: text })),
  wood: optional(v.strictObject({ decor: text, board: number, vertical: flag })),
  image: optional(v.strictObject({ key: text, turn: flag })),
  speckle: optional(SPECKLE)
} satisfies Fields<Material>);
const MATERIALS_FILE = v.strictObject({
    materials: v.pipe(v.record(v.string(), MATERIAL), v.transform(Object.entries))
  } satisfies Fields<{ readonly materials: readonly (readonly [string, Material])[] }>);
const TEXTURE_FILE = v.strictObject({
    kind: v.picklist(['wood', 'stone']), size: vec2, faces: texts
  } satisfies Fields<Texture>);

/* ================= PRODUCTS: WHAT EVERY ONE HAS ================= */

/** a price as checked: per unit, in a shop (its key in shops.json), in a month (YYYY-MM) */
interface PriceEntry {
  readonly amount: number;
  readonly shop?: string;
  readonly checked?: string;
}

/** what every product may have */
interface CommonEntry {
  readonly name: string;
  readonly spec?: string;
  readonly maker?: string;
  readonly source?: string;
  readonly note?: string;
  readonly pack?: number;
  readonly code?: string;
  readonly decor?: string;
  readonly metal?: string;
  readonly unit?: string;
  readonly price?: PriceEntry;
  readonly links?: readonly LinkEntry[];
  readonly shape?: string;
}
const COMMON_FIELDS: Fields<CommonEntry> = {
  name: text, spec: optional(text), maker: optional(text), source: optional(text),
  note: optional(text), pack: optional(number), code: optional(text), decor: optional(text),
  metal: optional(text), unit: optional(text),
  price: optional(v.strictObject({
    amount: number, shop: optional(text), checked: optional(text)
  })),
  links: optional(v.array(LINK)), shape: optional(text)
};
const COMMON = v.strictObject(COMMON_FIELDS satisfies Fields<CommonEntry>);

/** what a product offers to choose, by field, by value: the fields each choice changes */
type OptionSets = { readonly [field: string]: { readonly [value: string]: {
  readonly [key: string]: unknown;
} } };
const OPTION_SETS: Schema<OptionSets> = v.record(
  v.string(), v.record(v.string(), v.record(v.string(), v.unknown()))
);

/* ================= PRODUCTS: THEIR KINDS ================= */

interface BoardEntry {
  readonly thickness: number;
  readonly depth?: number;
  readonly length?: number;
  readonly frameWidth?: number;
  readonly lacquered?: boolean;
  readonly factoryEdges?: readonly string[];
  readonly texture?: string;
  readonly color?: string;
  readonly core?: string;
  readonly coreSurface?: 'chipboard' | 'fibre';
}
interface TileEntry {
  readonly length: number;
  readonly width: number;
  readonly joint: number;
  readonly formats?: readonly Vec2[];
  readonly texture: string;
}
/** a hinge's row: up to a door's height (none: any), so many hinges */
interface HingeRowEntry {
  readonly maxHeight?: number;
  readonly count: number;
}
/** a hinge: its shape's dimensions; its rules: its post, how far it opens, its rows by a
    door's height, its first and last from the door's ends, over a shelf */
interface HingeEntry extends HingeDimensions {
  readonly post: number;
  readonly angle: number;
  readonly perDoor: readonly HingeRowEntry[];
  readonly fromEnd: number;
  readonly aboveShelf: number;
}
/** a drawer's box of a system: its sides' and back's heights, its bottom (narrower than the
    inside, so deep, from the back), its back (narrower), how high it is lifted */
interface DrawerBoxEntry {
  readonly sideHeight: number;
  readonly backHeight: number;
  readonly bottom: { readonly inset: number; readonly depth: number; readonly fromBack: number };
  readonly back: { readonly inset: number };
  readonly lift: { readonly bottom: number; readonly above: number };
}
/** a drawer system: its runners' length; its sides, in from the carcass's side, so thick; its
    runners short of the carcass's back and front; its box; its holes; whether it has a gallery
    (a D drawer's rails); an inner drawer's gap over the drawer under it */
interface DrawerSystemEntry {
  readonly length: number;
  readonly sideFromCarcass: number;
  readonly sideThickness: number;
  readonly fromBack: number;
  readonly fromFront: number;
  readonly box: DrawerBoxEntry;
  readonly holes: DrawerSystemDimensions['holes'];
  readonly hasGallery?: boolean;
  readonly inner?: { readonly gap: number };
}
/** a pull-out shelf's runners: their shape's dimensions; the gap they take beside it */
interface PullOutRunnersEntry extends PullOutRunnersDimensions {
  readonly clearance: number;
}
/** a sink: its shape's dimensions; the cut-out it needs in the worktop */
interface SinkEntry extends SinkDimensions {
  readonly cutout: Cutout;
}
/** a hob: its shape's dimensions; the cut-out it needs in the worktop */
interface HobEntry extends HobDimensions {
  readonly cutout: Cutout;
}
/** a basin's hole: what for, its diameter, along from its middle, from its back */
interface BasinHoleEntry {
  readonly for: 'tap' | 'drain';
  readonly diameter: number;
  readonly along: number;
  readonly fromBack: number;
}
/** a basin: its shape's dimensions; its holes */
interface BasinEntry extends BasinDimensions {
  readonly holes: readonly BasinHoleEntry[];
}
/** a product drawn to the room's size: its maker's size, what its shape is drawn with */
interface FixtureEntry<Dimensions> {
  readonly body: Size;
  readonly dimensions: Dimensions;
}

const BODY = v.strictObject({
  width: number, depth: number, height: number
} satisfies Fields<Size>);
const FOOTPRINT = v.strictObject({ width: number, depth: number } satisfies Fields<Footprint>);
const DRILLED = v.strictObject({ diameter: number, depth: number } satisfies Fields<Drilling>);
const CUTOUT = v.strictObject({ width: number, depth: number } satisfies Fields<Cutout>);
const FASCIA = v.strictObject({
    width: number, height: number, thickness: number, bottom: number
  } satisfies Fields<Fascia>);
const HINGED_DOOR = v.strictObject({
    hinge: v.picklist(['left', 'right', 'bottom']), angle: number
  } satisfies Fields<HingedDoor>);
const DOOR_SPAN = v.strictObject({ bottom: number, top: number } satisfies Fields<DoorSpan>);
const RADIUS = v.strictObject({ radius: number } satisfies Fields<{ readonly radius: number }>);
const MATERIAL_ONLY = v.strictObject({ material: text } satisfies Fields<MaterialEntry>);

/** a product's kind, by its group or its shape, with what its kind has */
type KindEntry =
  | { readonly kind: 'board'; readonly entry: BoardEntry }
  | { readonly kind: 'tile'; readonly entry: TileEntry }
  | { readonly kind: 'hinge'; readonly entry: HingeEntry }
  | { readonly kind: 'drawerSystem'; readonly entry: DrawerSystemEntry }
  | { readonly kind: 'ballRunners'; readonly entry: BallRunnersDimensions }
  | { readonly kind: 'pullOutRunners'; readonly entry: PullOutRunnersEntry }
  | { readonly kind: 'bumper'; readonly entry: BumperEntry }
  | { readonly kind: 'shelfPin'; readonly entry: ShelfPinDimensions }
  | { readonly kind: 'bins'; readonly entry: BinsDimensions }
  | { readonly kind: 'cupHandle'; readonly entry: CupHandleDimensions }
  | { readonly kind: 'leg'; readonly entry: LegDimensions }
  | { readonly kind: 'downlight'; readonly entry: DownlightDimensions }
  | { readonly kind: 'pendant'; readonly entry: PendantDimensions }
  | { readonly kind: 'plinthGrille'; readonly entry: PlinthGrilleDimensions }
  | { readonly kind: 'trap'; readonly entry: TrapDimensions }
  | { readonly kind: 'sink'; readonly entry: SinkEntry }
  | { readonly kind: 'hob'; readonly entry: HobEntry }
  | { readonly kind: 'basin'; readonly entry: BasinEntry }
  | { readonly kind: 'oven'; readonly entry: OvenDimensions }
  | { readonly kind: 'microwave'; readonly entry: MicrowaveDimensions }
  | { readonly kind: 'dishwasher'; readonly entry: DishwasherDimensions }
  | { readonly kind: 'fridgeFreezer'; readonly entry: FridgeFreezerDimensions }
  | { readonly kind: 'hood'; readonly entry: HoodDimensions }
  | { readonly kind: 'coffeeMachine'; readonly entry: BodyEntry }
  | { readonly kind: 'airFryer'; readonly entry: BodyEntry }
  | { readonly kind: 'kitchenTap'; readonly entry: KitchenTapDimensions }
  | { readonly kind: 'basinTap'; readonly entry: BasinTapDimensions }
  | { readonly kind: 'mirror'; readonly entry: BodyEntry }
  | { readonly kind: 'linearDrain'; readonly entry: BodyEntry }
  | { readonly kind: 'wallCabinet'; readonly entry: FixtureEntry<MaterialEntry> }
  | { readonly kind: 'box'; readonly entry: FixtureEntry<MaterialEntry> }
  | { readonly kind: 'glassDoor'; readonly entry: GlassDoorDimensions }
  | { readonly kind: 'showerScreen'; readonly entry: FixtureEntry<ScreenEntry> }
  | { readonly kind: 'towelRail'; readonly entry: FixtureEntry<TowelRailDimensions> }
  | { readonly kind: 'wcFrame'; readonly entry: FixtureEntry<WcFrameDimensions> }
  | { readonly kind: 'showerCorner'; readonly entry: FixtureEntry<ShowerCornerDimensions> }
  | { readonly kind: 'showerSet'; readonly entry: FixtureEntry<ShowerSetDimensions> }
  | { readonly kind: 'floorTap'; readonly entry: FixtureEntry<FloorTapDimensions> }
  | { readonly kind: 'bath'; readonly entry: FixtureEntry<BathDimensions> }
  | { readonly kind: 'wcBowl'; readonly entry: FixtureEntry<WcBowlDimensions> }
  | { readonly kind: 'pipe'; readonly entry: FixtureEntry<PipeDimensions> }
  | { readonly kind: 'riser'; readonly entry: FixtureEntry<RiserDimensions> }
  | { readonly kind: 'none' };

/** a kind as a file gives it: its fields' keys, those that are numbers, its entry read */
interface KindSpec {
  readonly keys: readonly string[];
  readonly numbers: readonly string[];
  read(fields: unknown, at: string): KindEntry;
}

/** an object's schema with its fields (v.strictObject's), of a type */
type ObjectOf<T> = Schema<T> & { readonly entries: { readonly [key: string]: unknown } };

/** a kind of its object's schema, its entry made of it as checked */
function kindSpec<Entry>(schema: ObjectOf<Entry>, make: (entry: Entry) => KindEntry): KindSpec {
  const given = Object.entries(schema.entries);
  return {
    keys: given.map(([key]) => key),
    numbers: given.filter(([, field]) => field === number
      || (typeof field === 'object' && field !== null && 'wrapped' in field
        && field.wrapped === number)).map(([key]) => key),
    read: (value, at) => make(json.check(schema, value, at))
  };
}

/** a fixture's kind: its body and its own fields, its entry the two apart */
function fixtureSpec<Dimensions>(schema: ObjectOf<Dimensions>,
  make: (entry: FixtureEntry<Dimensions>) => KindEntry): KindSpec {
  const own = kindSpec<Dimensions>(schema, () => ({ kind: 'none' }));
  return {
    keys: ['body', ...own.keys], numbers: own.numbers,
    read: (value, at) => {
      const { body, ...rest } = Object.fromEntries(fieldsOf(value));
      return make({
        body: json.check(BODY, body, `${at}.body`), dimensions: json.check(schema, rest, at)
      });
    }
  };
}

const HINGE_HOLES = v.strictObject({
  spacing: number, fromFront: number, diameter: number, depth: number
} satisfies Fields<HingeDimensions['plate']['holes']>);
const DRAWER_BOX = v.strictObject({
  sideHeight: number, backHeight: number,
  bottom: v.strictObject({ inset: number, depth: number, fromBack: number }),
  back: v.strictObject({ inset: number }), lift: v.strictObject({ bottom: number, above: number })
} satisfies Fields<DrawerBoxEntry>);

/** each kind by its shape's name; a board and a tile by their group */
const KINDS: { readonly [shape: string]: KindSpec } = {
  hinge: kindSpec<HingeEntry>(v.strictObject({
    post: number, angle: number, fromEnd: number, aboveShelf: number,
    perDoor: v.array(v.strictObject({ maxHeight: optional(number), count: number })),
    cup: v.strictObject({ diameter: number, depth: number, fromEdge: number, inDoor: number }),
    plate: v.strictObject({
      height: number, thickness: number, fromFront: range, holes: HINGE_HOLES
    })
  } satisfies Fields<HingeEntry>), entry => ({ kind: 'hinge', entry })),
  drawerSystem: kindSpec<DrawerSystemEntry>(v.strictObject({
    length: number, sideFromCarcass: number, sideThickness: number, fromBack: number,
    fromFront: number, box: DRAWER_BOX, hasGallery: optional(flag),
    holes: v.strictObject({ diameter: number, depth: number, fromFront: numbers,
      belowDrawer: number }),
    inner: optional(v.strictObject({ gap: number }))
  } satisfies Fields<DrawerSystemEntry>), entry => ({ kind: 'drawerSystem', entry })),
  ballRunners: kindSpec<BallRunnersDimensions>(v.strictObject({
    length: number, height: number, clearance: number,
    holes: v.strictObject({
      diameter: number, depth: number, fromFront: numbers, aboveBottom: number
    })
  } satisfies Fields<BallRunnersDimensions>), entry => ({ kind: 'ballRunners', entry })),
  pullOutRunners: kindSpec<PullOutRunnersEntry>(v.strictObject({
    length: number, clearance: number,
    holes: v.strictObject({
      diameter: number, depth: number, fromFront: numbers, belowShelf: number
    })
  } satisfies Fields<PullOutRunnersEntry>), entry => ({ kind: 'pullOutRunners', entry })),
  bumper: kindSpec<BumperEntry>(v.strictObject({ hole: DRILLED } satisfies Fields<BumperEntry>),
    entry => ({ kind: 'bumper', entry })),
  shelfPin: kindSpec<ShelfPinDimensions>(v.strictObject({
    hole: DRILLED, belowShelf: number
  } satisfies Fields<ShelfPinDimensions>),
    entry => ({ kind: 'shelfPin', entry })),
  bins: kindSpec<BinsDimensions>(v.strictObject({
    count: number, height: number
  } satisfies Fields<BinsDimensions>),
    entry => ({ kind: 'bins', entry })),
  cupHandle: kindSpec<CupHandleDimensions>(v.strictObject({
    length: number, width: number, depth: number,
    holes: v.strictObject({ spacing: number, diameter: number })
  } satisfies Fields<CupHandleDimensions>), entry => ({ kind: 'cupHandle', entry })),
  leg: kindSpec<LegDimensions>(v.strictObject({
    radius: number, footRadius: number, footHeight: number
  } satisfies Fields<LegDimensions>),
    entry => ({ kind: 'leg', entry })),
  downlight: kindSpec<DownlightDimensions>(v.strictObject({
    diameter: number, depth: number
  } satisfies Fields<DownlightDimensions>),
    entry => ({ kind: 'downlight', entry })),
  pendant: kindSpec<PendantDimensions>(v.strictObject({
    shadeDiameter: number
  } satisfies Fields<PendantDimensions>),
    entry => ({ kind: 'pendant', entry })),
  plinthGrille: kindSpec<PlinthGrilleDimensions>(v.strictObject({
    width: number, height: number
  } satisfies Fields<PlinthGrilleDimensions>),
    entry => ({ kind: 'plinthGrille', entry })),
  trap: kindSpec<TrapDimensions>(v.strictObject({
    drain: v.strictObject({ diameter: number }), drop: range, reach: range,
    outlet: v.strictObject({ height: number, length: number, diameter: number,
      socketDiameter: number })
  } satisfies Fields<TrapDimensions>), entry => ({ kind: 'trap', entry })),
  sink: kindSpec<SinkEntry>(v.strictObject({
    body: FOOTPRINT, bowl: v.strictObject({ width: number, height: number, depth: number }),
    rimHeight: number, wallThickness: number, cutout: CUTOUT
  } satisfies Fields<SinkEntry>), entry => ({ kind: 'sink', entry })),
  hob: kindSpec<HobEntry>(v.strictObject({
    body: BODY, glass: FOOTPRINT, cutout: CUTOUT
  } satisfies Fields<HobEntry>),
    entry => ({ kind: 'hob', entry })),
  basin: kindSpec<BasinEntry>(v.strictObject({
    body: BODY, wallThickness: number, shelfDepth: number, material: text,
    holes: v.array(v.strictObject({
      for: v.picklist(['tap', 'drain']), diameter: number, along: number, fromBack: number
    }))
  } satisfies Fields<BasinEntry>), entry => ({ kind: 'basin', entry })),
  oven: kindSpec<OvenDimensions>(v.strictObject({
    body: BODY, fascia: FASCIA, door: HINGED_DOOR, controlPanelHeight: number
  } satisfies Fields<OvenDimensions>), entry => ({ kind: 'oven', entry })),
  microwave: kindSpec<MicrowaveDimensions>(v.strictObject({
    body: BODY, fascia: FASCIA, door: HINGED_DOOR, controlColumnWidth: number
  } satisfies Fields<MicrowaveDimensions>), entry => ({ kind: 'microwave', entry })),
  dishwasher: kindSpec<DishwasherDimensions>(v.strictObject({
    body: BODY, door: v.strictObject({ height: number, angle: number })
  } satisfies Fields<DishwasherDimensions>), entry => ({ kind: 'dishwasher', entry })),
  fridgeFreezer: kindSpec<FridgeFreezerDimensions>(v.strictObject({
    body: BODY, doorDepth: number,
    doors: v.strictObject({ freezer: DOOR_SPAN, fridge: DOOR_SPAN, angle: number })
  } satisfies Fields<FridgeFreezerDimensions>), entry => ({ kind: 'fridgeFreezer', entry })),
  hood: kindSpec<HoodDimensions>(v.strictObject({
    body: BODY, chimney: FOOTPRINT
  } satisfies Fields<HoodDimensions>),
    entry => ({ kind: 'hood', entry })),
  coffeeMachine: kindSpec<BodyEntry>(v.strictObject({ body: BODY } satisfies Fields<BodyEntry>),
    entry => ({ kind: 'coffeeMachine', entry })),
  airFryer: kindSpec<BodyEntry>(v.strictObject({ body: BODY } satisfies Fields<BodyEntry>),
    entry => ({ kind: 'airFryer', entry })),
  kitchenTap: kindSpec<KitchenTapDimensions>(v.strictObject({
    height: number, length: number, base: v.strictObject({ diameter: number, height: number }),
    tubeDiameter: number, bendReach: number, spout: v.strictObject({
      height: number, reach: number
    }),
    lever: v.strictObject({ height: number, length: number })
  } satisfies Fields<KitchenTapDimensions>), entry => ({ kind: 'kitchenTap', entry })),
  basinTap: kindSpec<BasinTapDimensions>(v.strictObject({
    height: number, spoutLength: number
  } satisfies Fields<BasinTapDimensions>),
    entry => ({ kind: 'basinTap', entry })),
  mirror: kindSpec<BodyEntry>(v.strictObject({
    body: BODY
  } satisfies Fields<BodyEntry>), entry => ({ kind: 'mirror', entry })),
  linearDrain: kindSpec<BodyEntry>(v.strictObject({ body: BODY } satisfies Fields<BodyEntry>),
    entry => ({ kind: 'linearDrain', entry })),
  wallCabinet: fixtureSpec<MaterialEntry>(MATERIAL_ONLY, entry => ({ kind: 'wallCabinet', entry })),
  box: fixtureSpec<MaterialEntry>(MATERIAL_ONLY, entry => ({ kind: 'box', entry })),
  glassDoor: kindSpec<GlassDoorDimensions>(v.strictObject({
    body: BODY, material: text, angle: number
  } satisfies Fields<GlassDoorDimensions>),
    entry => ({ kind: 'glassDoor', entry })),
  showerScreen: fixtureSpec<ScreenEntry>(v.strictObject({
    fixedWidth: number
  } satisfies Fields<ScreenEntry>),
    entry => ({ kind: 'showerScreen', entry })),
  towelRail: fixtureSpec<TowelRailDimensions>(v.strictObject({
    rail: RADIUS, bracket: v.strictObject({ radius: number, heights: numbers }),
    inlet: v.strictObject({ radius: number, heights: range }),
    bar: v.strictObject({ radius: number, length: number, pitch: number, groups: v.array(range) })
  } satisfies Fields<TowelRailDimensions>), entry => ({ kind: 'towelRail', entry })),
  wcFrame: fixtureSpec<WcFrameDimensions>(v.strictObject({
    plate: v.strictObject({
      width: number, height: number, centreHeight: number, thickness: number, slot: vec2
    }),
    frame: v.strictObject({ profileSize: number, fromWall: range, railHeight: number }),
    cistern: v.strictObject({ inset: number, fromWall: range, heights: range }),
    feet: v.strictObject({ width: number, fromWall: range, height: number })
  } satisfies Fields<WcFrameDimensions>), entry => ({ kind: 'wcFrame', entry })),
  showerCorner: fixtureSpec<ShowerCornerDimensions>(v.strictObject({
    glassThickness: number, frontFromWall: number, frontWidth: number, sideLength: number,
    fixedWidth: number, paneHeight: number, door: v.strictObject({ angle: number, sign: SIGN })
  } satisfies Fields<ShowerCornerDimensions>), entry => ({ kind: 'showerCorner', entry })),
  showerSet: fixtureSpec<ShowerSetDimensions>(v.strictObject({
    arm: v.strictObject({ x: number, h: number, reach: number, rise: number }), head: RADIUS,
    thermostat: v.strictObject({
      x: range, h: number
    }), handset: v.strictObject({ x: number, h: number })
  } satisfies Fields<ShowerSetDimensions>), entry => ({ kind: 'showerSet', entry })),
  floorTap: fixtureSpec<FloorTapDimensions>(v.strictObject({
    column: v.strictObject({ x: number, radius: number, height: number }), plate: RADIUS,
    spout: v.strictObject({ reach: number, h: number })
  } satisfies Fields<FloorTapDimensions>), entry => ({ kind: 'floorTap', entry })),
  bath: fixtureSpec<BathDimensions>(v.strictObject({
    rimWidth: number, floorHeight: number, material: text
  } satisfies Fields<BathDimensions>),
    entry => ({ kind: 'bath', entry })),
  wcBowl: fixtureSpec<WcBowlDimensions>(v.strictObject({
    rimHeight: number, bolts: v.strictObject({ inset: number, h: number }), material: text
  } satisfies Fields<WcBowlDimensions>), entry => ({ kind: 'wcBowl', entry })),
  pipe: fixtureSpec<PipeDimensions>(v.strictObject({
    segments: number, material: text
  } satisfies Fields<PipeDimensions>),
    entry => ({ kind: 'pipe', entry })),
  riser: fixtureSpec<RiserDimensions>(v.strictObject({
    segments: number, material: text,
    socket: v.strictObject({ radius: number, height: number, centreHeight: number })
  } satisfies Fields<RiserDimensions>), entry => ({ kind: 'riser', entry }))
};
const BOARD_KIND = kindSpec<BoardEntry>(v.strictObject({
  thickness: number, depth: optional(number), length: optional(number),
  frameWidth: optional(number),
  lacquered: optional(flag), factoryEdges: optional(texts), texture: optional(text),
  color: optional(text), core: optional(text),
  coreSurface: optional(v.picklist(['chipboard', 'fibre']))
} satisfies Fields<BoardEntry>), entry => ({ kind: 'board', entry }));
const TILE_KIND = kindSpec<TileEntry>(v.strictObject({
  length: number, width: number, joint: number, formats: optional(v.array(vec2)), texture: text
} satisfies Fields<TileEntry>), entry => ({ kind: 'tile', entry }));
/** a product of no kind a room asks: what every product has, only */
const PLAIN: KindSpec = { keys: [], numbers: [], read: () => ({ kind: 'none' }) };

/** a product's kind, by its group or its shape */
function kindOf(group: string, shape: unknown): KindSpec {
  if (group === 'boards') return BOARD_KIND;
  if (group === 'tiles') return TILE_KIND;
  if (shape === undefined) return PLAIN;
  const kind = typeof shape === 'string' ? KINDS[shape] : undefined;
  if (kind === undefined) throw new Error(`library: no shape ${String(shape)}`);
  return kind;
}

/* ================= PRODUCTS: AS PRODUCT_REF ================= */

/** a product as read, with what was chosen of it */
interface ProductEntry {
  readonly common: CommonEntry;
  readonly kind: KindEntry;
}

/** an object's fields, by key; an object not one: no fields */
const fieldsOf = (value: unknown): Map<string, unknown> =>
  new Map(typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.entries(value) : []);

/** the fields of these keys of a map, as an object */
const picked = (fields: ReadonlyMap<string, unknown>, keys: readonly string[]): object =>
  Object.fromEntries([...fields].filter(([key]) => keys.includes(key)));

const COMMON_KEYS: readonly string[] = Object.keys(COMMON_FIELDS);

/**
 * a product of a group, each option chosen over it: each option's fields over the product's
 * own, one level deep; its value as its field where the product has that field (a runners'
 * length, a service's code: a number where the field is one), else only a choice among the
 * options (a tap's metal). An option not of it, or one giving its own value again (its key
 * gives it, once), throws; so does a field of neither the product's kind nor every product's
 */
function readProduct(group: string, key: string, base: unknown,
  selected: readonly (readonly [string, string])[]): ProductEntry {
  const at = `library: products/${group}.json: products.${key}`;
  const fields = fieldsOf(base);
  const kind = kindOf(group, fields.get('shape'));
  const options = json.check(OPTION_SETS, fields.get('options') ?? {}, `${at}.options`);
  fields.delete('options');
  for (const [field, value] of selected) {
    const data = options[field]?.[value];
    if (data === undefined) throw new Error(`${at}: no option ${field} ${value}`);
    const where = `${at}.options.${field}.${value}`;
    if (data[field] !== undefined) throw new Error(`${where}: ${field}: given by its key, once`);
    const own = ['options', 'shape'].filter(name => data[name] !== undefined);
    if (own.length) {
      throw new Error(`${where}: ${own.join(', ')}: the product's own, not an option's`);
    }
    if (kind.keys.includes(field) || COMMON_KEYS.includes(field)) {
      const asNumber = Number(value);
      const numeric = kind.numbers.includes(field) && value.trim() !== ''
        && Number.isFinite(asNumber);
      fields.set(field, numeric ? asNumber : value);
    }
    for (const [name, given] of Object.entries(data)) fields.set(name, given);
  }
  const others = [...fields.keys()].filter(name => !COMMON_KEYS.includes(name)
    && !kind.keys.includes(name) && fields.get(name) !== null);
  if (others.length) throw new Error(`${at}: ${others.join(', ')}: not known`);
  return {
    common: json.check(COMMON, picked(fields, COMMON_KEYS), at),
    kind: kind.read(picked(fields, kind.keys), at)
  };
}

/** the choices a product offers: by field, the values */
function optionsOf(group: string, key: string,
  base: unknown): ReadonlyMap<string, readonly string[]> {
  const at = `library: products/${group}.json: products.${key}.options`;
  const options = json.check(OPTION_SETS, fieldsOf(base).get('options') ?? {}, at);
  return new Map(Object.entries(options).map(([field, values]) => [field, Object.keys(values)]));
}

/** a products/<group>.json: its products by key, each read when chosen */
const PRODUCTS_FILE = v.strictObject({
    products: v.pipe(v.record(v.string(), v.unknown()), v.transform(Object.entries))
  } satisfies Fields<{ readonly products: readonly (readonly [string, unknown])[] }>);

/* ================= THE CATALOG ================= */

const CATALOG_VERSION = 1;
const SHOPS_VERSION = 1;
const MATERIALS_VERSION = 2;
const PRODUCTS_VERSION = 7;
const TEXTURE_VERSION = 1;

/** a value or, when none, what it says throws */
function found<Value>(value: Value | undefined, what: string): Value {
  if (value === undefined) throw new Error(`library: no ${what}`);
  return value;
}

/* ================= LOOKS ================= */

/** how a board looks: its decor, else its colour lacquered or matt; its core, fibre unless its
    maker says chipboard */
function boardLook(board: BoardEntry): Look {
  const core = board.core === undefined ? undefined
    : { color: board.core, surface: board.coreSurface ?? 'fibre' };
  const withCore = core === undefined ? {} : { core };
  if (board.texture !== undefined) {
    return { finish: 'decor', texture: board.texture,
      ...(board.color === undefined ? {} : { color: board.color }), ...withCore };
  }
  const color = found(board.color, 'colour nor decor of a board');
  return { finish: board.lacquered ? 'lacquer' : 'matt', color, ...withCore };
}

/** how a product looks: a board's, a tile's face; none: it is drawn in its materials */
function lookOf(kind: KindEntry): Look | undefined {
  if (kind.kind === 'board') return boardLook(kind.entry);
  if (kind.kind === 'tile') return { finish: 'tile', texture: kind.entry.texture };
  return undefined;
}

/* ================= KINDS ================= */

const boardOf = (key: string, board: BoardEntry): Board => ({
  thickness: board.thickness,
  ...(board.depth === undefined ? {} : { depth: board.depth }),
  ...(board.length === undefined ? {} : { length: board.length }),
  frameWidth: board.frameWidth ?? 0,
  lacquered: board.lacquered ?? false,
  factoryEdges: board.factoryEdges ?? [],
  solids: (box, finished, grain, cutouts) => shapes.board(box, { board: key,
    ...(finished ? { finished } : {}), ...(grain ? { grain } : {}) }, board.frameWidth ?? 0,
  cutouts)
});

/** the sizes a tile is made in, the same either way round */
const sameFormat = (first: Vec2, second: Vec2): boolean =>
  Math.min(...first) === Math.min(...second) && Math.max(...first) === Math.max(...second);

function tileOf(key: string, tile: TileEntry): Tile {
  const { length, width, joint } = tile;
  const formats: readonly Vec2[] = tile.formats ?? [[length, width]];
  const module = (size?: Vec2): TileModule => {
    if (size === undefined) return { length, width, joint };
    if (!formats.some(format => sameFormat(format, size))) {
      throw new Error(`library: ${key}: not made ${size[0]} × ${size[1]}`);
    }
    return { length: Math.max(...size), width: Math.min(...size), joint };
  };
  return { formats, joint, module };
}

function hingeOf(hinge: HingeEntry): Hinge {
  const { spacing, fromFront, diameter } = hinge.plate.holes;
  /**
   * its heights on a door: its row's count spread between fromEnd from each end; one on a shelf
   * moved over it (half its board and aboveShelf over its middle), then up a unit at a time till
   * its plate's holes miss the pins' holes (1 between their edges) and it is clear of every shelf
   */
  const heights = (door: Range, shelves: readonly number[], thickness: number,
    pins: readonly ShelfPinHole[]): readonly number[] | undefined => {
    const [bottom, top] = door;
    const height = top - bottom;
    const row = hinge.perDoor.find(each => each.maxHeight === undefined
      || height <= each.maxHeight);
    if (row === undefined) return undefined;
    const reach = thickness / 2 + hinge.aboveShelf;
    const near = shelves.filter(shelf => shelf > bottom && shelf < top);
    const missesPins = (at: number): boolean =>
      [at - spacing / 2, at + spacing / 2].every(holeAt => pins.every(pin =>
        Math.hypot(pin.fromFront - fromFront, pin.height - holeAt)
          >= (diameter + pin.diameter) / 2 + 1));
    const clear = (at: number): boolean =>
      near.every(shelf => Math.abs(at - shelf) >= reach) && missesPins(at);
    const spread = (_: unknown, i: number): number =>
      Math.round(bottom + hinge.fromEnd + ((height - 2 * hinge.fromEnd) * i) / (row.count - 1));
    return Array.from({ length: row.count }, spread).map(at => {
      const hit = near.find(shelf => Math.abs(at - shelf) < reach);
      if (hit === undefined) return at;
      let up = Math.ceil(hit + reach);
      while (!clear(up) && up < top) up++;
      return up;
    });
  };
  const shape = (hand: Hand, doorGap: number, edgeOffset: number): Shape =>
    shapes.hinge(hinge, hand, doorGap, edgeOffset);
  return { post: hinge.post, openingAngle: hinge.angle, heights, shape };
}

/** a drawer system's shape's dimensions, from its entry */
const drawerDimensions = (system: DrawerSystemEntry): DrawerSystemDimensions => ({
  sideFromCarcass: system.sideFromCarcass,
  sideThickness: system.sideThickness,
  sideHeight: system.box.sideHeight,
  fromBack: system.fromBack,
  fromFront: system.fromFront,
  holes: system.holes,
  hasGallery: system.hasGallery ?? false,
  isInner: system.inner !== undefined
});

/** an inner drawer's gap over the drawer under it, kept for innerLift */
const INNER_GAP = new WeakMap<DrawerSystem, number>();

function drawerSystemOf(key: string, system: DrawerSystemEntry): DrawerSystem {
  const { sideHeight, backHeight, bottom, back, lift } = system.box;
  const drawerBox = (onBottom: boolean, width: number, thickness: number): DrawerBox => {
    const bottomBoard: Box = {
      x: [bottom.inset / 2, width - bottom.inset / 2],
      y: [bottom.fromBack, bottom.fromBack + bottom.depth],
      h: [0, thickness]
    };
    const backBoard: Box = {
      x: [back.inset / 2, width - back.inset / 2],
      y: [bottom.fromBack, bottom.fromBack + thickness],
      h: [thickness, thickness + backHeight]
    };
    return { lift: onBottom ? lift.bottom : lift.above, boards: [bottomBoard, backBoard] };
  };
  const innerLift = (inner: DrawerSystem): number => {
    const gap = INNER_GAP.get(inner);
    if (gap === undefined) throw new Error(`library: ${key}: over it, a drawer not an inner one`);
    return sideHeight + gap;
  };
  const shape = (insideWidth: number, insideDepth: number): Shape =>
    shapes.drawerSystem(drawerDimensions(system), insideWidth, insideDepth);
  const made: DrawerSystem = { extension: system.length, drawerBox, innerLift, shape };
  if (system.inner !== undefined) INNER_GAP.set(made, system.inner.gap);
  return made;
}

function trapOf(trap: TrapDimensions): Trap {
  const [shortest] = trap.drop;
  const [reachLow, reachHigh] = trap.reach;
  /** as short as its maker allows; its outlet at the wall, a pipe to it beyond its reach */
  const layout = (fromWall: number): TrapLayout | undefined => {
    const reach = Math.min(fromWall - trap.outlet.length, reachHigh);
    if (reach < reachLow) return undefined;
    return { drop: shortest, reach, toWall: fromWall - reach - trap.outlet.length };
  };
  const shape = ({ drop, reach, toWall }: TrapLayout): Shape =>
    shapes.trap(trap, drop, reach, toWall);
  return { layout, shape };
}

function basinOf(basin: BasinEntry): Basin {
  const holes = basin.holes.map(hole => ({
    purpose: hole.for, diameter: hole.diameter, along: hole.along, fromBack: hole.fromBack
  }));
  const hole = (purpose: 'tap' | 'drain'): Vec3 | undefined => {
    const one = holes.find(each => each.purpose === purpose);
    return one === undefined ? undefined : [one.along, -one.fromBack, basin.body.height];
  };
  return { holes, hole, shape: () => shapes.basin(basin) };
}

/** an appliance's heights: an oven's or a microwave's body on its feet and its fascia, a
    dishwasher's door, a fridge-freezer's body */
function applianceOf(kind: KindEntry &
  { readonly kind: 'oven' | 'microwave' | 'dishwasher' | 'fridgeFreezer' }):
  Appliance {
  const body = kind.entry.body;
  const heights = (feetHeight: number): ApplianceHeights => {
    if (kind.kind === 'fridgeFreezer') return { body: [0, body.height] };
    if (kind.kind === 'dishwasher') {
      const door = kind.entry.door.height;
      return { feetHeight, body: [0, body.height], door: [body.height - door, body.height] };
    }
    const fasciaBottom = feetHeight + kind.entry.fascia.bottom;
    const fasciaTop = fasciaBottom + kind.entry.fascia.height;
    const bodyRange: Range = [feetHeight, feetHeight + body.height];
    return { feetHeight, body: bodyRange, fascia: [fasciaBottom, fasciaTop] };
  };
  return { body, heights };
}

/** the size a room gives a product, each one given over its maker's */
const sizeOver = (body: Size, size?: Partial<Size>): Size => ({
  width: size?.width ?? body.width,
  depth: size?.depth ?? body.depth,
  height: size?.height ?? body.height
});

/** a product drawn to the room's size, as a fixture */
const fixture = (draw: (size: Size) => Shape, body: Size): Fixture =>
  ({ shape: (size?: Partial<Size>) => draw(sizeOver(body, size)) });

/** what a room may ask a product as, by its kind */
function kindsOf(key: string, kind: KindEntry): Partial<ProductKinds> {
  if (kind.kind === 'board') return { board: boardOf(key, kind.entry) };
  if (kind.kind === 'tile') return { tile: tileOf(key, kind.entry) };
  if (kind.kind === 'hinge') return { hinge: hingeOf(kind.entry) };
  if (kind.kind === 'drawerSystem') return { drawerSystem: drawerSystemOf(key, kind.entry) };
  if (kind.kind === 'ballRunners') {
    const runners = kind.entry;
    const ballRunners: BallRunners = {
      length: runners.length, clearance: runners.clearance, extension: runners.length,
      shape: boxWidth => shapes.ballRunners(runners, boxWidth)
    };
    return { ballRunners };
  }
  if (kind.kind === 'pullOutRunners') {
    const runners = kind.entry;
    const pullOutRunners: PullOutRunners = {
      length: runners.length, clearance: runners.clearance, extension: runners.length,
      shape: (shelfWidth, leftGap, rightGap) =>
        shapes.pullOutRunners(runners, shelfWidth, leftGap, rightGap)
    };
    return { pullOutRunners };
  }
  if (kind.kind === 'bumper') {
    const bumper = kind.entry;
    return { bumper: { shape: doorGap => shapes.bumper(bumper.hole, doorGap) } };
  }
  if (kind.kind === 'shelfPin') {
    const pin = kind.entry;
    const hole = (fromFront: number, shelfBottom: number): ShelfPinHole =>
      ({ fromFront, height: shelfBottom - pin.belowShelf, diameter: pin.hole.diameter });
    return { shelfPin: { hole, shape: hand => shapes.shelfPin(pin, hand) } };
  }
  if (kind.kind === 'bins') {
    const bins = kind.entry;
    return {
      bins: { shape: (insideWidth, insideDepth) => shapes.bins(bins, insideWidth, insideDepth) }
    };
  }
  if (kind.kind === 'cupHandle') {
    const handle = kind.entry;
    return { cupHandle: { shape: (hand, front) => shapes.cupHandle(handle, hand, front) } };
  }
  if (kind.kind === 'leg') {
    const leg = kind.entry;
    return { leg: { shape: height => shapes.leg(leg, height) } };
  }
  if (kind.kind === 'downlight') {
    const downlight = kind.entry;
    return { downlight: { shape: ceiling => shapes.downlight(downlight, ceiling) } };
  }
  if (kind.kind === 'pendant') {
    const pendant = kind.entry;
    return { pendant: { shape: (ceiling, shade) => shapes.pendant(pendant, ceiling, shade) } };
  }
  if (kind.kind === 'plinthGrille') {
    const grille = kind.entry;
    return { plinthGrille: { shape: maxWidth => shapes.plinthGrille(grille, maxWidth) } };
  }
  if (kind.kind === 'trap') return { trap: trapOf(kind.entry) };
  if (kind.kind === 'sink') {
    const entry = kind.entry;
    const sink: Sink = {
      cutout: entry.cutout, drain: [0, 0, -entry.bowl.height], shape: () => shapes.sink(entry)
    };
    return { sink };
  }
  if (kind.kind === 'hob') {
    const hob = kind.entry;
    return { hob: { cutout: hob.cutout, shape: () => shapes.hob(hob) } };
  }
  if (kind.kind === 'basin') return { basin: basinOf(kind.entry) };
  if (kind.kind === 'oven') {
    const oven = kind.entry;
    return {
      appliance: applianceOf(kind),
      builtIn: { shape: feetHeight => shapes.oven(oven, feetHeight) }
    };
  }
  if (kind.kind === 'microwave') {
    const microwave = kind.entry;
    return {
      appliance: applianceOf(kind),
      builtIn: { shape: feetHeight => shapes.microwave(microwave, feetHeight) }
    };
  }
  if (kind.kind === 'dishwasher') {
    const dishwasher = kind.entry;
    return {
      appliance: applianceOf(kind), standing: { shape: () => shapes.dishwasher(dishwasher) }
    };
  }
  if (kind.kind === 'fridgeFreezer') {
    const fridge = kind.entry;
    return {
      appliance: applianceOf(kind),
      fridgeFreezer: { shape: hand => shapes.fridgeFreezer(fridge, hand) }
    };
  }
  if (kind.kind === 'hood') {
    const hood = kind.entry;
    return {
      hood: { shape: (worktopBelow, toCeiling) => shapes.hood(hood, worktopBelow, toCeiling) }
    };
  }
  if (kind.kind === 'coffeeMachine') {
    const machine = kind.entry;
    return { standing: { shape: () => shapes.coffeeMachine(machine.body) } };
  }
  if (kind.kind === 'airFryer') {
    const fryer = kind.entry;
    return { standing: { shape: () => shapes.airFryer(fryer.body) } };
  }
  if (kind.kind === 'kitchenTap') {
    const tap = kind.entry;
    return { standing: { shape: () => shapes.kitchenTap(tap) } };
  }
  if (kind.kind === 'basinTap') {
    const tap = kind.entry;
    return { standing: { shape: () => shapes.basinTap(tap) } };
  }
  if (kind.kind === 'glassDoor') {
    const door = kind.entry;
    return { glassDoor: { shape: hand => shapes.glassDoor(door, hand) } };
  }
  if (kind.kind === 'showerScreen') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.showerScreen(dimensions.fixedWidth, size), body) };
  }
  return { ...fixtureKind(kind) };
}

/** a product drawn to the room's size: its kind, by its shape */
function fixtureKind(kind: KindEntry): Partial<ProductKinds> {
  if (kind.kind === 'mirror') return { fixture: fixture(shapes.mirror, kind.entry.body) };
  if (kind.kind === 'linearDrain') {
    return { fixture: fixture(shapes.linearDrain, kind.entry.body) };
  }
  if (kind.kind === 'wallCabinet' || kind.kind === 'box') {
    const { body, dimensions } = kind.entry;
    const draw = kind.kind === 'box' ? shapes.box : shapes.wallCabinet;
    return { fixture: fixture(size => draw(dimensions.material, size), body) };
  }
  if (kind.kind === 'towelRail') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.towelRail(dimensions, size), body) };
  }
  if (kind.kind === 'wcFrame') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.wcFrame(dimensions, size), body) };
  }
  if (kind.kind === 'showerCorner') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.showerCorner(dimensions, size), body) };
  }
  if (kind.kind === 'showerSet') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.showerSet(dimensions, size), body) };
  }
  if (kind.kind === 'floorTap') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.floorTap(dimensions, size), body) };
  }
  if (kind.kind === 'bath') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.bath(dimensions, size), body) };
  }
  if (kind.kind === 'wcBowl') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.wcBowl(dimensions, size), body) };
  }
  if (kind.kind === 'pipe') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.pipe(dimensions, size), body) };
  }
  if (kind.kind === 'riser') {
    const { body, dimensions } = kind.entry;
    return { fixture: fixture(size => shapes.riser(dimensions, size), body) };
  }
  return {};
}

/* ================= PRODUCTS ================= */

function priceOf(common: CommonEntry, shops: ReadonlyMap<string, Shop>): Price | undefined {
  const price = common.price;
  if (price === undefined) return undefined;
  const shop = price.shop === undefined ? undefined
    : found(shops.get(price.shop), `shop ${price.shop}`);
  return {
    amount: price.amount,
    ...(shop === undefined ? {} : { shop }),
    ...(price.checked === undefined ? {} : { checked: price.checked })
  };
}

function productOf(key: string, group: string, entry: ProductEntry,
  shops: ReadonlyMap<string, Shop>): Product {
  const { common, kind } = entry;
  const kinds = kindsOf(key, kind);
  const look = lookOf(kind);
  const price = priceOf(common, shops);
  return Object.freeze({
    key,
    group,
    name: common.name,
    ...(common.spec === undefined ? {} : { spec: common.spec }),
    ...(common.maker === undefined ? {} : { maker: common.maker }),
    ...(common.source === undefined ? {} : { source: common.source }),
    ...(common.note === undefined ? {} : { note: common.note }),
    ...(common.pack === undefined ? {} : { pack: common.pack }),
    ...(common.code === undefined ? {} : { code: common.code }),
    ...(common.decor === undefined ? {} : { decor: common.decor }),
    ...(common.metal === undefined ? {} : { metal: common.metal }),
    ...(common.unit === undefined ? {} : { unit: common.unit }),
    ...(price === undefined ? {} : { price }),
    links: common.links ?? [],
    ...(look === undefined ? {} : { look }),
    kind<Name extends keyof ProductKinds>(name: Name): ProductKinds[Name] {
      const asked = kinds[name];
      if (asked === undefined) throw new Error(`library: ${key}: not a ${name}`);
      return asked;
    }
  });
}

/* ================= THE CATALOG ================= */

const shopOf = (shop: ShopEntry): Shop => ({ name: shop.name, links: shop.links ?? [] });

async function open(folder: URL): Promise<Catalog> {
  const read = <T>(path: string, format: string, version: number, schema: Schema<T>): Promise<T> =>
    json.read(new URL(path, folder), format, version, `library: ${path}`, schema);
  const index = await read('catalog.json', 'catalog', CATALOG_VERSION, CATALOG_FILE);
  const [shopsFile, materialsFile, ...groupFiles] = await Promise.all([
    read('shops.json', 'shops', SHOPS_VERSION, SHOPS_FILE),
    read('materials.json', 'materials', MATERIALS_VERSION, MATERIALS_FILE),
    ...index.groups.map(group =>
      read(`products/${group}.json`, 'products', PRODUCTS_VERSION, PRODUCTS_FILE))
  ]);
  const shops = new Map(shopsFile.shops.map(([key, shop]) => [key, shopOf(shop)]));
  const materials: ReadonlyMap<string, Material> = new Map(materialsFile.materials);

  /* every product by key, with its group; a key in two groups is a fault */
  const entries = new Map<string, { readonly group: string; readonly data: unknown }>();
  const keysOf = new Map<string, readonly string[]>();
  index.groups.forEach((group, i) => {
    const products = found(groupFiles[i], `products/${group}.json`).products;
    keysOf.set(group, products.map(([key]) => key));
    for (const [key, data] of products) {
      const twice = entries.get(key);
      if (twice !== undefined) throw new Error(`library: ${key} in ${twice.group} and in ${group}`);
      entries.set(key, { group, data });
    }
  });

  const made = new Map<string, Product>();
  const product = (key: string, options?: Options): Product => {
    const entry = found(entries.get(key), `product ${key}`);
    const pairs = Object.entries(options ?? {}).sort(([first], [second]) =>
      first < second ? -1 : first > second ? 1 : 0);
    const id = `${key} ${JSON.stringify(pairs)}`;
    const known = made.get(id);
    if (known !== undefined) return known;
    const result = productOf(key, entry.group, readProduct(entry.group, key, entry.data, pairs),
      shops);
    made.set(id, result);
    return result;
  };

  /* every product made once now, each option chosen in turn (a product sold in lengths has its
     length in its options), so a fault in the data shows when the catalog opens */
  const variantsOf = new Map<string, readonly Options[]>();
  for (const [key, entry] of entries) {
    const options = optionsOf(entry.group, key, entry.data);
    const variants = options.size === 0 ? [{}] : [...options].flatMap(([field, values]) =>
      values.map((value): Options => ({ [field]: value })));
    for (const each of variants) product(key, each);
    variantsOf.set(key, variants);
  }

  const textures = new Map<string, Promise<Texture>>();
  const texture = (key: string): Promise<Texture> => {
    const known = textures.get(key);
    if (known !== undefined) return known;
    const reading = read(`textures/${key}.json`, 'texture', TEXTURE_VERSION, TEXTURE_FILE);
    textures.set(key, reading);
    return reading;
  };

  return Object.freeze({
    product,
    groups: () => index.groups,
    productKeys: (group: string) => found(keysOf.get(group), `group ${group}`),
    variants: (key: string) => found(variantsOf.get(key), `product ${key}`),
    materialKeys: () => [...materials.keys()],
    material: (key: string) => found(materials.get(key), `material ${key}`),
    texture
  });
}

export const catalogs: Catalogs = { open };
