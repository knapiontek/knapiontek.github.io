// ts/src/library/catalog.ts: library/catalog, implemented. Its contract: ts/api/library/catalog.ts.
//
// The library's files, read once when the catalog opens: the groups, the shops, the materials,
// a file of products for each group. A product is read when asked, with what was chosen of it:
// each option's fields over the product's own (one level, as given). Its kind is read with it,
// so a fault in its data shows where it is. The files' shapes are this module's own.

import type { Box, Range, Vec2, Vec3 } from '../../api/core/geometry';
import type { Json } from '../../api/core/json';
import type {
  Appliance, ApplianceHeights, Basin, BasinHole, Board, BoardCore, Catalog, Catalogs, Cutout,
  DrawerBox, DrawerSystem, Hinge, Link, Look, Material, Price, Product, ProductKinds,
  Runners, Shop, ShelfPinHole, Sink, Speckle, Texture, Tile, TileModule, Trap, TrapLayout
} from '../../api/library/catalog';
import type { Hole, Shape, ShapeOptions, Size } from '../../api/library/shapes';
import { json } from '../core/json';

const CATALOG_VERSION = 1;
const SHOPS_VERSION = 1;
const MATERIALS_VERSION = 2;
const PRODUCTS_VERSION = 3;
const TEXTURE_VERSION = 1;

/* ================= READING ================= */

const numbers = (value: Json): readonly number[] => value.array().map(item => item.number());
const strings = (value: Json): readonly string[] => value.array().map(item => item.string());

/** an object of these keys only: a key not known is a fault in the file, said where it is */
function known(value: Json, keys: readonly string[]): Json {
  const others = value.entries().map(([key]) => key).filter(key => !keys.includes(key));
  return others.length ? value.fail(`${others.join(', ')}: not known`) : value;
}

/** two numbers */
function pair(value: Json): readonly [number, number] {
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

/** a body: its width, depth and height */
function sizeOf(value: Json): Size {
  const body = known(value, ['width', 'depth', 'height']);
  return {
    width: body.required('width').number(),
    depth: body.required('depth').number(),
    height: body.required('height').number()
  };
}

/** a page: its name, its address if it has one */
function linkOf(value: Json): Link {
  const link = known(value, ['name', 'url']);
  const name = link.required('name').string();
  const url = link.optional('url')?.string();
  return url === undefined ? { name } : { name, url };
}
const linksOf = (value: Json): readonly Link[] =>
  value.optional('links')?.array().map(linkOf) ?? [];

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
 * a product's data with what was chosen of it: each option's value as its field, and its fields,
 * over the product's own, one level deep (an option's field replaces the product's whole)
 */
function chosenOver(base: Json, options: readonly Chosen[]): Json {
  const own = (key: string): Json | undefined => {
    for (const chosen of [...options].reverse()) {
      if (key === chosen.field) return valueOf(chosen);
      const value = chosen.data.optional(key);
      if (value !== undefined) return value;
    }
    return undefined;
  };
  const entries = (): readonly (readonly [string, Json])[] => {
    const fields = new Map(base.entries());
    for (const chosen of options) {
      fields.set(chosen.field, valueOf(chosen));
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

/* ================= LOOKS ================= */

/** a board's bare edge: its core's colour, fibre unless its maker says chipboard */
function coreOf(data: Json): BoardCore | undefined {
  const color = data.optional('core')?.string();
  if (color === undefined) return undefined;
  const surface = data.optional('coreSurface')?.oneOf(['chipboard', 'fibre']) ?? 'fibre';
  return { color, surface };
}

/** how a board or a tile looks; none: it is drawn in its materials */
function lookOf(group: string, data: Json): Look | undefined {
  if (group === 'tiles') return { finish: 'tile', texture: data.required('texture').string() };
  if (group !== 'boards') return undefined;
  const core = coreOf(data);
  const withCore = core === undefined ? {} : { core };
  const texture = data.optional('texture')?.string();
  if (texture !== undefined) return { finish: 'decor', texture, ...withCore };
  const lacquered = data.optional('lacquered')?.boolean() ?? false;
  const color = data.required('color').string();
  return { finish: lacquered ? 'lacquer' : 'matt', color, ...withCore };
}

/* ================= KINDS ================= */

function boardOf(data: Json): Board {
  const depth = data.optional('depth')?.number();
  return {
    thickness: data.required('thickness').number(),
    ...(depth === undefined ? {} : { depth }),
    frameWidth: data.optional('frameWidth')?.number() ?? 0,
    lacquered: data.optional('lacquered')?.boolean() ?? false,
    factoryEdges: data.optional('factoryEdges') ? strings(data.required('factoryEdges')) : []
  };
}

/** the sizes a tile is made in, the same either way round */
const sameFormat = (first: Vec2, second: Vec2): boolean =>
  Math.min(...first) === Math.min(...second) && Math.max(...first) === Math.max(...second);

function tileOf(key: string, data: Json): Tile {
  const length = data.required('length').number();
  const width = data.required('width').number();
  const joint = data.required('joint').number();
  const formats: readonly Vec2[] = data.optional('formats')?.array().map(pair) ?? [[length, width]];
  const module = (size?: Vec2): TileModule => {
    if (size === undefined) return { length, width, joint };
    if (!formats.some(format => sameFormat(format, size))) {
      throw new Error(`library: ${key}: not made ${size[0]} × ${size[1]}`);
    }
    return { length: Math.max(...size), width: Math.min(...size), joint };
  };
  return { formats, joint, module };
}

/** a hinge's rows: up to a door's height (none: any), so many hinges */
interface HingeRow {
  readonly maxHeight?: number;
  readonly count: number;
}

function hingeOf(data: Json): Hinge {
  const rows = data.required('perDoor').array().map((given): HingeRow => {
    const row = known(given, ['maxHeight', 'count']);
    const maxHeight = row.optional('maxHeight')?.number();
    const count = row.required('count').number();
    return maxHeight === undefined ? { count } : { maxHeight, count };
  });
  const fromEnd = data.required('fromEnd').number();
  const aboveShelf = data.required('aboveShelf').number();
  const plate = known(data.required('plate'), ['holes']);
  const plateHoles = known(plate.required('holes'), ['spacing', 'fromFront', 'diameter']);
  const spacing = plateHoles.required('spacing').number();
  const holesFromFront = plateHoles.required('fromFront').number();
  const holeDiameter = plateHoles.required('diameter').number();
  /**
   * its heights on a door: its row's count spread between fromEnd from each end; one on a shelf
   * moved over it (half its board and aboveShelf over its middle), then up a unit at a time till
   * its plate's holes miss the pins' holes (1 between their edges) and it is clear of every shelf
   */
  const heights = (door: Range, shelves: readonly number[], thickness: number,
    pins: readonly ShelfPinHole[]): readonly number[] => {
    const [bottom, top] = door;
    const height = top - bottom;
    const row = rows.find(each => each.maxHeight === undefined || height <= each.maxHeight);
    if (row === undefined) return [];
    const reach = thickness / 2 + aboveShelf;
    const near = shelves.filter(shelf => shelf > bottom && shelf < top);
    const missesPins = (at: number): boolean =>
      [at - spacing / 2, at + spacing / 2].every(holeAt => pins.every(pin =>
        Math.hypot(pin.fromFront - holesFromFront, pin.height - holeAt)
          >= (holeDiameter + pin.diameter) / 2 + 1));
    const clear = (at: number): boolean =>
      near.every(shelf => Math.abs(at - shelf) >= reach) && missesPins(at);
    const spread = (_: unknown, i: number): number =>
      Math.round(bottom + fromEnd + ((height - 2 * fromEnd) * i) / (row.count - 1));
    return Array.from({ length: row.count }, spread).map(at => {
      const hit = near.find(shelf => Math.abs(at - shelf) < reach);
      if (hit === undefined) return at;
      let up = Math.ceil(hit + reach);
      while (!clear(up) && up < top) up++;
      return up;
    });
  };
  return {
    post: data.required('post').number(),
    travel: data.required('angle').number(),
    heights
  };
}

/** an inner drawer's gap over the drawer under it, kept for innerLift */
const INNER_GAP = new WeakMap<DrawerSystem, number>();

function drawerSystemOf(key: string, data: Json): DrawerSystem {
  const box = known(data.required('box'), ['sideHeight', 'backHeight', 'bottom', 'back', 'lift']);
  const sideHeight = box.required('sideHeight').number();
  const backHeight = box.required('backHeight').number();
  const bottom = known(box.required('bottom'), ['inset', 'depth', 'fromBack']);
  const bottomInset = bottom.required('inset').number();
  const bottomDepth = bottom.required('depth').number();
  const fromBack = bottom.required('fromBack').number();
  const backInset = known(box.required('back'), ['inset']).required('inset').number();
  const lift = known(box.required('lift'), ['bottom', 'above']);
  const liftOnBottom = lift.required('bottom').number();
  const liftAbove = lift.required('above').number();
  const drawerBox = (onBottom: boolean, width: number, thickness: number): DrawerBox => {
    const bottomBoard: Box = {
      x: [bottomInset / 2, width - bottomInset / 2],
      y: [fromBack, fromBack + bottomDepth],
      h: [0, thickness]
    };
    const backBoard: Box = {
      x: [backInset / 2, width - backInset / 2],
      y: [fromBack, fromBack + thickness],
      h: [thickness, thickness + backHeight]
    };
    return { lift: onBottom ? liftOnBottom : liftAbove, boards: [bottomBoard, backBoard] };
  };
  const innerLift = (inner: DrawerSystem): number => {
    const gap = INNER_GAP.get(inner);
    if (gap === undefined) throw new Error(`library: ${key}: over it, a drawer not an inner one`);
    return sideHeight + gap;
  };
  const system: DrawerSystem = { travel: data.required('length').number(), drawerBox, innerLift };
  const inner = data.optional('inner');
  const gap = inner && known(inner, ['gap']).required('gap').number();
  if (gap !== undefined) INNER_GAP.set(system, gap);
  return system;
}

function runnersOf(data: Json): Runners {
  const length = data.required('length').number();
  return { length, gap: data.required('clearance').number(), travel: length };
}

function trapOf(data: Json): Trap {
  const [shortest] = range(data.required('drop'));
  const [reachLow, reachHigh] = range(data.required('reach'));
  const outlet = known(data.required('outlet'), ['length']).required('length').number();
  /** as short as its maker allows; its outlet at the wall, a pipe to it beyond its reach */
  const layout = (fromWall: number): TrapLayout | undefined => {
    const reach = Math.min(fromWall - outlet, reachHigh);
    if (reach < reachLow) return undefined;
    return { drop: shortest, reach, toWall: fromWall - reach - outlet };
  };
  return { layout };
}

const cutoutOf = (data: Json): Cutout => {
  const cutout = known(data.required('cutout'), ['width', 'depth']);
  return { width: cutout.required('width').number(), depth: cutout.required('depth').number() };
};

const sinkOf = (data: Json): Sink => ({
  cutout: cutoutOf(data),
  drain: [0, 0, -known(data.required('bowl'), ['height']).required('height').number()]
});

function basinOf(data: Json): Basin {
  const height = sizeOf(data.required('body')).height;
  const holes = data.required('holes').array().map((given): BasinHole => {
    const hole = known(given, ['for', 'diameter', 'along', 'fromBack']);
    return {
      purpose: hole.required('for').oneOf(['tap', 'drain']),
      diameter: hole.required('diameter').number(),
      along: hole.required('along').number(),
      fromBack: hole.required('fromBack').number()
    };
  });
  const hole = (purpose: 'tap' | 'drain'): Vec3 | undefined => {
    const found = holes.find(each => each.purpose === purpose);
    return found === undefined ? undefined : [found.along, -found.fromBack, height];
  };
  return { holes, hole };
}

function applianceOf(draw: 'oven' | 'microwave' | 'dishwasher' | 'fridgeFreezer',
  data: Json): Appliance {
  const body = sizeOf(data.required('body'));
  const heights = (options?: ShapeOptions): ApplianceHeights => {
    const feet = options?.feet ?? 0;
    if (draw === 'fridgeFreezer') return { body: [0, body.height] };
    if (draw === 'dishwasher') {
      const door = known(data.required('door'), ['height']).required('height').number();
      return { feet, body: [0, body.height], door: [body.height - door, body.height] };
    }
    const fascia = known(data.required('fascia'), ['bottom', 'height']);
    const fasciaBottom = feet + fascia.required('bottom').number();
    const fasciaTop = fasciaBottom + fascia.required('height').number();
    return { feet, body: [feet, feet + body.height], fascia: [fasciaBottom, fasciaTop] };
  };
  return { body, heights };
}

/** what every product may have: its name, a board's code and decor, how it is sold and its
    price as checked, its pages, its drawing, its options */
const COMMON = ['name', 'code', 'decor', 'unit', 'price', 'links', 'draw', 'options'];

/** the fields of a product of a kind, by its group or its drawing */
function kindKeys(group: string, draw: string | undefined): readonly string[] {
  if (group === 'boards') {
    return ['thickness', 'depth', 'frameWidth', 'lacquered', 'factoryEdges', 'texture', 'color',
      'core', 'coreSurface'];
  }
  if (group === 'tiles') return ['length', 'width', 'joint', 'formats', 'texture'];
  if (draw === 'hinge') return ['post', 'angle', 'perDoor', 'fromEnd', 'aboveShelf', 'plate'];
  if (draw === 'drawerSystem') return ['length', 'box', 'inner'];
  if (draw === 'ballRunners' || draw === 'pullOutRunners') return ['length', 'clearance'];
  if (draw === 'trap') return ['drop', 'reach', 'outlet'];
  if (draw === 'sink') return ['cutout', 'bowl'];
  if (draw === 'hob') return ['cutout'];
  if (draw === 'basin') return ['body', 'holes'];
  if (draw === 'oven' || draw === 'microwave') return ['body', 'fascia'];
  if (draw === 'dishwasher') return ['body', 'door'];
  if (draw === 'fridgeFreezer') return ['body'];
  return [];
}

/** the kind a product is, by its group or its drawing; none: a room asks it nothing */
function kindsOf(key: string, group: string, draw: string | undefined,
  data: Json): Partial<ProductKinds> {
  if (group === 'boards') return { board: boardOf(data) };
  if (group === 'tiles') return { tile: tileOf(key, data) };
  if (draw === 'hinge') return { hinge: hingeOf(data) };
  if (draw === 'drawerSystem') return { drawerSystem: drawerSystemOf(key, data) };
  if (draw === 'ballRunners' || draw === 'pullOutRunners') return { runners: runnersOf(data) };
  if (draw === 'trap') return { trap: trapOf(data) };
  if (draw === 'sink') return { sink: sinkOf(data) };
  if (draw === 'hob') return { hob: { cutout: cutoutOf(data) } };
  if (draw === 'basin') return { basin: basinOf(data) };
  if (draw === 'oven' || draw === 'microwave' || draw === 'dishwasher'
    || draw === 'fridgeFreezer') {
    return { appliance: applianceOf(draw, data) };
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

function priceOf(data: Json, shops: ReadonlyMap<string, Shop>): Price | undefined {
  const given = data.optional('price');
  if (given === undefined) return undefined;
  const price = known(given, ['amount', 'shop', 'checked']);
  const shopKey = price.optional('shop');
  const shop = shopKey && found(shops.get(shopKey.string()), `shop ${shopKey.string()}`);
  const checked = price.optional('checked')?.string();
  return {
    amount: price.required('amount').number(),
    ...(shop === undefined ? {} : { shop }),
    ...(checked === undefined ? {} : { checked })
  };
}

function productOf(key: string, group: string, data: Json,
  shops: ReadonlyMap<string, Shop>): Product {
  const draw = data.optional('draw')?.string();
  const optionFields = data.optional('options')?.entries().map(([field]) => field) ?? [];
  known(data, [...COMMON, ...kindKeys(group, draw), ...optionFields]);
  const kinds = kindsOf(key, group, draw, data);
  const look = lookOf(group, data);
  const code = data.optional('code')?.string();
  const decor = data.optional('decor')?.string();
  const unit = data.optional('unit')?.string();
  const price = priceOf(data, shops);
  const shape = (size?: Partial<Size>): Shape => {
    if (draw === undefined) return nothing(size);
    throw new Error(`library: ${key}: its drawing ${draw} is not in the TypeScript app yet`);
  };
  const holes = (): readonly Hole[] => shape().holes;
  return Object.freeze({
    key,
    name: data.required('name').string(),
    ...(code === undefined ? {} : { code }),
    ...(decor === undefined ? {} : { decor }),
    ...(unit === undefined ? {} : { unit }),
    ...(price === undefined ? {} : { price }),
    links: linksOf(data),
    ...(look === undefined ? {} : { look }),
    shape,
    holes,
    kind<Name extends keyof ProductKinds>(name: Name): ProductKinds[Name] {
      const found = kinds[name];
      if (found === undefined) throw new Error(`library: ${key}: not a ${name}`);
      return found;
    }
  });
}

/* ================= MATERIALS, IMAGES ================= */

function speckleOf(given: Json): Speckle {
  const value = known(given, ['size', 'background', 'count', 'dot', 'tile', 'dots']);
  const dots = value.required('dots').array().map(each => {
    const dot = known(each, ['above', 'color', 'alpha']);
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

function hatchOf(value: Json): readonly [string, string] {
  const colors = strings(value);
  const [ground, lines] = colors;
  if (colors.length !== 2 || ground === undefined || lines === undefined) {
    return value.fail('two colours');
  }
  return [ground, lines];
}

const MATERIAL_KEYS = ['name', 'finish', 'color', 'roughness', 'metalness', 'clearcoat',
  'clearcoatRoughness', 'opacity', 'reflect', 'emissive', 'glow', 'plan', 'hatch', 'noise', 'grass',
  'slabs', 'wood', 'image', 'speckle'];

function materialOf(given: Json): Material {
  const value = known(given, MATERIAL_KEYS);
  const text = (key: string): string | undefined => value.optional(key)?.string();
  const amount = (key: string): number | undefined => value.optional(key)?.number();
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
  const hatch = hatchValue && hatchOf(hatchValue);
  const noiseGiven = value.optional('noise');
  const noiseValue = noiseGiven && known(noiseGiven, ['strength', 'grain', 'tile']);
  const noise = noiseValue && {
    strength: noiseValue.required('strength').number(),
    grain: noiseValue.required('grain').number(),
    tile: noiseValue.required('tile').number()
  };
  const grassGiven = value.optional('grass');
  const grassValue = grassGiven && known(grassGiven, ['tile']);
  const grass = grassValue && { tile: grassValue.required('tile').number() };
  const slabsGiven = value.optional('slabs');
  const slabsValue = slabsGiven && known(slabsGiven, ['size', 'jointColor']);
  const slabs = slabsValue && {
    size: slabsValue.required('size').number(),
    jointColor: slabsValue.required('jointColor').string()
  };
  const woodGiven = value.optional('wood');
  const woodValue = woodGiven && known(woodGiven, ['decor', 'board', 'vertical']);
  const wood = woodValue && {
    decor: woodValue.required('decor').string(),
    board: woodValue.required('board').number(),
    vertical: woodValue.required('vertical').boolean()
  };
  const imageGiven = value.optional('image');
  const imageValue = imageGiven && known(imageGiven, ['key', 'turn']);
  const image = imageValue && {
    key: imageValue.required('key').string(),
    turn: imageValue.required('turn').boolean()
  };
  const speckleValue = value.optional('speckle');
  const speckle = speckleValue && speckleOf(speckleValue);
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

function textureOf(given: Json): Texture {
  const value = known(given, ['kind', 'size', 'faces']);
  return {
    kind: value.required('kind').oneOf(['wood', 'stone']),
    size: pair(value.required('size')),
    faces: strings(value.required('faces'))
  };
}

/* ================= THE CATALOG ================= */

/** a value or, when none, what it says throws */
function found<Value>(value: Value | undefined, what: string): Value {
  if (value === undefined) throw new Error(`library: no ${what}`);
  return value;
}

async function open(folder: URL): Promise<Catalog> {
  const read = (path: string, format: string, version: number): Promise<Json> =>
    json.read(new URL(path, folder), format, version, `library: ${path}`);
  const index = await read('catalog.json', 'catalog', CATALOG_VERSION);
  const groups = strings(known(index, ['groups']).required('groups'));
  const [shopsFile, materialsFile, ...groupFiles] = await Promise.all([
    read('shops.json', 'shops', SHOPS_VERSION),
    read('materials.json', 'materials', MATERIALS_VERSION),
    ...groups.map(group => read(`products/${group}.json`, 'products', PRODUCTS_VERSION))
  ]);
  if (shopsFile === undefined || materialsFile === undefined) throw new Error('library: files');

  const shopOf = (value: Json): Shop =>
    ({ name: known(value, ['name', 'links']).required('name').string(), links: linksOf(value) });
  const shopEntries = known(shopsFile, ['shops']).required('shops').entries();
  const shops = new Map(shopEntries.map(([key, value]) => [key, shopOf(value)]));
  const materialEntries = known(materialsFile, ['materials']).required('materials').entries();
  const materials = new Map(materialEntries.map(([key, value]) => [key, materialOf(value)]));

  /* every product by key, with its group; a key in two groups is a fault */
  const entries = new Map<string, { readonly group: string; readonly data: Json }>();
  const keysOf = new Map<string, readonly string[]>();
  groups.forEach((group, i) => {
    const file = groupFiles[i];
    if (file === undefined) throw new Error(`library: products/${group}.json`);
    const products = known(file, ['products']).required('products').entries();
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
    const options = pairs.map(([field, value]): Chosen => {
      const option = entry.data.optional('options')?.optional(field)?.optional(value);
      const data = found(option, `option ${field} ${value} of ${key}`);
      if (data.optional(field) !== undefined) data.fail(`${field}: given by its key, once`);
      return { field, value, data };
    });
    const data = options.length ? chosenOver(entry.data, options) : entry.data;
    const result = productOf(key, entry.group, data, shops);
    made.set(id, result);
    return result;
  };

  /* every product read once now, each option chosen in turn (a product sold in lengths has its
     length in its options), so a fault in the data shows when the catalog opens */
  for (const [key, entry] of entries) {
    const options = entry.data.optional('options')?.entries() ?? [];
    if (options.length === 0) product(key);
    for (const [field, values] of options) {
      for (const [value] of values.entries()) product(key, { [field]: value });
    }
  }

  const textures = new Map<string, Promise<Texture>>();
  const texture = (key: string): Promise<Texture> => {
    const known = textures.get(key);
    if (known !== undefined) return known;
    const reading = read(`textures/${key}.json`, 'texture', TEXTURE_VERSION).then(textureOf);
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
