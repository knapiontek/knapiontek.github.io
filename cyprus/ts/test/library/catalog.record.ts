// ts/test/library/catalog.record.ts: library/catalog against its record (catalog.record.json,
// made when it agreed with the prototype's proto/library/shapes.js), on every product of the
// library (data/library/products), with the first of each option: its rules, its shape and its
// holes as the catalog gives them, each shape drawn in three places (a room on each hand); what
// it is (its name, spec, maker, source, note, code, decor, metal, unit).
// Run: npx tsx ts/test/library/catalog.record.ts > ts/test/library/catalog.record.out

/// <reference types="node" />
import { readdir, readFile } from 'node:fs/promises';
import type { Catalogs, Product } from '../../api/library/catalog';
import type { Hand, Part, Shape, Size } from '../../api/library/shapes';
import { story } from '../../show';
import { record } from '../record';

/** a value read: its fields */
type Fields = { readonly [field: string]: unknown };
/** a product's entry in its file: its shape's name, its trap's drop and reach */
interface Entry {
  readonly shape?: string;
  readonly drop?: unknown;
  readonly reach?: unknown;
}

/** the module as the browser runs it: js/, compiled from src/, seen through its contract */
const COMPILED = new URL('../../../js/library/catalog.js', import.meta.url).href;
const { catalogs }: { readonly catalogs: Catalogs } = await import(COMPILED);
const rec = await record(import.meta.url);

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const LIBRARY = new URL('../../../data/library/', import.meta.url);
const catalog = await catalogs.open(LIBRARY);

function isRecord(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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

/** a part as the record keeps it: a box as six numbers, a rectangle a plane */
function prototypePart(part: Part): unknown {
  if (part.form === 'box') {
    const { x, y, h } = part.box;
    return { ...part, box: [...x, ...y, ...h] };
  }
  if (part.form === 'rectangle') return { ...part, form: 'plane' };
  if (part.form === 'tube') return { ...part, radius: [part.radius] };
  return part;
}

/** a shape as the record keeps it: its size as three numbers, a hole's purpose its kind, a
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

const DOORS: readonly (readonly [number, number])[] = [
  [100, 820], [0, 1500], [50, 2300], [0, 2600]
];
const SHELVES: readonly (readonly number[])[] = [[], [400], [300, 700], [520]];
const PINS: readonly (readonly { readonly x: number; readonly y: number;
  readonly d: number }[])[] = [[], [{ x: 37, y: 350, d: 5 }, { x: 37, y: 382, d: 5 }]];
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

/** a shape drawn as the catalog draws it, in a place: the room's call of the product's kind;
    undefined: not drawn here */
function drawnIn(ours: Product, entry: Entry, place: Place): Shape | undefined {
  const draw = entry.shape;
  /* a trap where the place gives none: its file's shortest drop and reach, at the wall */
  const trapAt = (): { drop: number; reach: number; toWall: number } => place.trap
    ?? { drop: numbersOf(entry.drop)[0] ?? 0, reach: numbersOf(entry.reach)[0] ?? 0, toWall: 0 };
  switch (draw) {
    case 'hinge': return ours.kind('hinge').shape(place.hand, place.doorGap, place.edgeOffset);
    case 'bumper': return ours.kind('bumper').shape(place.doorGap);
    case 'drawerSystem':
      return ours.kind('drawerSystem').shape(place.insideWidth, place.insideDepth);
    case 'bins': return ours.kind('bins').shape(place.insideWidth, place.insideDepth);
    case 'ballRunners': return ours.kind('ballRunners').shape(place.boxWidth);
    case 'pullOutRunners':
      return ours.kind('pullOutRunners').shape(place.shelfWidth, place.leftGap, place.rightGap);
    case 'shelfPin': return ours.kind('shelfPin').shape(place.hand);
    case 'cupHandle': return ours.kind('cupHandle').shape(place.handle, place.frontThickness);
    case 'leg': return ours.kind('leg').shape(place.legHeight);
    case 'plinthGrille': return ours.kind('plinthGrille').shape(place.maxGrilleWidth);
    case 'oven': case 'microwave': return ours.kind('builtIn').shape(place.feetHeight);
    case 'sink': return ours.kind('sink').shape();
    case 'hob': return ours.kind('hob').shape();
    case 'hood': return ours.kind('hood').shape(place.worktopBelow, place.toCeiling);
    case 'fridgeFreezer': return ours.kind('fridgeFreezer').shape(place.fridgeHand);
    case 'dishwasher': case 'coffeeMachine': case 'airFryer': case 'kitchenTap': case 'basinTap':
      return ours.kind('standing').shape();
    case 'trap': return ours.kind('trap').shape(trapAt());
    case 'basin': return ours.kind('basin').shape();
    case 'glassDoor': return ours.kind('glassDoor').shape(place.hand);
    case 'showerScreen': return ours.kind('fixture').shape(place.size);
    case 'mirror': case 'wallCabinet': case 'linearDrain': case 'towelRail': case 'wcFrame':
    case 'showerCorner': case 'showerSet': case 'floorTap': case 'bath': case 'wcBowl':
    case 'box': case 'pipe': case 'riser':
      return ours.kind('fixture').shape(place.size);
    default: return undefined;
  }
}

/** a list of numbers */
function numbersOf(value: unknown): readonly number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is number => typeof item === 'number');
}

/** every product of the library, by its file: its key, its entry */
const products: [string, Entry][] = [];
for (const file of (await readdir(new URL('products/', LIBRARY))).filter(each =>
  each.endsWith('.json')).sort()) {
  const parsed: unknown = JSON.parse(await readFile(new URL(`products/${file}`, LIBRARY), 'utf8'));
  const entries = isRecord(parsed) && isRecord(parsed.products) ? parsed.products : {};
  for (const [key, entry] of Object.entries(entries)) {
    products.push([key, isRecord(entry) ? { ...(typeof entry.shape === 'string'
      ? { shape: entry.shape } : {}), drop: entry.drop, reach: entry.reach } : {}]);
  }
}

/** a shape's holes from its anchor, as the room drills them */
const fromAnchor = (shape: Shape): unknown => shape.holes.map(({ purpose, ...hole }) => {
  const [x, y, h] = hole.at;
  const [anchorX, anchorY, anchorH] = shape.anchor;
  return { kind: purpose, ...hole, at: [x - anchorX, y - anchorY, h - anchorH] };
});
const PURPOSES: readonly ('tap' | 'drain')[] = ['tap', 'drain'];

/** what is recorded of a product: each of its rules' values, by what it is */
function rules(ours: Product, entry: Entry): { [what: string]: unknown } {
  const out: { [what: string]: unknown } = {};
  const draw = entry.shape;
  PLACES.forEach((place, i) => {
    const drawn = drawnIn(ours, entry, place);
    if (drawn === undefined) return;
    out[`shape ${i}`] = plain(prototypeShape(drawn));
    out[`holes ${i}`] = plain(fromAnchor(drawn));
  });
  if (ours.group === 'boards') {
    const { thickness, depth, frameWidth } = ours.kind('board');
    out.board = plain({ thickness, depth, frameWidth });
  }
  if (ours.group === 'boards' || ours.group === 'tiles') out.look = plain(ours.look);
  if (ours.group === 'tiles') {
    const tile = ours.kind('tile');
    for (const [first, second] of tile.formats) {
      const laid = tile.module([first, second]);
      out[`tile ${first}x${second}`] = { len: laid.length, wid: laid.width, joint: laid.joint };
    }
  }
  if (draw === 'hinge') {
    const hinge = ours.kind('hinge');
    for (const [low, high] of DOORS) {
      for (const shelves of SHELVES) {
        for (const pins of PINS) {
          const holes = pins.map(pin => ({ fromFront: pin.x, height: pin.y, diameter: pin.d }));
          out[`hinge ${low}-${high} [${shelves.join(' ')}] pins ${pins.length}`] =
            plain(hinge.heights([low, high], shelves, 18, holes));
        }
      }
    }
  }
  if (draw === 'drawerSystem') {
    for (const onBottom of [true, false]) {
      const box = ours.kind('drawerSystem').drawerBox(onBottom, 500, 16);
      out[`drawer ${onBottom ? 'on the bottom' : 'above'}`] = { lift: box.lift,
        boards: box.boards.map(board => [...board.x, ...board.y, ...board.h]) };
    }
  }
  if (draw === 'trap') {
    for (const fromWall of [200, 300, 350, 400, 600]) {
      out[`trap ${fromWall}`] = plain(ours.kind('trap').layout(fromWall));
    }
  }
  if (draw !== undefined && APPLIANCES.includes(draw)) {
    out.heights = plain(ours.kind('appliance').heights(30));
  }
  if (draw === 'basin') {
    for (const purpose of PURPOSES) out[purpose] = plain(ours.kind('basin').hole(purpose));
  }
  if (draw === 'sink') {
    const sink = ours.kind('sink');
    out.sink = plain([sink.cutout, sink.drain]);
  }
  out.is = plain({ name: ours.name, spec: ours.spec, maker: ours.maker, source: ours.source,
    note: ours.note, code: ours.code, decor: ours.decor, metal: ours.metal, unit: ours.unit });
  return out;
}

console.log('library/catalog record');
story('Every product, each rule, its shape', () => {
  for (const [key, entry] of products) {
    rec.check(key, rules(catalog.product(key, catalog.variants(key)[0] ?? {}), entry));
  }
});

await rec.done();
