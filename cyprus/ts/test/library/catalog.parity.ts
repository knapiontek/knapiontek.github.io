// ts/test/library/catalog.parity.ts: the rules of library/catalog against the prototype's, on
// every product of the library: what the catalog gives, what the prototype's library/shapes.js
// gives for the same product, each pair in a line. The prototype is only read: its products
// (cyprus/library/products) and its rules (cyprus/library/shapes.js).
// A product with options is made with the first value of each, in both.
// Run: npx tsx ts/test/library/catalog.parity.ts > ts/test/library/catalog.parity.out

/// <reference types="node" />
import { readdir, readFile } from 'node:fs/promises';
import type { Product } from '../../api/library/catalog';
import { catalogs } from '../../src/library/catalog';
import { show, story } from '../../show';

/** a product as the prototype has it: its file's entry, its group added */
type PrototypeProduct = Readonly<Record<string, unknown>>;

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
}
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

const PROTOTYPE = new URL('../../../library/', import.meta.url);
const LIBRARY = new URL('../../data/library/', import.meta.url);
const SHAPES_URL = new URL('shapes.js', PROTOTYPE).href;
const shapes: PrototypeShapes = await import(SHAPES_URL);

/* ================= THE PROTOTYPE'S VALUES, AS PLAIN DATA ================= */

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function recordOf(value: unknown, where: string): Readonly<Record<string, unknown>> {
  if (!isRecord(value)) throw new Error(`${where}: not an object`);
  return value;
}

/** a value as plain data: what is not given is left out; the prototype's null is not given */
function plain(value: unknown): unknown {
  const text = JSON.stringify(value);
  if (text === undefined) return undefined;
  const parsed: unknown = JSON.parse(text, (_key, field: unknown) => field ?? undefined);
  return parsed;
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
function firstChosen(product: PrototypeProduct, key: string): Record<string, string> {
  if (product.options === undefined) return {};
  const options = recordOf(product.options, `${key}.options`);
  const chosen = Object.entries(options).map(([field, values]) => {
    const first = Object.keys(recordOf(values, `${key}.options.${field}`))[0] ?? '';
    const pair: [string, string] = [field, first];
    return pair;
  });
  return Object.fromEntries(chosen);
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
const PURPOSES: readonly ('tap' | 'drain')[] = ['tap', 'drain'];

function compareHinge(key: string, ours: Product, theirs: PrototypeProduct): void {
  const hinge = ours.kind('hinge');
  for (const [low, high] of DOORS) {
    for (const shelves of SHELVES) {
      for (const pins of PINS) {
        const holes = pins.map(pin => ({ fromFront: pin.x, height: pin.y, diameter: pin.d }));
        const given = plain(shapes.hingeHeights(theirs, low, high, shelves, 18, pins)) ?? [];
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
  const heights = ours.kind('appliance').heights({ feet: 30 });
  const [bodyH0, bodyH1] = heights.body;
  const fascia = heights.fascia === undefined ? {}
    : { fasciaH0: heights.fascia[0], fasciaH1: heights.fascia[1] };
  const door = heights.door === undefined ? {}
    : { doorH0: heights.door[0], doorH1: heights.door[1] };
  const feet = heights.feet === undefined ? {} : { feet: heights.feet };
  const ourFit = { ...feet, bodyH0, bodyH1, ...fascia, ...door };
  show(`${key} heights`, plain(ourFit), plain(shapes.fitOf(theirs, { feet: 30 })));
}

function compare(key: string, product: PrototypeProduct): void {
  const theirs = firstOptionOver(product, key);
  const ours = catalog.product(key, firstChosen(product, key));
  const { group, draw } = theirs;
  if (group === 'boards') {
    const board = ours.kind('board');
    const { thickness, depth, frameWidth } = board;
    const ourBoard = { thickness, depth, frameWidth };
    show(`${key} board`, plain(ourBoard), plain(shapes.boardOf(theirs)));
  }
  if (group === 'boards' || group === 'tiles') {
    show(`${key} look`, plain(ours.look), plain(shapes.lookOf(theirs)));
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
story('Every product, each rule: the catalog, then the prototype', () => {
  for (const [key, product] of products) compare(key, product);
});
