// ts/case/core/json.ts: the use cases of core/json, as the library and the rooms will read and
// write their files. The files are the project's own, read from the disk as the app reads them.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/json.ts > ts/case/core/json.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Json } from '../../api/core/json';
import { json } from '../../src/core/json';
import { covered, show, story, told } from '../../show';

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

const jsons = covered(json);
/** a value of a file, its operations noted for told() */
const watched = (value: Json): Json => covered(value, 'json');

/** what a call says when it throws */
function said(call: () => unknown): string {
  try {
    call();
    return 'nothing';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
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
  readonly offset: { readonly [surface: string]: readonly number[] };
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
  readonly cabinets?: { readonly [group: string]: Placed } | undefined;
  readonly lamps?: { readonly [id: string]: Lamp } | undefined;
}

const numbers = (value: Json): readonly number[] => value.array().map(item => item.number());

/** an object's entries, each read by read: a record */
function record<Item>(object: Json, read: (value: Json) => Item):
  { readonly [id: string]: Item } {
  const pair = ([key, value]: readonly [string, Json]): readonly [string, Item] =>
    [key, read(value)];
  return Object.fromEntries(object.entries().map(pair));
}

/** an object of no keys but these, else a fault where it is (a key mistyped is not lost) */
function only(value: Json, keys: readonly string[]): Json {
  const others = value.entries().map(([key]) => key).filter(key => !keys.includes(key));
  if (others.length) value.fail(`${others.join(', ')}: not known`);
  return value;
}

function tiling(value: Json): Tiling {
  const tile = only(value, ['product', 'size', 'dir', 'pattern', 'joint', 'offset', 'grout']);
  const grout = tile.required('grout');
  if (!/^#[0-9a-f]{6}$/i.test(grout.string())) grout.fail('a colour #rrggbb');
  return {
    product: tile.required('product').string(),
    size: tile.optional('size')?.string(),
    dir: tile.required('dir').oneOf(['x', 'y']),
    pattern: tile.required('pattern').oneOf(PATTERNS),
    joint: tile.optional('joint')?.number(),
    offset: record(tile.required('offset'), numbers),
    grout: grout.string()
  };
}
const placed = (value: Json): Placed => ({
  front: value.required('front').oneOf(FRONTS),
  offset: numbers(value.required('offset'))
});
const lamp = (value: Json): Lamp => ({
  kind: value.required('kind').oneOf(LAMPS),
  at: numbers(value.required('at')),
  bottom: value.optional('bottom')?.number()
});
function scene(value: Json): Scene {
  const known = only(value, ['metal', 'tiles', 'cabinets', 'fixtures', 'builtIns', 'lamps']);
  const given = known.optional('tiles');
  const tiles = given && only(given, ['floor', 'walls']);
  const floor = tiles?.optional('floor');
  const cabinets = known.optional('cabinets');
  const lamps = known.optional('lamps');
  return {
    metal: known.optional('metal')?.string(),
    tiles: tiles && { floor: floor && tiling(floor) },
    cabinets: cabinets && record(cabinets, placed),
    lamps: lamps && record(lamps, lamp)
  };
}

/** the scene's open fields: a list, or entries each an object (as the repo writes a scene) */
function open(_key: string, value: unknown): boolean {
  if (Array.isArray(value)) return true;
  if (typeof value !== 'object' || value === null) return false;
  const isObject = (field: unknown): boolean =>
    typeof field === 'object' && field !== null && !Array.isArray(field);
  return Object.values(value).every(isObject);
}

/* ================= STORIES ================= */

const SCENE = new URL('room/room_356.scene.json', PROJECT);
const kitchen = watched(await jsons.read(SCENE, 'scene', 1, 'room: room_356.scene.json'));
const KITCHEN_TEXT = await readFile(SCENE, 'utf8');
const boards = await jsons.read(new URL('library/products/boards.json', PROJECT), 'products', 1,
  'library: products/boards.json');
const SHOPS = new URL('library/shops.json', PROJECT);
const shops = await jsons.read(SHOPS, 'shops', 1, 'library: shops.json');
let absent = 'nothing';
try {
  const noRoom = new URL('room/no_room.scene.json', PROJECT);
  await jsons.read(noRoom, 'scene', 1, 'room: no_room.scene.json');
} catch (error) {
  absent = error instanceof Error ? error.message : String(error);
}

story('The kitchen\'s scene, read as its room reads it', () => {
  // prototype: room/assembly.js:161 (its file read), 95, 100 (fixtures and lamps), 122, 123 (dir
  //   and pattern)
  const floor = watched(kitchen.required('tiles').required('floor'));
  show('the metal', watched(kitchen.required('metal')).string(), 'brass');
  show('the floor\'s tile', floor.required('product').string(), 'paradyz-authority-graphite');
  show('laid along', floor.required('dir').oneOf(['x', 'y']), 'x');
  show('its own size (none: the product\'s)', floor.optional('size'), undefined);
  show('laid from, on surface f', numbers(floor.required('offset').required('f')), [4300, 4310]);
  show('its grout', floor.required('grout').string(), '#ffffff');
  const groups = kitchen.required('cabinets').entries();
  show('cabinet groups', groups.map(([id]) => id), ['1', '2', '3']);
  const fronts = groups.map(([, group]) => watched(group.required('front')).oneOf(FRONTS));
  show('facing', fronts, ['N', 'E', 'S']);
  const lamps = watched(kitchen.required('lamps')).entries();
  const pendant = lamps.find(([id]) => id === 'pendant1');
  const downlight = lamps.find(([id]) => id === 'downlight1');
  show('a pendant hangs to', pendant && watched(pendant[1]).required('bottom').number(), 1750);
  show('a downlight has no bottom', downlight && downlight[1].optional('bottom'), undefined);
  show('a lamp is at [x, y]', pendant && watched(pendant[1].required('at')).array().length, 2);
});

story('The kitchen\'s scene written back, as the repo writes it: keys in order', () => {
  // prototype: room/assembly.js:84 (sceneText); room/finish.js:117 (a scene changed, written)
  const typed = scene(kitchen);
  const written = jsons.fileText('scene', 1, typed, open);
  const lines = written.trimEnd().split('\n');
  const fields = lines.filter(line => /^ "/.test(line));
  const keys = fields.map(line => line.slice(2, line.indexOf('"', 2)));
  show('lines', lines.length, 21);
  show('the fields, format and version first', keys,
    ['format', 'version', 'cabinets', 'lamps', 'metal', 'tiles']);
  show('the lamps', lines.slice(9, 15).map(line => line.slice(3, line.indexOf('"', 3))),
    ['downlight1', 'downlight2', 'downlight3', 'downlight4', 'pendant1', 'pendant2']);
  show('the floor, one line, its keys in order', lines[18],
    '  "floor": {"dir": "x", "grout": "#ffffff", "offset": {"f": [4300, 4310]}, "pattern":'
    + ' "grid", "product": "paradyz-authority-graphite"}');
  show('the file as kept now: once rewritten', written === KITCHEN_TEXT, false);
  const reversed: Scene = { lamps: typed.lamps, tiles: typed.tiles, metal: typed.metal,
    cabinets: typed.cabinets };
  const reversedText = jsons.fileText('scene', 1, reversed, open);
  show('built in another order: the same text', reversedText === written,
    true);
  const parsed: unknown = JSON.parse(written);
  const reread = scene(jsons.file(parsed, 'scene', 1, 'room: again'));
  const again = jsons.fileText('scene', 1, reread, open);
  show('read and written again: the same text', again === written, true);
});

story('Ten lamps and more: their keys in natural order', () => {
  // prototype: room/assembly.js:84 (sceneText)
  const at: Lamp = { kind: 'downlight', at: [0, 0] };
  const lamps = { downlight10: at, downlight2: at, downlight1: at, d2b: at, d10a: at };
  const lines = jsons.fileText('scene', 1, { lamps }, open).split('\n').slice(4, 9);
  show('in order', lines.map(line => line.slice(3, line.indexOf('"', 3))),
    ['d2b', 'd10a', 'downlight1', 'downlight2', 'downlight10']);
});

story('A finish changes the metal: the scene written with the new one', () => {
  // prototype: room/finish.js:72 (out.scene.metal = metal), 117
  const nickel: Scene = { ...scene(kitchen), metal: 'nickel' };
  const written = jsons.fileText('scene', 1, nickel, open).split('\n');
  const metalLine = written.find(line => line.startsWith(' "metal"'));
  show('the metal\'s line', metalLine, ' "metal": "nickel",');
  const bare = jsons.fileText('scene', 1, { metal: 'nickel', tiles: undefined }, open);
  show('a field not there is not written', bare.trimEnd().split('\n'),
    ['{', ' "format": "scene",', ' "version": 1,', ' "metal": "nickel"', '}']);
});

story('Boards of the library: a flag, a price not known', () => {
  // prototype: library/catalog.js:28 (its files read); library/shapes.js:549 (A.lacquered);
  //   room/cabinets.js:470
  const products = watched(boards.required('products'));
  const navy = products.required('shaker-english-navy-18');
  const grey = products.required('egger-u708-st9-18');
  const parts = products.required('board-16-drawer-parts');
  show('the navy front is lacquered', watched(navy.required('lacquered')).boolean(), true);
  show('the grey board says nothing of it', grey.optional('lacquered'), undefined);
  show('its thickness', watched(navy.required('thickness')).number(), 18);
  show('a price null in the file: not known', parts.optional('price'), undefined);
  show('the grey board\'s price', grey.required('price').number() > 0, true);
});

story('The shops: entries, each with its links if it has any', () => {
  // prototype: library/catalog.js:28, 60 (shops read and kept)
  const all = shops.required('shops').entries();
  const mhm = all.find(([key]) => key === 'm-hm');
  const tomdom = all.find(([key]) => key === 'tomdom');
  show('the first shop', all[0]?.[0], 'm-hm');
  const links = mhm && mhm[1].required('links').array();
  show('its links', links?.map(link => link.required('name').string()),
    ['services (cutting, banding)', 'furniture boards']);
  show('a shop with no links', tomdom && tomdom[1].optional('links'), undefined);
});

story('A cabinets file from the editor, in hand: checked as if read', () => {
  // prototype: room/cabinets.js:310 (checkFormat in cabinetsOf)
  const edited = { format: 'cabinets', version: 1, materials: { carcass: 'egger-u708-st9-18' } };
  const file = jsons.file(edited, 'cabinets', 1, 'cabinets');
  show('its fields (the format and version are the file\'s)', file.entries().map(([key]) => key),
    ['materials']);
  show('a material', file.required('materials').required('carcass').string(), 'egger-u708-st9-18');
});

story('Wrong files: each read throws, saying where', () => {
  // prototype: core/tools.js:15 (checkFormat's message); room/assembly.js:189 (a scene's faults)
  const tile = { product: 'p', dir: 'z', pattern: 'grid', offset: {}, grout: '#ffffff' };
  const sceneOf = (tiles: object): Json =>
    jsons.file({ format: 'scene', version: 1, tiles }, 'scene', 1, 'room: a.scene.json');
  const floorOf = (floor: object): Json => sceneOf({ floor }).required('tiles').required('floor');
  const version2 = { format: 'scene', version: 2 };
  show('a file of another version', said(() => jsons.file(version2, 'scene', 1,
    'room: a.scene.json')), 'room: a.scene.json: scene 2, the code reads scene 1');
  show('of another format', said(() => jsons.file({ format: 'shops', version: 1 }, 'scene', 1,
    'room: a.scene.json')), 'room: a.scene.json: shops 1, the code reads scene 1');
  show('no data at all', said(() => jsons.file([1, 2], 'scene', 1, 'room: a.scene.json')),
    'room: a.scene.json: not a file of data; is a list');
  show('a word not of the list', said(() => floorOf(tile).required('dir').oneOf(['x', 'y'])),
    'room: a.scene.json: tiles.floor.dir: one of x, y; is "z"');
  show('a field missing', said(() => floorOf({ product: 'p' }).required('grout')),
    'room: a.scene.json: tiles.floor: grout missing');
  show('a number as text', said(() => floorOf({ joint: '2' }).required('joint').number()),
    'room: a.scene.json: tiles.floor.joint: a number; is "2"');
  show('a key mistyped', said(() => tiling(watched(floorOf({ ...tile, pattren: 'grid' })))),
    'room: a.scene.json: tiles.floor: pattren: not known');
  show('a fault its module finds', said(() => tiling(watched(floorOf({ ...tile, dir: 'x',
    grout: 'white' })))), 'room: a.scene.json: tiles.floor.grout: a colour #rrggbb');
  show('a point of text', said(() => numbers(floorOf({ offset: { f: [1, 'a'] } }).required('offset')
    .required('f'))), 'room: a.scene.json: tiles.floor.offset.f[1]: a number; is "a"');
  show('a list for an object', said(() => sceneOf([]).required('tiles').required('floor')),
    'room: a.scene.json: tiles: an object; is a list');
  show('a file not there', absent, 'room: no_room.scene.json: 404');
  show('a value that is no data', said(() => jsons.fileText('scene', 1, { at: Number.NaN }, open)),
    'json: NaN is not data');
});

told();
