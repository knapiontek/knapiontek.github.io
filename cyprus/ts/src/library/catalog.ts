// ts/src/library/catalog.ts: library/catalog, implemented. Its contract: api/library/catalog.d.ts.
//
// The library's files, read when the catalog opens: the groups, the shops, the materials, the
// products. Their types are the library's own, kept here, never in api/. Each type of an entry
// has its keys listed beside it, and the compiler sees the list is every key of the type and no
// other; a key not of it is a fault in the file, said where it is. A product is made from its
// entry when asked, with what was chosen of it; every product with each of its options is made
// once when the catalog opens, so a fault in the data shows then, where it is.

import type { Box, Range, Vec2, Vec3 } from '../../api/core/geometry.js';
import type { Json } from '../../api/core/json.js';
import type {
  Appliance, ApplianceHeights, BallRunners, Basin, Board, Catalog, Catalogs, Chosen, Cutout,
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
import { json } from '../core/json.js';
import { shapes } from './shapes.js';

/* the parts of the shapes' dimensions, as the files give them */
type HingeCup = HingeDimensions['cup'];
type HingePlate = HingeDimensions['plate'];
type PlateHoles = HingePlate['holes'];
type DrawerHoles = DrawerSystemDimensions['holes'];
type BallRunnerHoles = BallRunnersDimensions['holes'];
type PullOutHoles = PullOutRunnersDimensions['holes'];
type HandleHoles = CupHandleDimensions['holes'];
type Bowl = SinkDimensions['bowl'];
type FridgeDoors = FridgeFreezerDimensions['doors'];
type DishwasherDoor = DishwasherDimensions['door'];
type TapBase = KitchenTapDimensions['base'];
type Spout = KitchenTapDimensions['spout'];
type Lever = KitchenTapDimensions['lever'];
type TrapOutlet = TrapDimensions['outlet'];
type RailTube = TowelRailDimensions['rail'];
type RailBracket = TowelRailDimensions['bracket'];
type RailInlet = TowelRailDimensions['inlet'];
type RailBars = TowelRailDimensions['bar'];
type ButtonPlate = WcFrameDimensions['plate'];
type FrameSteel = WcFrameDimensions['frame'];
type Cistern = WcFrameDimensions['cistern'];
type FrameFeet = WcFrameDimensions['feet'];
type CornerDoor = ShowerCornerDimensions['door'];
type ShowerArm = ShowerSetDimensions['arm'];
type Thermostat = ShowerSetDimensions['thermostat'];
type Handset = ShowerSetDimensions['handset'];
type TapColumn = FloorTapDimensions['column'];
type FloorSpout = FloorTapDimensions['spout'];
type BowlBolts = WcBowlDimensions['bolts'];
type Socket = RiserDimensions['socket'];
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


/* ================= TYPES OF ENTRIES ================= */

/** a type of an entry of a file: its keys */
interface EntryType {
  readonly keys: readonly string[];
}

/** a type of an entry, its keys every key of Entry (the compiler sees to it) */
function entryType<Entry>(keys: { readonly [key in keyof Entry]: true }): EntryType {
  return { keys: Object.keys(keys) };
}

/** an entry of a type: a key not of its type throws, saying where */
function entryOf(value: Json, type: EntryType): Json {
  const keys = value.entries().map(([key]) => key);
  const others = keys.filter(key => !type.keys.includes(key));
  if (others.length) value.fail(`${others.join(', ')}: not known`);
  return value;
}

/** a product's entry: what every product has and what its kind has; a key of neither throws */
function checkedProductOf(value: Json, kind: EntryType): Json {
  const keys = value.entries().map(([key]) => key);
  const others = keys.filter(key => !PRODUCT.keys.includes(key) && !kind.keys.includes(key));
  if (others.length) value.fail(`${others.join(', ')}: not known`);
  return value;
}

/* ================= VALUES ================= */

const numbers = (value: Json): readonly number[] => value.array().map(item => item.number());
const strings = (value: Json): readonly string[] => value.array().map(item => item.string());

/** two numbers */
function pair(value: Json): Vec2 {
  const items = numbers(value);
  const first = items[0];
  const second = items[1];
  if (items.length !== 2 || first === undefined || second === undefined) {
    return value.fail('two numbers');
  }
  return [first, second];
}

/** two numbers, the first not over the second */
function range(value: Json): Range {
  const [low, high] = pair(value);
  return low <= high ? [low, high] : value.fail('a range [low, high]');
}

/** two texts */
function twoTexts(value: Json): readonly [string, string] {
  const items = strings(value);
  const first = items[0];
  const second = items[1];
  if (items.length !== 2 || first === undefined || second === undefined) {
    return value.fail('two texts');
  }
  return [first, second];
}

/* ================= THE INDEX, THE SHOPS ================= */

/** catalog.json: the groups of products, each a file products/<group>.json */
interface CatalogFile {
  readonly groups: readonly string[];
}
const CATALOG_FILE = entryType<CatalogFile>({ groups: true });

function readCatalog(value: Json): CatalogFile {
  return { groups: strings(entryOf(value, CATALOG_FILE).required('groups')) };
}

/** a page: its name, its address */
interface LinkEntry {
  readonly name: string;
  readonly url?: string;
}
const LINK = entryType<LinkEntry>({ name: true, url: true });

function readLink(value: Json): LinkEntry {
  const link = entryOf(value, LINK);
  const name = link.required('name').string();
  const url = link.optional('url')?.string();
  return url === undefined ? { name } : { name, url };
}
const readLinks = (value: Json | undefined): readonly LinkEntry[] =>
  value?.array().map(readLink) ?? [];

/** a shop of shops.json, by its key */
interface ShopEntry {
  readonly name: string;
  readonly links?: readonly LinkEntry[];
}
const SHOPS_FILE = entryType<{ readonly shops: true }>({ shops: true });
const SHOP = entryType<ShopEntry>({ name: true, links: true });

function readShops(value: Json): ReadonlyMap<string, ShopEntry> {
  const shops = entryOf(value, SHOPS_FILE).required('shops').entries();
  return new Map(shops.map(([key, given]) => {
    const shop = entryOf(given, SHOP);
    const name = shop.required('name').string();
    return [key, { name, links: readLinks(shop.optional('links')) }];
  }));
}

/* ================= MATERIALS ================= */

type Noise = NonNullable<Material['noise']>;
type Grass = NonNullable<Material['grass']>;
type Slabs = NonNullable<Material['slabs']>;
type Wood = NonNullable<Material['wood']>;
type Picture = NonNullable<Material['image']>;
type Dot = Speckle['dots'][number];

const MATERIALS_FILE = entryType<{ readonly materials: true }>({ materials: true });
const MATERIAL = entryType<Material>({
  name: true, finish: true, color: true, roughness: true, metalness: true, clearcoat: true,
  clearcoatRoughness: true, opacity: true, reflect: true, emissive: true, glow: true, plan: true,
  hatch: true, noise: true, grass: true, slabs: true, wood: true, image: true, speckle: true
});
const NOISE = entryType<Noise>({ strength: true, grain: true, tile: true });
const GRASS = entryType<Grass>({ tile: true });
const SLABS = entryType<Slabs>({ size: true, jointColor: true });
const WOOD = entryType<Wood>({ decor: true, board: true, vertical: true });
const PICTURE = entryType<Picture>({ key: true, turn: true });
const SPECKLE = entryType<Speckle>({
  size: true, background: true, count: true, dot: true, tile: true, dots: true
});
const DOT = entryType<Dot>({ above: true, color: true, alpha: true });

function readSpeckle(given: Json): Speckle {
  const value = entryOf(given, SPECKLE);
  const dots = value.required('dots').array().map((each): Dot => {
    const dot = entryOf(each, DOT);
    const alpha = dot.optional('alpha');
    const band = { above: dot.required('above').number(), color: dot.required('color').string() };
    return alpha === undefined ? band : { ...band, alpha: pair(alpha) };
  });
  return {
    size: value.required('size').number(),
    background: value.required('background').string(),
    count: value.required('count').number(),
    dot: pair(value.required('dot')),
    tile: value.required('tile').number(),
    dots
  };
}

function readMaterial(given: Json): Material {
  const value = entryOf(given, MATERIAL);
  const text = (key: string): string | undefined => value.optional(key)?.string();
  const amount = (key: string): number | undefined => value.optional(key)?.number();
  const object = (key: string, type: EntryType): Json | undefined => {
    const field = value.optional(key);
    return field && entryOf(field, type);
  };
  const name = text('name');
  const finish = value.optional('finish')?.oneOf(['metal']);
  const color = text('color');
  const roughness = amount('roughness');
  const metalness = amount('metalness');
  const clearcoat = amount('clearcoat');
  const clearcoatRoughness = amount('clearcoatRoughness');
  const opacity = amount('opacity');
  const reflect = amount('reflect');
  const emissive = text('emissive');
  const glow = amount('glow');
  const plan = text('plan');
  const hatchValue = value.optional('hatch');
  const hatch = hatchValue && twoTexts(hatchValue);
  const noiseValue = object('noise', NOISE);
  const noise: Noise | undefined = noiseValue && {
    strength: noiseValue.required('strength').number(),
    grain: noiseValue.required('grain').number(),
    tile: noiseValue.required('tile').number()
  };
  const grassValue = object('grass', GRASS);
  const grass: Grass | undefined = grassValue && { tile: grassValue.required('tile').number() };
  const slabsValue = object('slabs', SLABS);
  const slabs: Slabs | undefined = slabsValue && {
    size: slabsValue.required('size').number(),
    jointColor: slabsValue.required('jointColor').string()
  };
  const woodValue = object('wood', WOOD);
  const wood: Wood | undefined = woodValue && {
    decor: woodValue.required('decor').string(),
    board: woodValue.required('board').number(),
    vertical: woodValue.required('vertical').boolean()
  };
  const imageValue = object('image', PICTURE);
  const image: Picture | undefined = imageValue && {
    key: imageValue.required('key').string(),
    turn: imageValue.required('turn').boolean()
  };
  const speckleValue = value.optional('speckle');
  const speckle = speckleValue && readSpeckle(speckleValue);
  return {
    ...(name === undefined ? {} : { name }),
    ...(finish === undefined ? {} : { finish }),
    ...(color === undefined ? {} : { color }),
    ...(roughness === undefined ? {} : { roughness }),
    ...(metalness === undefined ? {} : { metalness }),
    ...(clearcoat === undefined ? {} : { clearcoat }),
    ...(clearcoatRoughness === undefined ? {} : { clearcoatRoughness }),
    ...(opacity === undefined ? {} : { opacity }),
    ...(reflect === undefined ? {} : { reflect }),
    ...(emissive === undefined ? {} : { emissive }),
    ...(glow === undefined ? {} : { glow }),
    ...(plan === undefined ? {} : { plan }),
    ...(hatch === undefined ? {} : { hatch }),
    ...(noise === undefined ? {} : { noise }),
    ...(grass === undefined ? {} : { grass }),
    ...(slabs === undefined ? {} : { slabs }),
    ...(wood === undefined ? {} : { wood }),
    ...(image === undefined ? {} : { image }),
    ...(speckle === undefined ? {} : { speckle })
  };
}

function readMaterials(value: Json): ReadonlyMap<string, Material> {
  const materials = entryOf(value, MATERIALS_FILE).required('materials').entries();
  return new Map(materials.map(([key, material]) => [key, readMaterial(material)]));
}

/* ================= TEXTURES ================= */

const TEXTURE = entryType<Texture>({ kind: true, size: true, faces: true });

function readTexture(given: Json): Texture {
  const value = entryOf(given, TEXTURE);
  return {
    kind: value.required('kind').oneOf(['wood', 'stone']),
    size: pair(value.required('size')),
    faces: strings(value.required('faces'))
  };
}

/* ================= PRODUCTS: WHAT EVERY ONE HAS ================= */

/** a price as checked: per unit, in a shop (its key in shops.json), in a month (YYYY-MM) */
interface PriceEntry {
  readonly amount: number;
  readonly shop?: string;
  readonly checked?: string;
}
const PRICE = entryType<PriceEntry>({ amount: true, shop: true, checked: true });

function readPrice(given: Json): PriceEntry {
  const price = entryOf(given, PRICE);
  const shop = price.optional('shop')?.string();
  const checked = price.optional('checked')?.string();
  return {
    amount: price.required('amount').number(),
    ...(shop === undefined ? {} : { shop }),
    ...(checked === undefined ? {} : { checked })
  };
}

/** what every product may have */
interface CommonEntry {
  readonly name: string;
  readonly code?: string;
  readonly decor?: string;
  readonly unit?: string;
  readonly price?: PriceEntry;
  readonly links?: readonly LinkEntry[];
  readonly shape?: string;
}
/** what a product offers to choose, by field, by value: the fields each choice changes; each
    read when chosen */
interface Offering {
  readonly options?: { readonly [option: string]: { readonly [value: string]: unknown } };
}
/** what every product has, its kind's fields apart */
const PRODUCT = entryType<CommonEntry & Offering>({
  name: true, code: true, decor: true, unit: true, price: true, links: true, shape: true,
  options: true
});

/* ================= PRODUCTS: THEIR KINDS ================= */

interface BoardEntry {
  readonly thickness: number;
  readonly depth?: number;
  readonly frameWidth?: number;
  readonly lacquered?: boolean;
  readonly factoryEdges?: readonly string[];
  readonly texture?: string;
  readonly color?: string;
  readonly core?: string;
  readonly coreSurface?: 'chipboard' | 'fibre';
}
const BOARD = entryType<BoardEntry>({
  thickness: true, depth: true, frameWidth: true, lacquered: true,
  factoryEdges: true, texture: true, color: true, core: true, coreSurface: true
});

function readBoard(value: Json): BoardEntry {
  const depth = value.optional('depth')?.number();
  const frameWidth = value.optional('frameWidth')?.number();
  const lacquered = value.optional('lacquered')?.boolean();
  const edges = value.optional('factoryEdges');
  const texture = value.optional('texture')?.string();
  const color = value.optional('color')?.string();
  const core = value.optional('core')?.string();
  const coreSurface = value.optional('coreSurface')?.oneOf(['chipboard', 'fibre']);
  return {
    thickness: value.required('thickness').number(),
    ...(depth === undefined ? {} : { depth }),
    ...(frameWidth === undefined ? {} : { frameWidth }),
    ...(lacquered === undefined ? {} : { lacquered }),
    ...(edges === undefined ? {} : { factoryEdges: strings(edges) }),
    ...(texture === undefined ? {} : { texture }),
    ...(color === undefined ? {} : { color }),
    ...(core === undefined ? {} : { core }),
    ...(coreSurface === undefined ? {} : { coreSurface })
  };
}

interface TileEntry {
  readonly length: number;
  readonly width: number;
  readonly joint: number;
  readonly formats?: readonly Vec2[];
  readonly texture: string;
}
const TILE = entryType<TileEntry>({
  length: true, width: true, joint: true, formats: true, texture: true
});

function readTile(value: Json): TileEntry {
  const formats = value.optional('formats')?.array().map(pair);
  return {
    length: value.required('length').number(),
    width: value.required('width').number(),
    joint: value.required('joint').number(),
    ...(formats === undefined ? {} : { formats }),
    texture: value.required('texture').string()
  };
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
const HINGE = entryType<HingeEntry>({
  post: true, angle: true, perDoor: true, fromEnd: true, aboveShelf: true, cup: true, plate: true
});
const HINGE_ROW = entryType<HingeRowEntry>({ maxHeight: true, count: true });
const CUP = entryType<HingeCup>({ diameter: true, depth: true, fromEdge: true, inDoor: true });
const PLATE = entryType<HingePlate>({
  height: true, thickness: true, fromFront: true, holes: true
});
const PLATE_HOLES = entryType<PlateHoles>({
  spacing: true, fromFront: true, diameter: true, depth: true
});

function readHinge(value: Json): HingeEntry {
  const perDoor = value.required('perDoor').array().map((given): HingeRowEntry => {
    const row = entryOf(given, HINGE_ROW);
    const maxHeight = row.optional('maxHeight')?.number();
    const count = row.required('count').number();
    return maxHeight === undefined ? { count } : { maxHeight, count };
  });
  const cup = entryOf(value.required('cup'), CUP);
  const plate = entryOf(value.required('plate'), PLATE);
  const holes = entryOf(plate.required('holes'), PLATE_HOLES);
  return {
    post: value.required('post').number(),
    angle: value.required('angle').number(),
    perDoor,
    fromEnd: value.required('fromEnd').number(),
    aboveShelf: value.required('aboveShelf').number(),
    cup: {
      diameter: cup.required('diameter').number(),
      depth: cup.required('depth').number(),
      fromEdge: cup.required('fromEdge').number(),
      inDoor: cup.required('inDoor').number()
    },
    plate: {
      height: plate.required('height').number(),
      thickness: plate.required('thickness').number(),
      fromFront: range(plate.required('fromFront')),
      holes: {
        spacing: holes.required('spacing').number(),
        fromFront: holes.required('fromFront').number(),
        diameter: holes.required('diameter').number(),
        depth: holes.required('depth').number()
      }
    }
  };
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
  readonly holes: DrawerHoles;
  readonly hasGallery?: boolean;
  readonly inner?: { readonly gap: number };
}
const DRAWER_SYSTEM = entryType<DrawerSystemEntry>({
  length: true, sideFromCarcass: true, sideThickness: true, fromBack: true, fromFront: true,
  box: true, holes: true, hasGallery: true, inner: true
});
const DRAWER_HOLES = entryType<DrawerHoles>({
  diameter: true, depth: true, fromFront: true, belowDrawer: true
});
const DRAWER_BOX = entryType<DrawerBoxEntry>({
  sideHeight: true, backHeight: true, bottom: true, back: true, lift: true
});
const DRAWER_BOTTOM = entryType<DrawerBoxEntry['bottom']>({
  inset: true, depth: true, fromBack: true
});
const DRAWER_BACK = entryType<DrawerBoxEntry['back']>({ inset: true });
const DRAWER_LIFT = entryType<DrawerBoxEntry['lift']>({ bottom: true, above: true });
const INNER = entryType<NonNullable<DrawerSystemEntry['inner']>>({ gap: true });

const readInner = (value: Json): NonNullable<DrawerSystemEntry['inner']> =>
  ({ gap: entryOf(value, INNER).required('gap').number() });

function readDrawerSystem(value: Json): DrawerSystemEntry {
  const box = entryOf(value.required('box'), DRAWER_BOX);
  const bottom = entryOf(box.required('bottom'), DRAWER_BOTTOM);
  const back = entryOf(box.required('back'), DRAWER_BACK);
  const lift = entryOf(box.required('lift'), DRAWER_LIFT);
  const inner = value.optional('inner');
  const holes = entryOf(value.required('holes'), DRAWER_HOLES);
  const hasGallery = value.optional('hasGallery')?.boolean();
  return {
    length: value.required('length').number(),
    sideFromCarcass: value.required('sideFromCarcass').number(),
    sideThickness: value.required('sideThickness').number(),
    fromBack: value.required('fromBack').number(),
    fromFront: value.required('fromFront').number(),
    holes: {
      diameter: holes.required('diameter').number(),
      depth: holes.required('depth').number(),
      fromFront: numbers(holes.required('fromFront')),
      belowDrawer: holes.required('belowDrawer').number()
    },
    ...(hasGallery === undefined ? {} : { hasGallery }),
    box: {
      sideHeight: box.required('sideHeight').number(),
      backHeight: box.required('backHeight').number(),
      bottom: {
        inset: bottom.required('inset').number(),
        depth: bottom.required('depth').number(),
        fromBack: bottom.required('fromBack').number()
      },
      back: { inset: back.required('inset').number() },
      lift: { bottom: lift.required('bottom').number(), above: lift.required('above').number() }
    },
    ...(inner === undefined ? {} : { inner: readInner(inner) })
  };
}

const BALL_RUNNERS = entryType<BallRunnersDimensions>({
  length: true, height: true, clearance: true, holes: true
});
const BALL_HOLES = entryType<BallRunnerHoles>({
  diameter: true, depth: true, fromFront: true, aboveBottom: true
});

function readBallRunners(value: Json): BallRunnersDimensions {
  const holes = entryOf(value.required('holes'), BALL_HOLES);
  return {
    length: value.required('length').number(),
    height: value.required('height').number(),
    clearance: value.required('clearance').number(),
    holes: {
      diameter: holes.required('diameter').number(),
      depth: holes.required('depth').number(),
      fromFront: numbers(holes.required('fromFront')),
      aboveBottom: holes.required('aboveBottom').number()
    }
  };
}

/** a pull-out shelf's runners: their shape's dimensions; the gap they take beside it */
interface PullOutRunnersEntry extends PullOutRunnersDimensions {
  readonly clearance: number;
}
const PULL_OUT_RUNNERS = entryType<PullOutRunnersEntry>({
  length: true, clearance: true, holes: true
});
const PULL_OUT_HOLES = entryType<PullOutHoles>({
  diameter: true, depth: true, fromFront: true, belowShelf: true
});

function readPullOutRunners(value: Json): PullOutRunnersEntry {
  const holes = entryOf(value.required('holes'), PULL_OUT_HOLES);
  return {
    length: value.required('length').number(),
    clearance: value.required('clearance').number(),
    holes: {
      diameter: holes.required('diameter').number(),
      depth: holes.required('depth').number(),
      fromFront: numbers(holes.required('fromFront')),
      belowShelf: holes.required('belowShelf').number()
    }
  };
}

const DRILLED = entryType<Drilling>({ diameter: true, depth: true });

function readDrilled(value: Json): Drilling {
  const hole = entryOf(value, DRILLED);
  return { diameter: hole.required('diameter').number(), depth: hole.required('depth').number() };
}

const BUMPER = entryType<BumperEntry>({ hole: true });

const SHELF_PIN = entryType<ShelfPinDimensions>({ hole: true, belowShelf: true });

const readShelfPin = (value: Json): ShelfPinDimensions => ({
  hole: readDrilled(value.required('hole')),
  belowShelf: value.required('belowShelf').number()
});

const BINS = entryType<BinsDimensions>({ count: true, height: true });

const readBins = (value: Json): BinsDimensions => ({
  count: value.required('count').number(),
  height: value.required('height').number()
});

const CUP_HANDLE = entryType<CupHandleDimensions>({
  length: true, width: true, depth: true, holes: true
});
const HANDLE_HOLES = entryType<HandleHoles>({ spacing: true, diameter: true });

function readCupHandle(value: Json): CupHandleDimensions {
  const holes = entryOf(value.required('holes'), HANDLE_HOLES);
  return {
    length: value.required('length').number(),
    width: value.required('width').number(),
    depth: value.required('depth').number(),
    holes: {
      spacing: holes.required('spacing').number(),
      diameter: holes.required('diameter').number()
    }
  };
}

const LEG = entryType<LegDimensions>({ radius: true, footRadius: true, footHeight: true });
const DOWNLIGHT = entryType<DownlightDimensions>({ diameter: true, depth: true });
const PENDANT = entryType<PendantDimensions>({ shadeDiameter: true });

const readLeg = (value: Json): LegDimensions => ({
  radius: value.required('radius').number(),
  footRadius: value.required('footRadius').number(),
  footHeight: value.required('footHeight').number()
});

const PLINTH_GRILLE = entryType<PlinthGrilleDimensions>({ width: true, height: true });

const readPlinthGrille = (value: Json): PlinthGrilleDimensions => ({
  width: value.required('width').number(),
  height: value.required('height').number()
});

const TRAP = entryType<TrapDimensions>({ drain: true, drop: true, reach: true, outlet: true });
const DRAIN = entryType<TrapDimensions['drain']>({ diameter: true });
const OUTLET = entryType<TrapOutlet>({
  height: true, length: true, diameter: true, socketDiameter: true
});

function readTrap(value: Json): TrapDimensions {
  const outlet = entryOf(value.required('outlet'), OUTLET);
  return {
    drain: { diameter: entryOf(value.required('drain'), DRAIN).required('diameter').number() },
    drop: range(value.required('drop')),
    reach: range(value.required('reach')),
    outlet: {
      height: outlet.required('height').number(),
      length: outlet.required('length').number(),
      diameter: outlet.required('diameter').number(),
      socketDiameter: outlet.required('socketDiameter').number()
    }
  };
}

const CUTOUT = entryType<Cutout>({ width: true, depth: true });

function readCutout(value: Json): Cutout {
  const cutout = entryOf(value.required('cutout'), CUTOUT);
  return { width: cutout.required('width').number(), depth: cutout.required('depth').number() };
}

const FOOTPRINT = entryType<Footprint>({ width: true, depth: true });

function readFootprint(value: Json): Footprint {
  const footprint = entryOf(value, FOOTPRINT);
  return {
    width: footprint.required('width').number(),
    depth: footprint.required('depth').number()
  };
}

/** a sink: its shape's dimensions; the cut-out it needs in the worktop */
interface SinkEntry extends SinkDimensions {
  readonly cutout: Cutout;
}
const SINK = entryType<SinkEntry>({
  body: true, bowl: true, rimHeight: true, wallThickness: true, cutout: true
});
const BOWL = entryType<Bowl>({ width: true, height: true, depth: true });

function readSink(value: Json): SinkEntry {
  const bowl = entryOf(value.required('bowl'), BOWL);
  return {
    body: readFootprint(value.required('body')),
    bowl: {
      width: bowl.required('width').number(),
      height: bowl.required('height').number(),
      depth: bowl.required('depth').number()
    },
    rimHeight: value.required('rimHeight').number(),
    wallThickness: value.required('wallThickness').number(),
    cutout: readCutout(value)
  };
}

const BODY = entryType<Size>({ width: true, depth: true, height: true });

function readBody(value: Json): Size {
  const body = entryOf(value.required('body'), BODY);
  return {
    width: body.required('width').number(),
    depth: body.required('depth').number(),
    height: body.required('height').number()
  };
}

/** a hob: its shape's dimensions; the cut-out it needs in the worktop */
interface HobEntry extends HobDimensions {
  readonly cutout: Cutout;
}
const HOB = entryType<HobEntry>({ body: true, glass: true, cutout: true });

const readHob = (value: Json): HobEntry => ({
  body: readBody(value),
  glass: readFootprint(value.required('glass')),
  cutout: readCutout(value)
});

const HOOD = entryType<HoodDimensions>({ body: true, chimney: true });

const readHood = (value: Json): HoodDimensions =>
  ({ body: readBody(value), chimney: readFootprint(value.required('chimney')) });

const COFFEE_MACHINE = entryType<BodyEntry>({ body: true });
const AIR_FRYER = entryType<BodyEntry>({ body: true });

const KITCHEN_TAP = entryType<KitchenTapDimensions>({
  height: true, length: true, base: true, tubeDiameter: true, bendReach: true, spout: true,
  lever: true
});
const TAP_BASE = entryType<TapBase>({ diameter: true, height: true });
const SPOUT = entryType<Spout>({ height: true, reach: true });
const LEVER = entryType<Lever>({ height: true, length: true });

function readKitchenTap(value: Json): KitchenTapDimensions {
  const base = entryOf(value.required('base'), TAP_BASE);
  const spout = entryOf(value.required('spout'), SPOUT);
  const lever = entryOf(value.required('lever'), LEVER);
  return {
    height: value.required('height').number(),
    length: value.required('length').number(),
    base: {
      diameter: base.required('diameter').number(),
      height: base.required('height').number()
    },
    tubeDiameter: value.required('tubeDiameter').number(),
    bendReach: value.required('bendReach').number(),
    spout: { height: spout.required('height').number(), reach: spout.required('reach').number() },
    lever: { height: lever.required('height').number(), length: lever.required('length').number() }
  };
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
const BASIN = entryType<BasinEntry>({
  body: true, wallThickness: true, shelfDepth: true, material: true, holes: true
});
const BASIN_HOLE = entryType<BasinHoleEntry>({
  for: true, diameter: true, along: true, fromBack: true
});

function readBasin(value: Json): BasinEntry {
  const holes = value.required('holes').array().map((given): BasinHoleEntry => {
    const hole = entryOf(given, BASIN_HOLE);
    return {
      for: hole.required('for').oneOf(['tap', 'drain']),
      diameter: hole.required('diameter').number(),
      along: hole.required('along').number(),
      fromBack: hole.required('fromBack').number()
    };
  });
  return {
    body: readBody(value),
    wallThickness: value.required('wallThickness').number(),
    shelfDepth: value.required('shelfDepth').number(),
    material: value.required('material').string(),
    holes
  };
}

const BASIN_TAP = entryType<BasinTapDimensions>({ height: true, spoutLength: true });

const readBasinTap = (value: Json): BasinTapDimensions =>
  ({
    height: value.required('height').number(),
    spoutLength: value.required('spoutLength').number()
  });

/* ---------- drawn to the room's size: each its body (its maker's size) and its own ---------- */

/** a product drawn to the room's size: its maker's size, what its shape is drawn with */
interface FixtureEntry<Dimensions> {
  readonly body: Size;
  readonly dimensions: Dimensions;
}

const MIRROR = entryType<{ readonly body: Size }>({ body: true });
const LINEAR_DRAIN = entryType<{ readonly body: Size }>({ body: true });
const WALL_CABINET = entryType<{ readonly body: Size } & MaterialEntry>({
  body: true, material: true
});
const BOX = entryType<{ readonly body: Size } & MaterialEntry>({ body: true, material: true });

const readMaterialOf = (value: Json): MaterialEntry =>
  ({ material: value.required('material').string() });

const GLASS_DOOR = entryType<GlassDoorDimensions>({ body: true, material: true, angle: true });

const readGlassDoor = (value: Json): GlassDoorDimensions => ({
  body: readBody(value),
  material: value.required('material').string(),
  angle: value.required('angle').number()
});

const SHOWER_SCREEN = entryType<{ readonly body: Size; readonly fixedWidth: number }>({
  body: true, fixedWidth: true
});

const TOWEL_RAIL = entryType<{ readonly body: Size } & TowelRailDimensions>({
  body: true, rail: true, bracket: true, inlet: true, bar: true
});
const RAIL_TUBE = entryType<RailTube>({ radius: true });
const RAIL_BRACKET = entryType<RailBracket>({ radius: true, heights: true });
const RAIL_INLET = entryType<RailInlet>({ radius: true, heights: true });
const RAIL_BARS = entryType<RailBars>({ radius: true, length: true, pitch: true, groups: true });

function readTowelRail(value: Json): TowelRailDimensions {
  const rail = entryOf(value.required('rail'), RAIL_TUBE);
  const bracket = entryOf(value.required('bracket'), RAIL_BRACKET);
  const inlet = entryOf(value.required('inlet'), RAIL_INLET);
  const bar = entryOf(value.required('bar'), RAIL_BARS);
  return {
    rail: { radius: rail.required('radius').number() },
    bracket: {
      radius: bracket.required('radius').number(),
      heights: numbers(bracket.required('heights'))
    },
    inlet: { radius: inlet.required('radius').number(), heights: range(inlet.required('heights')) },
    bar: {
      radius: bar.required('radius').number(),
      length: bar.required('length').number(),
      pitch: bar.required('pitch').number(),
      groups: bar.required('groups').array().map(range)
    }
  };
}

const WC_FRAME = entryType<{ readonly body: Size } & WcFrameDimensions>({
  body: true, plate: true, frame: true, cistern: true, feet: true
});
const BUTTON_PLATE = entryType<ButtonPlate>({
  width: true, height: true, centreHeight: true, thickness: true, slot: true
});
const FRAME_STEEL = entryType<FrameSteel>({ profileSize: true, fromWall: true, railHeight: true });
const CISTERN = entryType<Cistern>({ inset: true, fromWall: true, heights: true });
const FRAME_FEET = entryType<FrameFeet>({ width: true, fromWall: true, height: true });

function readWcFrame(value: Json): WcFrameDimensions {
  const plate = entryOf(value.required('plate'), BUTTON_PLATE);
  const frame = entryOf(value.required('frame'), FRAME_STEEL);
  const cistern = entryOf(value.required('cistern'), CISTERN);
  const feet = entryOf(value.required('feet'), FRAME_FEET);
  return {
    plate: {
      width: plate.required('width').number(),
      height: plate.required('height').number(),
      centreHeight: plate.required('centreHeight').number(),
      thickness: plate.required('thickness').number(),
      slot: pair(plate.required('slot'))
    },
    frame: {
      profileSize: frame.required('profileSize').number(),
      fromWall: range(frame.required('fromWall')),
      railHeight: frame.required('railHeight').number()
    },
    cistern: {
      inset: cistern.required('inset').number(),
      fromWall: range(cistern.required('fromWall')),
      heights: range(cistern.required('heights'))
    },
    feet: {
      width: feet.required('width').number(),
      fromWall: range(feet.required('fromWall')),
      height: feet.required('height').number()
    }
  };
}

const SHOWER_CORNER = entryType<{ readonly body: Size } & ShowerCornerDimensions>({
  body: true, glassThickness: true, frontFromWall: true, frontWidth: true, sideLength: true,
  fixedWidth: true, paneHeight: true,
  door: true
});
const CORNER_DOOR = entryType<CornerDoor>({ angle: true, sign: true });

function readShowerCorner(value: Json): ShowerCornerDimensions {
  const door = entryOf(value.required('door'), CORNER_DOOR);
  const sign = door.required('sign').number();
  return {
    glassThickness: value.required('glassThickness').number(),
    frontFromWall: value.required('frontFromWall').number(),
    frontWidth: value.required('frontWidth').number(),
    sideLength: value.required('sideLength').number(),
    fixedWidth: value.required('fixedWidth').number(),
    paneHeight: value.required('paneHeight').number(),
    door: {
      angle: door.required('angle').number(),
      sign: sign === 1 ? 1 : sign === -1 ? -1 : door.fail('sign: 1 or -1')
    }
  };
}

const SHOWER_SET = entryType<{ readonly body: Size } & ShowerSetDimensions>({
  body: true, arm: true, head: true, thermostat: true, handset: true
});
const SHOWER_ARM = entryType<ShowerArm>({ x: true, h: true, reach: true, rise: true });
const RADIUS = entryType<{ readonly radius: number }>({ radius: true });
const THERMOSTAT = entryType<Thermostat>({ x: true, h: true });
const HANDSET = entryType<Handset>({ x: true, h: true });

const radiusOf = (value: Json): { readonly radius: number } =>
  ({ radius: entryOf(value, RADIUS).required('radius').number() });

function readShowerSet(value: Json): ShowerSetDimensions {
  const arm = entryOf(value.required('arm'), SHOWER_ARM);
  const thermostat = entryOf(value.required('thermostat'), THERMOSTAT);
  const handset = entryOf(value.required('handset'), HANDSET);
  return {
    arm: {
      x: arm.required('x').number(),
      h: arm.required('h').number(),
      reach: arm.required('reach').number(),
      rise: arm.required('rise').number()
    },
    head: radiusOf(value.required('head')),
    thermostat: { x: range(thermostat.required('x')), h: thermostat.required('h').number() },
    handset: { x: handset.required('x').number(), h: handset.required('h').number() }
  };
}

const FLOOR_TAP = entryType<{ readonly body: Size } & FloorTapDimensions>({
  body: true, column: true, plate: true, spout: true
});
const TAP_COLUMN = entryType<TapColumn>({ x: true, radius: true, height: true });
const FLOOR_SPOUT = entryType<FloorSpout>({ reach: true, h: true });

function readFloorTap(value: Json): FloorTapDimensions {
  const column = entryOf(value.required('column'), TAP_COLUMN);
  const spout = entryOf(value.required('spout'), FLOOR_SPOUT);
  return {
    column: {
      x: column.required('x').number(),
      radius: column.required('radius').number(),
      height: column.required('height').number()
    },
    plate: radiusOf(value.required('plate')),
    spout: { reach: spout.required('reach').number(), h: spout.required('h').number() }
  };
}

const BATH = entryType<{ readonly body: Size } & BathDimensions>({
  body: true, rimWidth: true, floorHeight: true, material: true
});

const readBath = (value: Json): BathDimensions => ({
  rimWidth: value.required('rimWidth').number(),
  floorHeight: value.required('floorHeight').number(),
  material: value.required('material').string()
});

const WC_BOWL = entryType<{ readonly body: Size } & WcBowlDimensions>({
  body: true, rimHeight: true, bolts: true, material: true
});
const BOWL_BOLTS = entryType<BowlBolts>({ inset: true, h: true });

function readWcBowl(value: Json): WcBowlDimensions {
  const bolts = entryOf(value.required('bolts'), BOWL_BOLTS);
  return {
    rimHeight: value.required('rimHeight').number(),
    bolts: { inset: bolts.required('inset').number(), h: bolts.required('h').number() },
    material: value.required('material').string()
  };
}

const PIPE = entryType<{ readonly body: Size } & PipeDimensions>({
  body: true, segments: true, material: true
});

const readPipe = (value: Json): PipeDimensions => ({
  segments: value.required('segments').number(),
  material: value.required('material').string()
});

const RISER = entryType<{ readonly body: Size } & RiserDimensions>({
  body: true, segments: true, socket: true, material: true
});
const SOCKET = entryType<Socket>({ radius: true, height: true, centreHeight: true });

function readRiser(value: Json): RiserDimensions {
  const socket = entryOf(value.required('socket'), SOCKET);
  return {
    segments: value.required('segments').number(),
    socket: {
      radius: socket.required('radius').number(),
      height: socket.required('height').number(),
      centreHeight: socket.required('centreHeight').number()
    },
    material: value.required('material').string()
  };
}

/** a fixture's entry: its body, its own as read */
function fixtureOf<Dimensions>(value: Json, read: (value: Json) => Dimensions):
  FixtureEntry<Dimensions> {
  return { body: readBody(value), dimensions: read(value) };
}

const FASCIA = entryType<Fascia>({ width: true, height: true, thickness: true, bottom: true });
const HINGED_DOOR = entryType<HingedDoor>({ hinge: true, angle: true });

function readFascia(value: Json): Fascia {
  const fascia = entryOf(value.required('fascia'), FASCIA);
  return {
    width: fascia.required('width').number(),
    height: fascia.required('height').number(),
    thickness: fascia.required('thickness').number(),
    bottom: fascia.required('bottom').number()
  };
}

function readHingedDoor(value: Json): HingedDoor {
  const door = entryOf(value.required('door'), HINGED_DOOR);
  return {
    hinge: door.required('hinge').oneOf(['left', 'right', 'bottom']),
    angle: door.required('angle').number()
  };
}

const OVEN = entryType<OvenDimensions>({
  body: true, fascia: true, door: true, controlPanelHeight: true
});

const readOven = (value: Json): OvenDimensions => ({
  body: readBody(value),
  fascia: readFascia(value),
  door: readHingedDoor(value),
  controlPanelHeight: value.required('controlPanelHeight').number()
});

const MICROWAVE = entryType<MicrowaveDimensions>({
  body: true, fascia: true, door: true, controlColumnWidth: true
});

const readMicrowave = (value: Json): MicrowaveDimensions => ({
  body: readBody(value),
  fascia: readFascia(value),
  door: readHingedDoor(value),
  controlColumnWidth: value.required('controlColumnWidth').number()
});

const DISHWASHER = entryType<DishwasherDimensions>({ body: true, door: true });
const DISHWASHER_DOOR = entryType<DishwasherDoor>({ height: true, angle: true });

function readDishwasher(value: Json): DishwasherDimensions {
  const door = entryOf(value.required('door'), DISHWASHER_DOOR);
  return {
    body: readBody(value),
    door: { height: door.required('height').number(), angle: door.required('angle').number() }
  };
}

const FRIDGE = entryType<FridgeFreezerDimensions>({ body: true, doorDepth: true, doors: true });
const FRIDGE_DOORS = entryType<FridgeDoors>({ freezer: true, fridge: true, angle: true });
const DOOR_SPAN = entryType<DoorSpan>({ bottom: true, top: true });

function readDoorSpan(value: Json): DoorSpan {
  const span = entryOf(value, DOOR_SPAN);
  return { bottom: span.required('bottom').number(), top: span.required('top').number() };
}

function readFridge(value: Json): FridgeFreezerDimensions {
  const doors = entryOf(value.required('doors'), FRIDGE_DOORS);
  return {
    body: readBody(value),
    doorDepth: value.required('doorDepth').number(),
    doors: {
      freezer: readDoorSpan(doors.required('freezer')),
      fridge: readDoorSpan(doors.required('fridge')),
      angle: doors.required('angle').number()
    }
  };
}

/** a product of no kind a room asks: what every product has, only */
const PLAIN = entryType<object>({});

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
  | { readonly kind: 'mirror'; readonly entry: { readonly body: Size } }
  | { readonly kind: 'linearDrain'; readonly entry: { readonly body: Size } }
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

/** the type of a product's entry, by its group or its shape */
function productType(group: string, shape: string | undefined): EntryType {
  if (group === 'boards') return BOARD;
  if (group === 'tiles') return TILE;
  if (shape === 'hinge') return HINGE;
  if (shape === 'drawerSystem') return DRAWER_SYSTEM;
  if (shape === 'ballRunners') return BALL_RUNNERS;
  if (shape === 'pullOutRunners') return PULL_OUT_RUNNERS;
  if (shape === 'bumper') return BUMPER;
  if (shape === 'shelfPin') return SHELF_PIN;
  if (shape === 'bins') return BINS;
  if (shape === 'cupHandle') return CUP_HANDLE;
  if (shape === 'leg') return LEG;
  if (shape === 'downlight') return DOWNLIGHT;
  if (shape === 'pendant') return PENDANT;
  if (shape === 'plinthGrille') return PLINTH_GRILLE;
  if (shape === 'trap') return TRAP;
  if (shape === 'sink') return SINK;
  if (shape === 'hob') return HOB;
  if (shape === 'basin') return BASIN;
  if (shape === 'oven') return OVEN;
  if (shape === 'microwave') return MICROWAVE;
  if (shape === 'hood') return HOOD;
  if (shape === 'coffeeMachine') return COFFEE_MACHINE;
  if (shape === 'airFryer') return AIR_FRYER;
  if (shape === 'kitchenTap') return KITCHEN_TAP;
  if (shape === 'basinTap') return BASIN_TAP;
  if (shape === 'mirror') return MIRROR;
  if (shape === 'linearDrain') return LINEAR_DRAIN;
  if (shape === 'wallCabinet') return WALL_CABINET;
  if (shape === 'box') return BOX;
  if (shape === 'glassDoor') return GLASS_DOOR;
  if (shape === 'showerScreen') return SHOWER_SCREEN;
  if (shape === 'towelRail') return TOWEL_RAIL;
  if (shape === 'wcFrame') return WC_FRAME;
  if (shape === 'showerCorner') return SHOWER_CORNER;
  if (shape === 'showerSet') return SHOWER_SET;
  if (shape === 'floorTap') return FLOOR_TAP;
  if (shape === 'bath') return BATH;
  if (shape === 'wcBowl') return WC_BOWL;
  if (shape === 'pipe') return PIPE;
  if (shape === 'riser') return RISER;
  if (shape === 'dishwasher') return DISHWASHER;
  if (shape === 'fridgeFreezer') return FRIDGE;
  if (shape !== undefined) throw new Error(`library: no shape ${shape}`);
  return PLAIN;
}

function readKind(type: EntryType, value: Json): KindEntry {
  if (type === BOARD) return { kind: 'board', entry: readBoard(value) };
  if (type === TILE) return { kind: 'tile', entry: readTile(value) };
  if (type === HINGE) return { kind: 'hinge', entry: readHinge(value) };
  if (type === DRAWER_SYSTEM) return { kind: 'drawerSystem', entry: readDrawerSystem(value) };
  if (type === BALL_RUNNERS) return { kind: 'ballRunners', entry: readBallRunners(value) };
  if (type === PULL_OUT_RUNNERS) {
    return { kind: 'pullOutRunners', entry: readPullOutRunners(value) };
  }
  if (type === BUMPER) {
    return { kind: 'bumper', entry: { hole: readDrilled(value.required('hole')) } };
  }
  if (type === SHELF_PIN) return { kind: 'shelfPin', entry: readShelfPin(value) };
  if (type === BINS) return { kind: 'bins', entry: readBins(value) };
  if (type === CUP_HANDLE) return { kind: 'cupHandle', entry: readCupHandle(value) };
  if (type === LEG) return { kind: 'leg', entry: readLeg(value) };
  if (type === DOWNLIGHT) {
    const entry = {
      diameter: value.required('diameter').number(), depth: value.required('depth').number()
    };
    return { kind: 'downlight', entry };
  }
  if (type === PENDANT) {
    return { kind: 'pendant', entry: { shadeDiameter: value.required('shadeDiameter').number() } };
  }
  if (type === PLINTH_GRILLE) return { kind: 'plinthGrille', entry: readPlinthGrille(value) };
  if (type === TRAP) return { kind: 'trap', entry: readTrap(value) };
  if (type === SINK) return { kind: 'sink', entry: readSink(value) };
  if (type === HOB) return { kind: 'hob', entry: readHob(value) };
  if (type === BASIN) return { kind: 'basin', entry: readBasin(value) };
  if (type === OVEN) return { kind: 'oven', entry: readOven(value) };
  if (type === MICROWAVE) return { kind: 'microwave', entry: readMicrowave(value) };
  if (type === HOOD) return { kind: 'hood', entry: readHood(value) };
  if (type === COFFEE_MACHINE) return { kind: 'coffeeMachine', entry: { body: readBody(value) } };
  if (type === AIR_FRYER) return { kind: 'airFryer', entry: { body: readBody(value) } };
  if (type === KITCHEN_TAP) return { kind: 'kitchenTap', entry: readKitchenTap(value) };
  if (type === BASIN_TAP) return { kind: 'basinTap', entry: readBasinTap(value) };
  if (type === MIRROR) return { kind: 'mirror', entry: { body: readBody(value) } };
  if (type === LINEAR_DRAIN) return { kind: 'linearDrain', entry: { body: readBody(value) } };
  if (type === WALL_CABINET) {
    return { kind: 'wallCabinet', entry: fixtureOf(value, readMaterialOf) };
  }
  if (type === BOX) return { kind: 'box', entry: fixtureOf(value, readMaterialOf) };
  if (type === GLASS_DOOR) return { kind: 'glassDoor', entry: readGlassDoor(value) };
  if (type === SHOWER_SCREEN) {
    const fixedWidth = (screen: Json): ScreenEntry =>
      ({ fixedWidth: screen.required('fixedWidth').number() });
    return { kind: 'showerScreen', entry: fixtureOf(value, fixedWidth) };
  }
  if (type === TOWEL_RAIL) return { kind: 'towelRail', entry: fixtureOf(value, readTowelRail) };
  if (type === WC_FRAME) return { kind: 'wcFrame', entry: fixtureOf(value, readWcFrame) };
  if (type === SHOWER_CORNER) {
    return { kind: 'showerCorner', entry: fixtureOf(value, readShowerCorner) };
  }
  if (type === SHOWER_SET) return { kind: 'showerSet', entry: fixtureOf(value, readShowerSet) };
  if (type === FLOOR_TAP) return { kind: 'floorTap', entry: fixtureOf(value, readFloorTap) };
  if (type === BATH) return { kind: 'bath', entry: fixtureOf(value, readBath) };
  if (type === WC_BOWL) return { kind: 'wcBowl', entry: fixtureOf(value, readWcBowl) };
  if (type === PIPE) return { kind: 'pipe', entry: fixtureOf(value, readPipe) };
  if (type === RISER) return { kind: 'riser', entry: fixtureOf(value, readRiser) };
  if (type === DISHWASHER) return { kind: 'dishwasher', entry: readDishwasher(value) };
  if (type === FRIDGE) return { kind: 'fridgeFreezer', entry: readFridge(value) };
  return { kind: 'none' };
}

/* ================= PRODUCTS: AS CHOSEN ================= */

/** an option chosen: its field, its value (the option's key), its own fields */
interface ChosenOption {
  readonly field: string;
  readonly value: string;
  readonly data: Json;
}

/** an option's value, as its key gives it: a text, or a number where a number is read */
function valueOf(chosen: ChosenOption): Json {
  const wrong = (what: string): never => chosen.data.fail(`${chosen.value}: ${what}`);
  return {
    required: () => wrong('an object'),
    optional: () => wrong('an object'),
    fail: what => chosen.data.fail(what),
    string: () => chosen.value,
    number: () => {
      const number = Number(chosen.value);
      return chosen.value.trim() !== '' && Number.isFinite(number) ? number : wrong('a number');
    },
    boolean: () => wrong('a flag'),
    oneOf: words =>
      words.find(word => word === chosen.value) ?? wrong(`one of ${words.join(', ')}`),
    array: () => wrong('a list'),
    entries: () => wrong('an object')
  };
}

/**
 * a product's data with what was chosen of it: each option's fields over the product's own, one
 * level deep; its value as its field where the product's type has that field (a runners' length,
 * a service's code), else only a choice among the options (a tap's metal)
 */
function chosenOver(base: Json, options: readonly ChosenOption[], type: EntryType): Json {
  const valued = options.filter(chosen =>
    type.keys.includes(chosen.field) || PRODUCT.keys.includes(chosen.field));
  const own = (key: string): Json | undefined => {
    for (const chosen of [...options].reverse()) {
      if (key === chosen.field && valued.includes(chosen)) return valueOf(chosen);
      const value = chosen.data.optional(key);
      if (value !== undefined) return value;
    }
    return undefined;
  };
  const entries = (): readonly (readonly [string, Json])[] => {
    const fields = new Map(base.entries());
    for (const chosen of options) {
      if (valued.includes(chosen)) fields.set(chosen.field, valueOf(chosen));
      for (const [key, value] of chosen.data.entries()) fields.set(key, value);
    }
    return [...fields];
  };
  return {
    required: key => own(key) ?? base.required(key),
    optional: key => own(key) ?? base.optional(key),
    fail: what => base.fail(what),
    string: () => base.string(),
    number: () => base.number(),
    boolean: () => base.boolean(),
    oneOf: words => base.oneOf(words),
    array: () => base.array(),
    entries
  };
}

/** a product as read, with what was chosen of it */
interface ProductEntry {
  readonly common: CommonEntry;
  readonly kind: KindEntry;
}

/** the choices a product offers: by field, the values */
function optionsOf(data: Json): ReadonlyMap<string, readonly string[]> {
  const options = data.optional('options')?.entries() ?? [];
  return new Map(options.map(([field, values]) => [field, values.entries().map(([key]) => key)]));
}

/**
 * a product of a group, each option chosen over it; an option not of it, or one giving its own
 * value again (its key gives it, once), throws
 */
function readProduct(group: string, base: Json,
  chosen: readonly (readonly [string, string])[]): ProductEntry {
  const type = productType(group, base.optional('shape')?.string());
  const options = chosen.map(([field, value]): ChosenOption => {
    const data = base.optional('options')?.optional(field)?.optional(value);
    if (data === undefined) return base.fail(`no option ${field} ${value}`);
    if (data.optional(field) !== undefined) data.fail(`${field}: given by its key, once`);
    const own = ['options', 'shape'].filter(key => data.optional(key) !== undefined);
    if (own.length) data.fail(`${own.join(', ')}: the product's own, not an option's`);
    return { field, value, data };
  });
  const value = checkedProductOf(options.length ? chosenOver(base, options, type) : base, type);
  const code = value.optional('code')?.string();
  const decor = value.optional('decor')?.string();
  const unit = value.optional('unit')?.string();
  const priceValue = value.optional('price');
  const price = priceValue && readPrice(priceValue);
  const shape = value.optional('shape')?.string();
  const common: CommonEntry = {
    name: value.required('name').string(),
    ...(code === undefined ? {} : { code }),
    ...(decor === undefined ? {} : { decor }),
    ...(unit === undefined ? {} : { unit }),
    ...(price === undefined ? {} : { price }),
    links: readLinks(value.optional('links')),
    ...(shape === undefined ? {} : { shape })
  };
  return { common, kind: readKind(type, value) };
}

/** a products/<group>.json: its products by key, each read when chosen */
const PRODUCTS_FILE = entryType<{ readonly products: true }>({ products: true });

function readProducts(value: Json): readonly (readonly [string, Json])[] {
  return entryOf(value, PRODUCTS_FILE).required('products').entries();
}

/* ================= THE CATALOG ================= */

const CATALOG_VERSION = 1;
const SHOPS_VERSION = 1;
const MATERIALS_VERSION = 2;
const PRODUCTS_VERSION = 4;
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
  if (board.texture !== undefined) return { finish: 'decor', texture: board.texture, ...withCore };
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

const boardOf = (board: BoardEntry): Board => ({
  thickness: board.thickness,
  ...(board.depth === undefined ? {} : { depth: board.depth }),
  frameWidth: board.frameWidth ?? 0,
  lacquered: board.lacquered ?? false,
  factoryEdges: board.factoryEdges ?? []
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
  if (kind.kind === 'board') return { board: boardOf(kind.entry) };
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
    const shape = (size?: Partial<Size>): Shape =>
      shapes.showerScreen(dimensions.fixedWidth, sizeOver(body, size));
    return { showerScreen: { shape } };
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

function productOf(key: string, entry: ProductEntry, shops: ReadonlyMap<string, Shop>): Product {
  const { common, kind } = entry;
  const kinds = kindsOf(key, kind);
  const look = lookOf(kind);
  const price = priceOf(common, shops);
  return Object.freeze({
    key,
    name: common.name,
    ...(common.code === undefined ? {} : { code: common.code }),
    ...(common.decor === undefined ? {} : { decor: common.decor }),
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
  const read = (path: string, format: string, version: number): Promise<Json> =>
    json.read(new URL(path, folder), format, version, `library: ${path}`);
  const index = readCatalog(await read('catalog.json', 'catalog', CATALOG_VERSION));
  const [shopsFile, materialsFile, ...groupFiles] = await Promise.all([
    read('shops.json', 'shops', SHOPS_VERSION),
    read('materials.json', 'materials', MATERIALS_VERSION),
    ...index.groups.map(group => read(`products/${group}.json`, 'products', PRODUCTS_VERSION))
  ]);
  const shopEntries = readShops(found(shopsFile, 'shops.json'));
  const shops = new Map([...shopEntries].map(([key, shop]) => [key, shopOf(shop)]));
  const materials: ReadonlyMap<string, Material> = readMaterials(found(materialsFile,
    'materials.json'));

  /* every product by key, with its group; a key in two groups is a fault */
  const entries = new Map<string, { readonly group: string; readonly data: Json }>();
  const keysOf = new Map<string, readonly string[]>();
  index.groups.forEach((group, i) => {
    const products = readProducts(found(groupFiles[i], `products/${group}.json`));
    keysOf.set(group, products.map(([key]) => key));
    for (const [key, data] of products) {
      const twice = entries.get(key);
      if (twice !== undefined) throw new Error(`library: ${key} in ${twice.group} and in ${group}`);
      entries.set(key, { group, data });
    }
  });

  const made = new Map<string, Product>();
  const product = (key: string, chosen?: Chosen): Product => {
    const entry = found(entries.get(key), `product ${key}`);
    const pairs = Object.entries(chosen ?? {}).sort(([first], [second]) =>
      first < second ? -1 : first > second ? 1 : 0);
    const id = `${key} ${JSON.stringify(pairs)}`;
    const known = made.get(id);
    if (known !== undefined) return known;
    const result = productOf(key, readProduct(entry.group, entry.data, pairs), shops);
    made.set(id, result);
    return result;
  };

  /* every product made once now, each option chosen in turn (a product sold in lengths has its
     length in its options), so a fault in the data shows when the catalog opens */
  for (const [key, entry] of entries) {
    const options = optionsOf(entry.data);
    if (options.size === 0) product(key);
    for (const [field, values] of options) {
      for (const value of values) product(key, { [field]: value });
    }
  }

  const textures = new Map<string, Promise<Texture>>();
  const texture = (key: string): Promise<Texture> => {
    const known = textures.get(key);
    if (known !== undefined) return known;
    const reading = read(`textures/${key}.json`, 'texture', TEXTURE_VERSION).then(readTexture);
    textures.set(key, reading);
    return reading;
  };

  return Object.freeze({
    product,
    productKeys: (group: string) => found(keysOf.get(group), `group ${group}`),
    materialKeys: () => [...materials.keys()],
    material: (key: string) => found(materials.get(key), `material ${key}`),
    texture
  });
}

export const catalogs: Catalogs = { open };
