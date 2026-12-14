// ts/test/core/json.ts: the use cases of core/json, as the library and the rooms will read and
// write their files. The files are the project's own, read from the disk as the app reads them.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/test/core/json.ts > ts/test/core/json.txt

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Json } from '../../api/core/json';
import { json } from '../../src/core/json';
import { covered, show, story, told } from '../show';

console.log('core/json');

/* ================= THE FILES, FROM THE DISK ================= */

const PROJECT = new URL('../../../', import.meta.url);

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  try {
    return new Response(await readFile(url));
  } catch {
    return new Response(undefined, { status: 404 });
  }
}
globalThis.fetch = fromDisk;

const J = covered(json);
/** a value of a file, its operations noted for told() */
const watched = (value: Json): Json => covered(value, 'json');

/** what a call says when it throws */
function said(call: () => unknown): string {
  try {
    call();
    return 'nothing';
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/* ================= A ROOM'S SCENE, AS ITS OWNER WILL TYPE IT ================= */

type Front = 'N' | 'E' | 'S' | 'W';
type Pattern = 'grid' | 'half' | 'third' | 'quarter';
const FRONTS: readonly Front[] = ['N', 'E', 'S', 'W'];
const PATTERNS: readonly Pattern[] = ['grid', 'half', 'third', 'quarter'];
const LAMPS: readonly Lamp['kind'][] = ['downlight', 'pendant'];

interface Tiling {
  readonly product: string;
  readonly size?: string | undefined;
  readonly dir: 'x' | 'y';
  readonly pattern: Pattern;
  readonly joint?: number | undefined;
  readonly offset: Readonly<Record<string, readonly number[]>>;
  readonly grout: string;
}
interface Placed {
  readonly front: Front;
  readonly offset: readonly number[];
}
interface Lamp {
  readonly kind: 'downlight' | 'pendant';
  readonly at: readonly number[];
  readonly bottom?: number | undefined;
}
interface Scene {
  readonly metal?: string | undefined;
  readonly tiles?: { readonly floor?: Tiling | undefined } | undefined;
  readonly cabinets?: Readonly<Record<string, Placed>> | undefined;
  readonly lamps?: Readonly<Record<string, Lamp>> | undefined;
}

const numbers = (j: Json): readonly number[] => j.list().map(n => n.number());

/** an object's entries, each read by read: a record */
function record<T>(j: Json, read: (value: Json) => T): Readonly<Record<string, T>> {
  const pair = ([key, value]: readonly [string, Json]): readonly [string, T] => [key, read(value)];
  return Object.fromEntries(j.entries().map(pair));
}

/** an object of no keys but these, else a fault where it is (a key mistyped is not lost) */
function only(j: Json, keys: readonly string[]): Json {
  const others = j.entries().map(([key]) => key).filter(key => !keys.includes(key));
  if (others.length) j.fail(`${others.join(', ')}: not known`);
  return j;
}

function tiling(j: Json): Tiling {
  const t = only(j, ['product', 'size', 'dir', 'pattern', 'joint', 'offset', 'grout']);
  const grout = t.at('grout');
  if (!/^#[0-9a-f]{6}$/i.test(grout.text())) grout.fail('a colour #rrggbb');
  return {
    product: t.at('product').text(),
    size: t.maybe('size')?.text(),
    dir: t.at('dir').oneOf(['x', 'y']),
    pattern: t.at('pattern').oneOf(PATTERNS),
    joint: t.maybe('joint')?.number(),
    offset: record(t.at('offset'), numbers),
    grout: grout.text()
  };
}
const placed = (j: Json): Placed => ({
  front: j.at('front').oneOf(FRONTS),
  offset: numbers(j.at('offset'))
});
const lamp = (j: Json): Lamp => ({
  kind: j.at('kind').oneOf(LAMPS),
  at: numbers(j.at('at')),
  bottom: j.maybe('bottom')?.number()
});
function scene(j: Json): Scene {
  const s = only(j, ['metal', 'tiles', 'cabinets', 'fixtures', 'builtIns', 'lamps']);
  const given = s.maybe('tiles');
  const tiles = given && only(given, ['floor', 'walls']);
  const floor = tiles?.maybe('floor');
  const cabinets = s.maybe('cabinets');
  const lamps = s.maybe('lamps');
  return {
    metal: s.maybe('metal')?.text(),
    tiles: tiles && { floor: floor && tiling(floor) },
    cabinets: cabinets && record(cabinets, placed),
    lamps: lamps && record(lamps, lamp)
  };
}

/** the scene's open fields: a list, or entries each an object (as the repo writes a scene) */
function open(_key: string, value: unknown): boolean {
  if (Array.isArray(value)) return true;
  if (typeof value !== 'object' || value === null) return false;
  return Object.values(value).every(v => typeof v === 'object' && v !== null && !Array.isArray(v));
}

/* ================= STORIES ================= */

const SCENE = new URL('room/room_356.scene.json', PROJECT);
const kitchen = watched(await J.read(SCENE, 'scene', 1, 'room: room_356.scene.json'));
const KITCHEN_TEXT = await readFile(SCENE, 'utf8');
const boards = await J.read(new URL('library/products/boards.json', PROJECT), 'products', 1,
  'library: products/boards.json');
const SHOPS = new URL('library/shops.json', PROJECT);
const shops = await J.read(SHOPS, 'shops', 1, 'library: shops.json');
let absent = 'nothing';
try {
  await J.read(new URL('room/no_room.scene.json', PROJECT), 'scene', 1, 'room: no_room.scene.json');
} catch (e) {
  absent = e instanceof Error ? e.message : String(e);
}

story('The kitchen\'s scene, read as its room reads it', () => {
  // prototype: room/assembly.js:161 (its file read), 95, 100 (fixtures and lamps), 122, 123 (dir
  //   and pattern)
  const floor = watched(kitchen.at('tiles').at('floor'));
  show('the metal', watched(kitchen.at('metal')).text(), 'brass');
  show('the floor\'s tile', floor.at('product').text(), 'paradyz-authority-graphite');
  show('laid along', floor.at('dir').oneOf(['x', 'y']), 'x');
  show('its own size (none: the product\'s)', floor.maybe('size'), undefined);
  show('laid from, on surface f', numbers(floor.at('offset').at('f')), [4300, 4310]);
  show('its grout', floor.at('grout').text(), '#ffffff');
  const groups = kitchen.at('cabinets').entries();
  show('cabinet groups', groups.map(([id]) => id), ['1', '2', '3']);
  const fronts = groups.map(([, g]) => watched(g.at('front')).oneOf(FRONTS));
  show('facing', fronts, ['N', 'E', 'S']);
  const lamps = watched(kitchen.at('lamps')).entries();
  const pendant = lamps.find(([id]) => id === 'pendant1');
  const downlight = lamps.find(([id]) => id === 'downlight1');
  show('a pendant hangs to', pendant && watched(pendant[1]).at('bottom').number(), 1750);
  show('a downlight has no bottom', downlight && downlight[1].maybe('bottom'), undefined);
  show('a lamp is at [x, y]', pendant && watched(pendant[1].at('at')).list().length, 2);
});

story('The kitchen\'s scene written back, as the repo writes it: keys in order', () => {
  // prototype: room/assembly.js:84 (sceneText); room/finish.js:117 (a scene changed, written)
  const typed = scene(kitchen);
  const written = J.text('scene', 1, typed, open);
  const lines = written.trimEnd().split('\n');
  const keys = lines.filter(l => /^ "/.test(l)).map(l => l.slice(2, l.indexOf('"', 2)));
  show('lines', lines.length, 21);
  show('the fields, format and version first', keys,
    ['format', 'version', 'cabinets', 'lamps', 'metal', 'tiles']);
  show('the lamps', lines.slice(9, 15).map(l => l.slice(3, l.indexOf('"', 3))),
    ['downlight1', 'downlight2', 'downlight3', 'downlight4', 'pendant1', 'pendant2']);
  show('the floor, one line, its keys in order', lines[18],
    '  "floor": {"dir": "x", "grout": "#ffffff", "offset": {"f": [4300, 4310]}, "pattern":'
    + ' "grid", "product": "paradyz-authority-graphite"}');
  show('the file as kept now: once rewritten', written === KITCHEN_TEXT, false);
  const reversed: Scene = { lamps: typed.lamps, tiles: typed.tiles, metal: typed.metal,
    cabinets: typed.cabinets };
  show('built in another order: the same text', J.text('scene', 1, reversed, open) === written,
    true);
  const parsed: unknown = JSON.parse(written);
  const again = J.text('scene', 1, scene(J.file(parsed, 'scene', 1, 'room: again')), open);
  show('read and written again: the same text', again === written, true);
});

story('Ten lamps and more: their keys in natural order', () => {
  // prototype: room/assembly.js:84 (sceneText)
  const at: Lamp = { kind: 'downlight', at: [0, 0] };
  const lamps = { downlight10: at, downlight2: at, downlight1: at, d2b: at, d10a: at };
  const lines = J.text('scene', 1, { lamps }, open).split('\n').slice(4, 9);
  show('in order', lines.map(l => l.slice(3, l.indexOf('"', 3))),
    ['d2b', 'd10a', 'downlight1', 'downlight2', 'downlight10']);
});

story('A finish changes the metal: the scene written with the new one', () => {
  // prototype: room/finish.js:72 (out.scene.metal = metal), 117
  const nickel: Scene = { ...scene(kitchen), metal: 'nickel' };
  const written = J.text('scene', 1, nickel, open).split('\n');
  show('the metal\'s line', written.find(l => l.startsWith(' "metal"')), ' "metal": "nickel",');
  const bare = J.text('scene', 1, { metal: 'nickel', tiles: undefined }, open);
  show('a field not there is not written', bare.trimEnd().split('\n'),
    ['{', ' "format": "scene",', ' "version": 1,', ' "metal": "nickel"', '}']);
});

story('Boards of the library: a flag, a price not known', () => {
  // prototype: library/catalog.js:28 (its files read); library/shapes.js:549 (A.lacquered);
  //   room/cabinets.js:470
  const products = watched(boards.at('products'));
  const navy = products.at('shaker-english-navy-18');
  const grey = products.at('egger-u708-st9-18');
  const parts = products.at('board-16-drawer-parts');
  show('the navy front is lacquered', watched(navy.at('lacquered')).flag(), true);
  show('the grey board says nothing of it', grey.maybe('lacquered'), undefined);
  show('its thickness', watched(navy.at('thickness')).number(), 18);
  show('a price null in the file: not known', parts.maybe('price'), undefined);
  show('the grey board\'s price', grey.at('price').number() > 0, true);
});

story('The shops: entries, each with its links if it has any', () => {
  // prototype: library/catalog.js:28, 60 (shops read and kept)
  const all = shops.at('shops').entries();
  const mhm = all.find(([key]) => key === 'm-hm');
  const tomdom = all.find(([key]) => key === 'tomdom');
  show('the first shop', all[0]?.[0], 'm-hm');
  show('its links', mhm && mhm[1].at('links').list().map(l => l.at('name').text()),
    ['services (cutting, banding)', 'furniture boards']);
  show('a shop with no links', tomdom && tomdom[1].maybe('links'), undefined);
});

story('A cabinets file from the editor, in hand: checked as if read', () => {
  // prototype: room/cabinets.js:310 (checkFormat in cabinetsOf)
  const edited = { format: 'cabinets', version: 1, materials: { carcass: 'egger-u708-st9-18' } };
  const file = J.file(edited, 'cabinets', 1, 'cabinets');
  show('its fields (the format and version are the file\'s)', file.entries().map(([k]) => k),
    ['materials']);
  show('a material', file.at('materials').at('carcass').text(), 'egger-u708-st9-18');
});

story('Wrong files: each read throws, saying where', () => {
  // prototype: core/tools.js:15 (checkFormat's message); room/assembly.js:189 (a scene's faults)
  const tile = { product: 'p', dir: 'z', pattern: 'grid', offset: {}, grout: '#ffffff' };
  const sceneOf = (tiles: object): Json => J.file({ format: 'scene', version: 1, tiles }, 'scene',
    1, 'room: a.scene.json');
  const floorOf = (floor: object): Json => sceneOf({ floor }).at('tiles').at('floor');
  show('a file of another version', said(() => J.file({ format: 'scene', version: 2 }, 'scene', 1,
    'room: a.scene.json')), 'room: a.scene.json: scene 2, the code reads scene 1');
  show('of another format', said(() => J.file({ format: 'shops', version: 1 }, 'scene', 1,
    'room: a.scene.json')), 'room: a.scene.json: shops 1, the code reads scene 1');
  show('no data at all', said(() => J.file([1, 2], 'scene', 1, 'room: a.scene.json')),
    'room: a.scene.json: not a file of data; is a list');
  show('a word not of the list', said(() => floorOf(tile).at('dir').oneOf(['x', 'y'])),
    'room: a.scene.json: tiles.floor.dir: one of x, y; is "z"');
  show('a field missing', said(() => floorOf({ product: 'p' }).at('grout')),
    'room: a.scene.json: tiles.floor: grout missing');
  show('a number as text', said(() => floorOf({ joint: '2' }).at('joint').number()),
    'room: a.scene.json: tiles.floor.joint: a number; is "2"');
  show('a key mistyped', said(() => tiling(watched(floorOf({ ...tile, pattren: 'grid' })))),
    'room: a.scene.json: tiles.floor: pattren: not known');
  show('a fault its module finds', said(() => tiling(watched(floorOf({ ...tile, dir: 'x',
    grout: 'white' })))), 'room: a.scene.json: tiles.floor.grout: a colour #rrggbb');
  show('a point of text', said(() => numbers(floorOf({ offset: { f: [1, 'a'] } }).at('offset')
    .at('f'))), 'room: a.scene.json: tiles.floor.offset.f[1]: a number; is "a"');
  show('a list for an object', said(() => sceneOf([]).at('tiles').at('floor')),
    'room: a.scene.json: tiles: an object; is a list');
  show('a file not there', absent, 'room: no_room.scene.json: 404');
  show('a value that is no data', said(() => J.text('scene', 1, { at: Number.NaN }, open)),
    'json: NaN is not data');
});

told();
