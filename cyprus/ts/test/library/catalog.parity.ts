// ts/test/library/catalog.parity.ts: library/catalog against the prototype, on every product of
// the library: its rules, its shape and its holes as the catalog gives them, then as the
// prototype's library/shapes.js gives them for the same product, each pair in a line. The
// prototype is only read: its products (cyprus/library/products) and its library/shapes.js.
// A product with options is made with the first value of each, in both. Each shape is drawn in
// three places: what the prototype gives by default, then a room on each hand. Apart by design:
// a hood stands on its zero (the prototype's 2 mm over it): its size and lights compared; a
// decor's look carries its colour (the prototype's page reads it off the product).
// Run: npx tsx ts/test/library/catalog.parity.ts > ts/test/library/catalog.parity.out

/// <reference types="node" />
import { readdir, readFile } from 'node:fs/promises';
import type { Catalogs, Product } from '../../api/library/catalog';
import type { Hand, Part, Shape, Size } from '../../api/library/shapes';
import { show, story } from '../../show';

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };

/** the module as the browser runs it: js/, compiled from src/; JavaScript has no types, so it
 *  is seen through its contract */
const COMPILED = new URL('../../../js/library/catalog.js', import.meta.url).href;
const { catalogs }: { readonly catalogs: Catalogs } = await import(COMPILED);

/** a product as the prototype has it: its file's entry, its group added */
type PrototypeProduct = PrototypeRecord;

/** the rules of the prototype compared here; what they give, as they give it */
interface PrototypeShapes {
  boardOf(product: PrototypeProduct): unknown;
  lookOf(product: PrototypeProduct): unknown;
  formatsOf(product: PrototypeProduct): readonly (readonly [number, number])[];
  tileOf(product: PrototypeProduct, size: readonly number[]): unknown;
  hingeHeights(product: PrototypeProduct, low: number, high: number,
    shelves: readonly number[], thickness: number, pins: readonly PrototypePin[]): unknown;
  systemDrawer(product: PrototypeProduct, onBottom: boolean, width: number,
    thickness: number): unknown;
  trapFit(product: PrototypeProduct, fromWall: number): unknown;
  fitOf(product: PrototypeProduct, options: { readonly feet: number }): unknown;
  holeOf(product: PrototypeProduct, purpose: string): unknown;
  cutoutOf(product: PrototypeProduct): unknown;
  drainOf(product: PrototypeProduct): unknown;
  shapeOf(product: PrototypeProduct, size: readonly number[] | undefined,
    options: PrototypeOptions): unknown;
  holesOf(product: PrototypeProduct, options: PrototypeOptions): unknown;
}
/** what the prototype's room gives a shape */
type PrototypeOptions = { readonly [option: string]: string | number };
/** a shelf pin's hole as the prototype gives it to hingeHeights */
interface PrototypePin {
  readonly x: number;
  readonly y: number;
  readonly d: number;
}

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const PROTOTYPE = new URL('../../../proto/library/', import.meta.url);
const LIBRARY = new URL('../../../data/library/', import.meta.url);
const SHAPES_URL = new URL('shapes.js', PROTOTYPE).href;
const shapes: PrototypeShapes = await import(SHAPES_URL);

/* ================= THE PROTOTYPE'S VALUES, AS PLAIN DATA ================= */

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function recordOf(value: unknown, where: string): PrototypeRecord {
  if (!isRecord(value)) throw new Error(`${where}: not an object`);
  return value;
}

/** an object's fields in the order of their keys */
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (!isRecord(value)) return value;
  const keys = Object.keys(value).sort();
  return Object.fromEntries(keys.map(key => [key, sorted(value[key])]));
}

/** a value as plain data: what is not given is left out; the prototype's null is not given; an
    object's fields in the order of their keys */
function plain(value: unknown): unknown {
  const text = JSON.stringify(value);
  if (text === undefined) return undefined;
  const parsed: unknown = JSON.parse(text, (_key, field: unknown) => field ?? undefined);
  return sorted(parsed);
}

/** a part as the prototype writes it: a box as six numbers, a rectangle a plane */
function prototypePart(part: Part): unknown {
  if (part.form === 'box') {
    const { x, y, h } = part.box;
    return { ...part, box: [...x, ...y, ...h] };
  }
  if (part.form === 'rectangle') return { ...part, form: 'plane' };
  if (part.form === 'tube') return { ...part, radius: [part.radius] };
  return part;
}

/** a shape as the prototype writes it: its size as three numbers, a hole's purpose its kind, a
    light casting no shadow (the prototype's shape with no anchor: its zero; with no
    holes: none) */
function prototypeShape(shape: Shape): unknown {
  const { width, depth, height } = shape.size;
  return {
    size: [width, depth, height],
    parts: shape.parts.map(prototypePart),
    movers: shape.movers,
    lights: shape.lights.map(light => ({ ...light, shadow: false })),
    holes: shape.holes.map(({ purpose, ...hole }) => ({ kind: purpose, ...hole })),
    anchor: shape.anchor
  };
}

/** a product of the prototype with the first value of each of its options over it */
function firstOptionOver(product: PrototypeProduct, key: string): PrototypeProduct {
  if (product.options === undefined) return product;
  const options = recordOf(product.options, `${key}.options`);
  const overrides = Object.entries(options).map(([field, values]) => {
    const first = Object.values(recordOf(values, `${key}.options.${field}`))[0];
    return recordOf(first, `${key}.options.${field}`);
  });
  return Object.assign({}, product, ...overrides);
}

/** the first value of each option, as the catalog is asked for it */
function firstChosen(product: PrototypeProduct, key: string): { [key: string]: string } {
  if (product.options === undefined) return {};
  const options = recordOf(product.options, `${key}.options`);
  const selected = Object.entries(options).map(([field, values]) => {
    const first = Object.keys(recordOf(values, `${key}.options.${field}`))[0] ?? '';
    const pair: [string, string] = [field, first];
    return pair;
  });
  return Object.fromEntries(selected);
}

/* ================= EVERY PRODUCT OF THE PROTOTYPE ================= */

const allFiles = await readdir(new URL('products/', PROTOTYPE));
const groupFiles = allFiles.filter(file => file.endsWith('.json')).sort();
const products: [string, PrototypeProduct][] = [];
for (const file of groupFiles) {
  const group = file.replace(/\.json$/, '');
  const text = await readFile(new URL(`products/${file}`, PROTOTYPE), 'utf8');
  const parsed: unknown = JSON.parse(text);
  const entries = recordOf(recordOf(parsed, file).products, `${file}.products`);
  for (const [key, entry] of Object.entries(entries)) {
    products.push([key, { ...recordOf(entry, key), group }]);
  }
}

const catalog = await catalogs.open(LIBRARY);

/* ================= EACH RULE, THE CATALOG AGAINST THE PROTOTYPE ================= */

const DOORS: readonly (readonly [number, number])[] = [
  [100, 820], [0, 1500], [50, 2300], [0, 2600]
];
const SHELVES: readonly (readonly number[])[] = [[], [400], [300, 700], [520]];
const PINS: readonly (readonly PrototypePin[])[] = [
  [], [{ x: 37, y: 350, d: 5 }, { x: 37, y: 382, d: 5 }]
];
const APPLIANCES = ['oven', 'microwave', 'dishwasher', 'fridgeFreezer'];
/** where the room places a product, as the shapes are compared: what the prototype gives by
    default, then a room on each hand */
interface Place {
  readonly hand: Hand;
  readonly doorGap: number;
  readonly edgeOffset: number;
  /** a carcass's inside */
  readonly insideWidth: number;
  readonly insideDepth: number;
  /** a drawer's box, a pull-out shelf: so wide; so far from the side on each hand */
  readonly boxWidth: number;
  readonly shelfWidth: number;
  readonly leftGap: number;
  readonly rightGap: number;
  readonly handle: Hand | 'lying';
  readonly frontThickness: number;
  readonly legHeight: number;
  readonly maxGrilleWidth: number;
  readonly feetHeight: number;
  readonly worktopBelow: number;
  readonly toCeiling: number;
  readonly fridgeHand: Hand;
  readonly trap?: { readonly drop: number; readonly reach: number; readonly toWall: number };
  readonly size?: Partial<Size>;
}
const PLACES: readonly Place[] = [
  { hand: 'left', doorGap: 2, edgeOffset: 0, insideWidth: 564, insideDepth: 550, boxWidth: 500,
    shelfWidth: 500, leftGap: 5, rightGap: 5, handle: 'lying', frontThickness: 19, legHeight: 150,
    maxGrilleWidth: 5000, feetHeight: 0, worktopBelow: 650, toCeiling: 0, fridgeHand: 'right' },
  { hand: 'right', doorGap: 3, edgeOffset: 1.5, insideWidth: 400, insideDepth: 470, boxWidth: 470,
    shelfWidth: 520, leftGap: 7, rightGap: 4, handle: 'right', frontThickness: 18, legHeight: 120,
    maxGrilleWidth: 400, feetHeight: 30, worktopBelow: 600, toCeiling: 1100, fridgeHand: 'left',
    trap: { drop: 280, reach: 250, toWall: 40 }, size: { width: 900, height: 1800 } },
  { hand: 'left', doorGap: 2, edgeOffset: 0, insideWidth: 464, insideDepth: 500, boxWidth: 420,
    shelfWidth: 440, leftGap: 6, rightGap: 6, handle: 'left', frontThickness: 22, legHeight: 100,
    maxGrilleWidth: 300, feetHeight: 10, worktopBelow: 700, toCeiling: 900, fridgeHand: 'right',
    size: { depth: 300 } }
];

/** a product's body as its file has it (the prototype's), with the place's size over it */
function sizeIn(theirs: PrototypeProduct, place: Place, key: string): readonly number[] {
  const body = recordOf(theirs.body, `${key}.body`);
  const own = (field: keyof Size): number => {
    const given = place.size?.[field];
    const maker = body[field];
    if (given !== undefined) return given;
    if (typeof maker !== 'number') throw new Error(`${key}: no body ${field}`);
    return maker;
  };
  return [own('width'), own('depth'), own('height')];
}

/** a shape drawn as the catalog draws it and as the prototype does, in a place: the room's
    call of the product's kind, the prototype's options and size; undefined: not drawn here */
function drawnIn(ours: Product, theirs: PrototypeProduct, place: Place, key: string):
  { readonly ours: Shape; readonly options: PrototypeOptions;
    readonly size?: readonly number[] } | undefined {
  const draw = theirs.draw;
  const trapAt = (trap: PrototypeProduct): { drop: number; reach: number; toWall: number } => {
    if (place.trap !== undefined) return place.trap;
    const [drop] = numbersOf(trap.drop);
    const [reach] = numbersOf(trap.reach);
    return { drop: drop ?? 0, reach: reach ?? 0, toWall: 0 };
  };
  switch (draw) {
    case 'hinge': return {
      ours: ours.kind('hinge').shape(place.hand, place.doorGap, place.edgeOffset),
      options: { hand: place.hand, gap: place.doorGap, edge: place.edgeOffset } };
    case 'bumper': return { ours: ours.kind('bumper').shape(place.doorGap),
      options: { gap: place.doorGap } };
    case 'drawerSystem': return {
      ours: ours.kind('drawerSystem').shape(place.insideWidth, place.insideDepth),
      options: { width: place.insideWidth, depth: place.insideDepth } };
    case 'bins': return { ours: ours.kind('bins').shape(place.insideWidth, place.insideDepth),
      options: { width: place.insideWidth, depth: place.insideDepth } };
    case 'ballRunners': return { ours: ours.kind('ballRunners').shape(place.boxWidth),
      options: { width: place.boxWidth } };
    case 'pullOutRunners': return {
      ours: ours.kind('pullOutRunners').shape(place.shelfWidth, place.leftGap, place.rightGap),
      options: { width: place.shelfWidth, left: place.leftGap, right: place.rightGap } };
    case 'shelfPin': return { ours: ours.kind('shelfPin').shape(place.hand),
      options: { hand: place.hand } };
    case 'cupHandle': return {
      ours: ours.kind('cupHandle').shape(place.handle, place.frontThickness),
      options: { hand: place.handle, front: place.frontThickness } };
    case 'leg': return { ours: ours.kind('leg').shape(place.legHeight),
      options: { height: place.legHeight } };
    case 'plinthGrille': return { ours: ours.kind('plinthGrille').shape(place.maxGrilleWidth),
      options: { width: place.maxGrilleWidth } };
    case 'oven': case 'microwave': return { ours: ours.kind('builtIn').shape(place.feetHeight),
      options: { feet: place.feetHeight } };
    case 'sink': return { ours: ours.kind('sink').shape(), options: {} };
    case 'hob': return { ours: ours.kind('hob').shape(), options: {} };
    case 'hood': return { ours: ours.kind('hood').shape(place.worktopBelow, place.toCeiling),
      options: { worktop: place.worktopBelow }, size: [0, 0, place.toCeiling] };
    case 'fridgeFreezer': return { ours: ours.kind('fridgeFreezer').shape(place.fridgeHand),
      options: { hand: place.fridgeHand } };
    case 'dishwasher': case 'coffeeMachine': case 'airFryer': case 'kitchenTap': case 'basinTap':
      return { ours: ours.kind('standing').shape(), options: {} };
    case 'trap': {
      const layout = trapAt(theirs);
      return { ours: ours.kind('trap').shape(layout), options: layout };
    }
    case 'basin': return { ours: ours.kind('basin').shape(), options: {} };
    case 'glassDoor': return { ours: ours.kind('glassDoor').shape(place.hand),
      options: { hand: place.hand } };
    case 'showerScreen': return {
      ours: ours.kind('fixture').shape(place.size),
      options: { opens: 'out', angle: 90 }, size: sizeIn(theirs, place, key) };
    case 'mirror': case 'wallCabinet': case 'linearDrain': case 'towelRail': case 'wcFrame':
    case 'showerCorner': case 'showerSet': case 'floorTap': case 'bath': case 'wcBowl':
    case 'box': case 'pipe': case 'riser':
      return { ours: ours.kind('fixture').shape(place.size), options: {},
        size: sizeIn(theirs, place, key) };
    default: return undefined;
  }
}

/** a list of numbers of the prototype's */
function numbersOf(value: unknown): readonly number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is number => typeof item === 'number');
}

/** the prototype's shape as plain data, its anchor its zero and its holes none where it gives
    neither */
function prototypeDrawn(value: unknown): unknown {
  const drawn = plain(value);
  if (!isRecord(drawn)) return drawn;
  return sorted({ anchor: [0, 0, 0], holes: [], ...drawn });
}

/** a shape's holes from its anchor, as the room drills them */
const fromAnchor = (shape: Shape): unknown => shape.holes.map(({ purpose, ...hole }) => {
  const [x, y, h] = hole.at;
  const [anchorX, anchorY, anchorH] = shape.anchor;
  return { kind: purpose, ...hole, at: [x - anchorX, y - anchorY, h - anchorH] };
});
const notYet: string[] = [];
const PURPOSES: readonly ('tap' | 'drain')[] = ['tap', 'drain'];

function compareHinge(key: string, ours: Product, theirs: PrototypeProduct): void {
  const hinge = ours.kind('hinge');
  for (const [low, high] of DOORS) {
    for (const shelves of SHELVES) {
      for (const pins of PINS) {
        const holes = pins.map(pin => ({ fromFront: pin.x, height: pin.y, diameter: pin.d }));
        const given = plain(shapes.hingeHeights(theirs, low, high, shelves, 18, pins));
        const label = `${key} hinge ${low}-${high} [${shelves.join(' ')}] pins ${pins.length}`;
        show(label, plain(hinge.heights([low, high], shelves, 18, holes)), given);
      }
    }
  }
}

function compareDrawers(key: string, ours: Product, theirs: PrototypeProduct): void {
  const system = ours.kind('drawerSystem');
  for (const onBottom of [true, false]) {
    const box = system.drawerBox(onBottom, 500, 16);
    const boards = box.boards.map(board => [...board.x, ...board.y, ...board.h]);
    const label = `${key} drawer ${onBottom ? 'on the bottom' : 'above'}`;
    const given = plain(shapes.systemDrawer(theirs, onBottom, 500, 16));
    show(label, plain({ lift: box.lift, boards }), given);
  }
}

function compareAppliance(key: string, ours: Product, theirs: PrototypeProduct): void {
  const heights = ours.kind('appliance').heights(30);
  const [bodyH0, bodyH1] = heights.body;
  const fascia = heights.fascia === undefined ? {}
    : { fasciaH0: heights.fascia[0], fasciaH1: heights.fascia[1] };
  const door = heights.door === undefined ? {}
    : { doorH0: heights.door[0], doorH1: heights.door[1] };
  const feet = heights.feetHeight === undefined ? {} : { feet: heights.feetHeight };
  const ourFit = { ...feet, bodyH0, bodyH1, ...fascia, ...door };
  show(`${key} heights`, plain(ourFit), plain(shapes.fitOf(theirs, { feet: 30 })));
}

/** a long value: 'the same' when it is, else both in full */
function showSame(what: string, ours: unknown, theirs: unknown): void {
  const same = JSON.stringify(ours) === JSON.stringify(theirs);
  show(what, same ? 'the same' : ours, same ? 'the same' : theirs);
}

/** a product's shape and holes, in each of the places */
function compareShape(key: string, ours: Product, theirs: PrototypeProduct): void {
  PLACES.forEach((place, i) => {
    const drawn = drawnIn(ours, theirs, place, key);
    if (drawn === undefined) {
      if (i === 0) notYet.push(key);
      return;
    }
    const { options, size } = drawn;
    if (theirs.draw === 'hood') {
      /* the prototype's hood stands 2 mm over its zero, a filter and two strips under its body;
         ours stands on its zero: their sizes, their lights' aim the same */
      const their = plain(shapes.shapeOf(theirs, size, options));
      const lights = isRecord(their) && Array.isArray(their.lights) ? their.lights : [];
      const [width, depth, height] = isRecord(their) ? numbersOf(their.size) : [];
      const { size: ourSize } = drawn.ours;
      show(`${key} size ${i}: theirs less its 2 mm, or to the ceiling`,
        [ourSize.width, ourSize.depth, ourSize.height],
        [width, depth, place.toCeiling || (height ?? 0) - 2]);
      show(`${key} lights ${i}`, plain(drawn.ours.lights.map(light =>
        light.kind === 'spot' ? light.target : undefined)),
        lights.map(light => (isRecord(light) ? light.target : undefined)));
      return;
    }
    showSame(`${key} shape ${i}`, plain(prototypeShape(drawn.ours)),
      prototypeDrawn(shapes.shapeOf(theirs, size, options)));
    showSame(`${key} holes ${i}`, plain(fromAnchor(drawn.ours)),
      plain(shapes.holesOf(theirs, options)));
  });
}

/** the prototype's look of a product, a decor's with its colour: ours carries it (the
    prototype's page reads it off the product) */
function lookWithColour(look: unknown, product: PrototypeRecord): unknown {
  const { color } = product;
  return isRecord(look) && look['finish'] === 'decor' && typeof color === 'string'
    ? { color, ...look } : look;
}

function compare(key: string, product: PrototypeProduct): void {
  const theirs = firstOptionOver(product, key);
  const ours = catalog.product(key, firstChosen(product, key));
  const { group, draw } = theirs;
  if (typeof draw === 'string') compareShape(key, ours, theirs);
  if (group === 'boards') {
    const board = ours.kind('board');
    const { thickness, depth, frameWidth } = board;
    const ourBoard = { thickness, depth, frameWidth };
    show(`${key} board`, plain(ourBoard), plain(shapes.boardOf(theirs)));
  }
  if (group === 'boards' || group === 'tiles') {
    show(`${key} look`, plain(ours.look), plain(lookWithColour(shapes.lookOf(theirs), theirs)));
  }
  if (group === 'tiles') {
    const tile = ours.kind('tile');
    for (const [first, second] of shapes.formatsOf(theirs)) {
      const laid = tile.module([first, second]);
      const ourModule = { len: laid.length, wid: laid.width, joint: laid.joint };
      show(`${key} tile ${first}x${second}`, plain(ourModule),
        plain(shapes.tileOf(theirs, [first, second])));
    }
  }
  if (draw === 'hinge') compareHinge(key, ours, theirs);
  if (draw === 'drawerSystem') compareDrawers(key, ours, theirs);
  if (draw === 'trap') {
    const trap = ours.kind('trap');
    for (const fromWall of [200, 300, 350, 400, 600]) {
      show(`${key} trap ${fromWall}`, plain(trap.layout(fromWall)),
        plain(shapes.trapFit(theirs, fromWall)));
    }
  }
  if (typeof draw === 'string' && APPLIANCES.includes(draw)) compareAppliance(key, ours, theirs);
  if (draw === 'basin') {
    for (const purpose of PURPOSES) {
      show(`${key} ${purpose}`, plain(ours.kind('basin').hole(purpose)),
        plain(shapes.holeOf(theirs, purpose)));
    }
  }
  if (draw === 'sink') {
    const sink = ours.kind('sink');
    show(`${key} sink`, plain([sink.cutout, sink.drain]),
      plain([shapes.cutoutOf(theirs), shapes.drainOf(theirs)]));
  }
}

console.log('library/catalog against the prototype');
story('Every product, each rule, its shape: the catalog, then the prototype', () => {
  for (const [key, product] of products) compare(key, product);
});

story('Every product with a shape, drawn', () => {
  show('products whose shape is not drawn here', notYet, []);
});

story('Every product: what it is (its name, spec, maker, source, note, code, decor, metal, unit),'
  + ' as the prototype\'s (with options: the first of each chosen, in both)', () => {
  const FIELDS: readonly ('name' | 'spec' | 'maker' | 'source' | 'note' | 'code' | 'decor'
    | 'metal' | 'unit')[] = ['name', 'spec', 'maker', 'source', 'note', 'code', 'decor', 'metal',
    'unit'];
  const differ = products.flatMap(([key, product]) => {
    const ours = catalog.product(key, firstChosen(product, key));
    const theirs = firstOptionOver(product, key);
    return FIELDS.filter(field => ours[field] !== theirs[field]).map(field =>
      `${key}.${field}: ${String(ours[field])} vs ${String(theirs[field])}`);
  });
  show('each field as the prototype\'s', differ, []);
});
