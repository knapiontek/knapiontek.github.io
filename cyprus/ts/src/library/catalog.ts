// ts/src/library/catalog.ts: library/catalog, implemented. Its contract: ts/api/library/catalog.ts.
//
// The library's files, read when the catalog opens: the groups, the shops, the materials, the
// products. Their types are the library's own, kept here, never in api/. Each type of an entry
// has its keys listed beside it, and the compiler sees the list is every key of the type and no
// other; a key not of it is a fault in the file, said where it is. A product is made from its
// entry when asked, with what was chosen of it; every product with each of its options is made
// once when the catalog opens, so a fault in the data shows then, where it is.

import type { Box, Range, Vec2, Vec3 } from '../../api/core/geometry';
import type { Json } from '../../api/core/json';
import type {
  Appliance, ApplianceHeights, Basin, Board, Catalog, Catalogs, Cutout, DrawerBox, DrawerSystem,
  Hinge, Look, Material, Price, Product, ProductKinds, Runners, Shop, ShelfPinHole, Sink, Speckle,
  Texture, Tile, TileModule, Trap, TrapLayout
} from '../../api/library/catalog';
import type { Hole, Shape, ShapeOptions, Size } from '../../api/library/shapes';
import { json } from '../core/json';

/* ================= TYPES OF ENTRIES ================= */

/** a type of an entry of a file: its keys */
interface EntryType {
  readonly keys: readonly string[];
}

/** a type of an entry, its keys every key of Entry (the compiler sees to it) */
function entryType<Entry>(keys: Record<keyof Entry, true>): EntryType {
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
  readonly draw?: string;
}
/** what a product offers to choose, by field, by value: the fields each choice changes; each
    read when chosen */
interface Offering {
  readonly options?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
}
/** what every product has, its kind's fields apart */
const PRODUCT = entryType<CommonEntry & Offering>({
  name: true, code: true, decor: true, unit: true, price: true, links: true, draw: true,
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
/** its mounting plate's holes: apart, from the carcass's front, across */
interface PlateHolesEntry {
  readonly spacing: number;
  readonly fromFront: number;
  readonly diameter: number;
}
interface HingeEntry {
  readonly post: number;
  readonly angle: number;
  readonly perDoor: readonly HingeRowEntry[];
  readonly fromEnd: number;
  readonly aboveShelf: number;
  readonly plate: { readonly holes: PlateHolesEntry };
}
const HINGE = entryType<HingeEntry>({
  post: true, angle: true, perDoor: true, fromEnd: true, aboveShelf: true, plate: true
});
const HINGE_ROW = entryType<HingeRowEntry>({ maxHeight: true, count: true });
const PLATE = entryType<HingeEntry['plate']>({ holes: true });
const PLATE_HOLES = entryType<PlateHolesEntry>({ spacing: true, fromFront: true, diameter: true });

function readHinge(value: Json): HingeEntry {
  const perDoor = value.required('perDoor').array().map((given): HingeRowEntry => {
    const row = entryOf(given, HINGE_ROW);
    const maxHeight = row.optional('maxHeight')?.number();
    const count = row.required('count').number();
    return maxHeight === undefined ? { count } : { maxHeight, count };
  });
  const plate = entryOf(value.required('plate'), PLATE);
  const holes = entryOf(plate.required('holes'), PLATE_HOLES);
  return {
    post: value.required('post').number(),
    angle: value.required('angle').number(),
    perDoor,
    fromEnd: value.required('fromEnd').number(),
    aboveShelf: value.required('aboveShelf').number(),
    plate: {
      holes: {
        spacing: holes.required('spacing').number(),
        fromFront: holes.required('fromFront').number(),
        diameter: holes.required('diameter').number()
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
interface DrawerSystemEntry {
  readonly length: number;
  readonly box: DrawerBoxEntry;
  readonly inner?: { readonly gap: number };
}
const DRAWER_SYSTEM = entryType<DrawerSystemEntry>({ length: true, box: true, inner: true });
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
  return {
    length: value.required('length').number(),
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

interface RunnersEntry {
  readonly length: number;
  readonly clearance: number;
}
const RUNNERS = entryType<RunnersEntry>({ length: true, clearance: true });

const readRunners = (value: Json): RunnersEntry => ({
  length: value.required('length').number(),
  clearance: value.required('clearance').number()
});

interface TrapEntry {
  readonly drop: Range;
  readonly reach: Range;
  readonly outlet: { readonly length: number };
}
const TRAP = entryType<TrapEntry>({ drop: true, reach: true, outlet: true });
const OUTLET = entryType<TrapEntry['outlet']>({ length: true });

const readTrap = (value: Json): TrapEntry => ({
  drop: range(value.required('drop')),
  reach: range(value.required('reach')),
  outlet: { length: entryOf(value.required('outlet'), OUTLET).required('length').number() }
});

const CUTOUT = entryType<Cutout>({ width: true, depth: true });

function readCutout(value: Json): Cutout {
  const cutout = entryOf(value.required('cutout'), CUTOUT);
  return { width: cutout.required('width').number(), depth: cutout.required('depth').number() };
}

interface SinkEntry {
  readonly cutout: Cutout;
  readonly bowl: { readonly height: number };
}
const SINK = entryType<SinkEntry>({ cutout: true, bowl: true });
const BOWL = entryType<SinkEntry['bowl']>({ height: true });

const readSink = (value: Json): SinkEntry => ({
  cutout: readCutout(value),
  bowl: { height: entryOf(value.required('bowl'), BOWL).required('height').number() }
});

interface HobEntry {
  readonly cutout: Cutout;
}
const HOB = entryType<HobEntry>({ cutout: true });

const BODY = entryType<Size>({ width: true, depth: true, height: true });

function readBody(value: Json): Size {
  const body = entryOf(value.required('body'), BODY);
  return {
    width: body.required('width').number(),
    depth: body.required('depth').number(),
    height: body.required('height').number()
  };
}

/** a basin's hole: what for, its diameter, along from its middle, from its back */
interface BasinHoleEntry {
  readonly for: 'tap' | 'drain';
  readonly diameter: number;
  readonly along: number;
  readonly fromBack: number;
}
interface BasinEntry {
  readonly body: Size;
  readonly holes: readonly BasinHoleEntry[];
}
const BASIN = entryType<BasinEntry>({ body: true, holes: true });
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
  return { body: readBody(value), holes };
}

/** an oven, a microwave: its body; its fascia, over its bottom, so high */
interface OvenEntry {
  readonly body: Size;
  readonly fascia: { readonly bottom: number; readonly height: number };
}
const OVEN = entryType<OvenEntry>({ body: true, fascia: true });
const FASCIA = entryType<OvenEntry['fascia']>({ bottom: true, height: true });

function readOven(value: Json): OvenEntry {
  const fascia = entryOf(value.required('fascia'), FASCIA);
  return {
    body: readBody(value),
    fascia: {
      bottom: fascia.required('bottom').number(),
      height: fascia.required('height').number()
    }
  };
}

/** a dishwasher: its body; its door, so high */
interface DishwasherEntry {
  readonly body: Size;
  readonly door: { readonly height: number };
}
const DISHWASHER = entryType<DishwasherEntry>({ body: true, door: true });
const DOOR = entryType<DishwasherEntry['door']>({ height: true });

const readDishwasher = (value: Json): DishwasherEntry => ({
  body: readBody(value),
  door: { height: entryOf(value.required('door'), DOOR).required('height').number() }
});

interface FridgeEntry {
  readonly body: Size;
}
const FRIDGE = entryType<FridgeEntry>({ body: true });

/** a product of no kind a room asks: what every product has, only */
const PLAIN = entryType<object>({});

/** a product's kind, by its group or its drawing, with what its kind has */
type KindEntry =
  | { readonly kind: 'board'; readonly entry: BoardEntry }
  | { readonly kind: 'tile'; readonly entry: TileEntry }
  | { readonly kind: 'hinge'; readonly entry: HingeEntry }
  | { readonly kind: 'drawerSystem'; readonly entry: DrawerSystemEntry }
  | { readonly kind: 'runners'; readonly entry: RunnersEntry }
  | { readonly kind: 'trap'; readonly entry: TrapEntry }
  | { readonly kind: 'sink'; readonly entry: SinkEntry }
  | { readonly kind: 'hob'; readonly entry: HobEntry }
  | { readonly kind: 'basin'; readonly entry: BasinEntry }
  | { readonly kind: 'oven'; readonly entry: OvenEntry }
  | { readonly kind: 'dishwasher'; readonly entry: DishwasherEntry }
  | { readonly kind: 'fridgeFreezer'; readonly entry: FridgeEntry }
  | { readonly kind: 'none' };

/** the type of a product's entry, by its group or its drawing */
function productType(group: string, draw: string | undefined): EntryType {
  if (group === 'boards') return BOARD;
  if (group === 'tiles') return TILE;
  if (draw === 'hinge') return HINGE;
  if (draw === 'drawerSystem') return DRAWER_SYSTEM;
  if (draw === 'ballRunners' || draw === 'pullOutRunners') return RUNNERS;
  if (draw === 'trap') return TRAP;
  if (draw === 'sink') return SINK;
  if (draw === 'hob') return HOB;
  if (draw === 'basin') return BASIN;
  if (draw === 'oven' || draw === 'microwave') return OVEN;
  if (draw === 'dishwasher') return DISHWASHER;
  if (draw === 'fridgeFreezer') return FRIDGE;
  return PLAIN;
}

function readKind(type: EntryType, value: Json): KindEntry {
  if (type === BOARD) return { kind: 'board', entry: readBoard(value) };
  if (type === TILE) return { kind: 'tile', entry: readTile(value) };
  if (type === HINGE) return { kind: 'hinge', entry: readHinge(value) };
  if (type === DRAWER_SYSTEM) return { kind: 'drawerSystem', entry: readDrawerSystem(value) };
  if (type === RUNNERS) return { kind: 'runners', entry: readRunners(value) };
  if (type === TRAP) return { kind: 'trap', entry: readTrap(value) };
  if (type === SINK) return { kind: 'sink', entry: readSink(value) };
  if (type === HOB) return { kind: 'hob', entry: { cutout: readCutout(value) } };
  if (type === BASIN) return { kind: 'basin', entry: readBasin(value) };
  if (type === OVEN) return { kind: 'oven', entry: readOven(value) };
  if (type === DISHWASHER) return { kind: 'dishwasher', entry: readDishwasher(value) };
  if (type === FRIDGE) return { kind: 'fridgeFreezer', entry: { body: readBody(value) } };
  return { kind: 'none' };
}

/* ================= PRODUCTS: AS CHOSEN ================= */

/** an option chosen: its field, its value (the option's key), its own fields */
interface Chosen {
  readonly field: string;
  readonly value: string;
  readonly data: Json;
}

/** an option's value, as its key gives it: a text, or a number where a number is read */
function valueOf(chosen: Chosen): Json {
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
function chosenOver(base: Json, options: readonly Chosen[], type: EntryType): Json {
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
  const type = productType(group, base.optional('draw')?.string());
  const options = chosen.map(([field, value]): Chosen => {
    const data = base.optional('options')?.optional(field)?.optional(value);
    if (data === undefined) return base.fail(`no option ${field} ${value}`);
    if (data.optional(field) !== undefined) data.fail(`${field}: given by its key, once`);
    const own = ['options', 'draw'].filter(key => data.optional(key) !== undefined);
    if (own.length) data.fail(`${own.join(', ')}: the product's own, not an option's`);
    return { field, value, data };
  });
  const value = checkedProductOf(options.length ? chosenOver(base, options, type) : base, type);
  const code = value.optional('code')?.string();
  const decor = value.optional('decor')?.string();
  const unit = value.optional('unit')?.string();
  const priceValue = value.optional('price');
  const price = priceValue && readPrice(priceValue);
  const draw = value.optional('draw')?.string();
  const common: CommonEntry = {
    name: value.required('name').string(),
    ...(code === undefined ? {} : { code }),
    ...(decor === undefined ? {} : { decor }),
    ...(unit === undefined ? {} : { unit }),
    ...(price === undefined ? {} : { price }),
    links: readLinks(value.optional('links')),
    ...(draw === undefined ? {} : { draw })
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
const PRODUCTS_VERSION = 3;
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
    pins: readonly ShelfPinHole[]): readonly number[] => {
    const [bottom, top] = door;
    const height = top - bottom;
    const row = hinge.perDoor.find(each => each.maxHeight === undefined
      || height <= each.maxHeight);
    if (row === undefined) return [];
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
  return { post: hinge.post, travel: hinge.angle, heights };
}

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
  const made: DrawerSystem = { travel: system.length, drawerBox, innerLift };
  if (system.inner !== undefined) INNER_GAP.set(made, system.inner.gap);
  return made;
}

function trapOf(trap: TrapEntry): Trap {
  const [shortest] = trap.drop;
  const [reachLow, reachHigh] = trap.reach;
  /** as short as its maker allows; its outlet at the wall, a pipe to it beyond its reach */
  const layout = (fromWall: number): TrapLayout | undefined => {
    const reach = Math.min(fromWall - trap.outlet.length, reachHigh);
    if (reach < reachLow) return undefined;
    return { drop: shortest, reach, toWall: fromWall - reach - trap.outlet.length };
  };
  return { layout };
}

function basinOf(basin: BasinEntry): Basin {
  const holes = basin.holes.map(hole => ({
    purpose: hole.for, diameter: hole.diameter, along: hole.along, fromBack: hole.fromBack
  }));
  const hole = (purpose: 'tap' | 'drain'): Vec3 | undefined => {
    const one = holes.find(each => each.purpose === purpose);
    return one === undefined ? undefined : [one.along, -one.fromBack, basin.body.height];
  };
  return { holes, hole };
}

/** an appliance's heights: an oven's or a microwave's body on its feet and its fascia, a
    dishwasher's door, a fridge-freezer's body */
function applianceOf(kind: KindEntry & { readonly kind: 'oven' | 'dishwasher' | 'fridgeFreezer' }):
  Appliance {
  const body = kind.entry.body;
  const heights = (options?: ShapeOptions): ApplianceHeights => {
    const feet = options?.feet ?? 0;
    if (kind.kind === 'fridgeFreezer') return { body: [0, body.height] };
    if (kind.kind === 'dishwasher') {
      const door = kind.entry.door.height;
      return { feet, body: [0, body.height], door: [body.height - door, body.height] };
    }
    const fasciaBottom = feet + kind.entry.fascia.bottom;
    const fasciaTop = fasciaBottom + kind.entry.fascia.height;
    return { feet, body: [feet, feet + body.height], fascia: [fasciaBottom, fasciaTop] };
  };
  return { body, heights };
}

/** what a room may ask a product as, by its kind */
function kindsOf(key: string, kind: KindEntry): Partial<ProductKinds> {
  if (kind.kind === 'board') return { board: boardOf(kind.entry) };
  if (kind.kind === 'tile') return { tile: tileOf(key, kind.entry) };
  if (kind.kind === 'hinge') return { hinge: hingeOf(kind.entry) };
  if (kind.kind === 'drawerSystem') return { drawerSystem: drawerSystemOf(key, kind.entry) };
  if (kind.kind === 'runners') {
    const runners: Runners =
      { length: kind.entry.length, gap: kind.entry.clearance, travel: kind.entry.length };
    return { runners };
  }
  if (kind.kind === 'trap') return { trap: trapOf(kind.entry) };
  if (kind.kind === 'sink') {
    const sink: Sink = { cutout: kind.entry.cutout, drain: [0, 0, -kind.entry.bowl.height] };
    return { sink };
  }
  if (kind.kind === 'hob') return { hob: { cutout: kind.entry.cutout } };
  if (kind.kind === 'basin') return { basin: basinOf(kind.entry) };
  if (kind.kind === 'oven' || kind.kind === 'dishwasher' || kind.kind === 'fridgeFreezer') {
    return { appliance: applianceOf(kind) };
  }
  return {};
}

/* ================= SHAPES ================= */

/** a product with nothing to draw: no parts, in the size the room gives */
const nothing = (size?: Partial<Size>): Shape => ({
  size: { width: size?.width ?? 0, depth: size?.depth ?? 0, height: size?.height ?? 0 },
  parts: [],
  movers: [],
  lights: [],
  holes: [],
  anchor: [0, 0, 0]
});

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
  const shape = (size?: Partial<Size>): Shape => {
    if (common.draw === undefined) return nothing(size);
    throw new Error(`library: ${key}: its drawing ${common.draw} is not in the TypeScript app yet`);
  };
  const holes = (): readonly Hole[] => shape().holes;
  return Object.freeze({
    key,
    name: common.name,
    ...(common.code === undefined ? {} : { code: common.code }),
    ...(common.decor === undefined ? {} : { decor: common.decor }),
    ...(common.unit === undefined ? {} : { unit: common.unit }),
    ...(price === undefined ? {} : { price }),
    links: common.links ?? [],
    ...(look === undefined ? {} : { look }),
    shape,
    holes,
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
  const product = (key: string, chosen?: Readonly<Record<string, string>>): Product => {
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
