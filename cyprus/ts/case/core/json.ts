// ts/case/core/json.ts: the use cases of core/json, as the library and the rooms read and write
// their files: a file's type written once as a schema beside it, its text parsed and checked
// against it. The files are the project's own, read from the disk as the app reads them.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/json.ts > ts/case/core/json.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Vec2 } from '../../api/core/geometry';
import type { Schema } from '../../api/core/json';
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

/** what a call says when it throws */
function said(call: () => unknown): string {
  try {
    call();
    return 'nothing';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/* ================= A ROOM'S SCENE (THE PROTOTYPE'S), ITS TYPE AND ITS SCHEMA ================= */

type Front = 'N' | 'E' | 'S' | 'W';
type Pattern = 'grid' | 'half' | 'third' | 'quarter';

interface Tiling {
  readonly product: string;
  readonly size?: string;
  readonly dir: 'x' | 'y';
  readonly pattern: Pattern;
  readonly joint?: number;
  readonly offset: readonly (readonly [string, Vec2])[];
  readonly grout: string;
}
interface Placed {
  readonly front: Front;
  readonly offset: readonly [number, number, number];
}
interface Lamp {
  readonly kind: 'downlight' | 'pendant';
  readonly at: Vec2;
  readonly bottom?: number;
}
interface Scene {
  readonly metal?: string;
  readonly tiles?: { readonly floor?: Tiling; readonly walls?: Tiling };
  readonly cabinets?: readonly (readonly [string, Placed])[];
  readonly fixtures?: unknown;
  readonly builtIns?: unknown;
  readonly lamps?: readonly (readonly [string, Lamp])[];
}

const GROUT = jsons.ruled(jsons.text, grout => /^#[0-9a-f]{6}$/i.test(grout), 'a colour #rrggbb');
const TILING: Schema<Tiling> = jsons.object({
  product: jsons.text, size: jsons.optional(jsons.text), dir: jsons.oneOf(['x', 'y']),
  pattern: jsons.oneOf(['grid', 'half', 'third', 'quarter']), joint: jsons.optional(jsons.number),
  offset: jsons.entries(jsons.vec2), grout: GROUT
});
const PLACED: Schema<Placed> =
  jsons.object({ front: jsons.oneOf(['N', 'E', 'S', 'W']), offset: jsons.vec3 });
const LAMP: Schema<Lamp> = jsons.object({
  kind: jsons.oneOf(['downlight', 'pendant']), at: jsons.vec2,
  bottom: jsons.optional(jsons.number)
});
const SCENE: Schema<Scene> = jsons.object({
  metal: jsons.optional(jsons.text),
  tiles: jsons.optional(jsons.object({
    floor: jsons.optional(TILING), walls: jsons.optional(TILING)
  })),
  cabinets: jsons.optional(jsons.entries(PLACED)),
  fixtures: jsons.optional(jsons.value), builtIns: jsons.optional(jsons.value),
  lamps: jsons.optional(jsons.entries(LAMP))
});

/** the scene's open fields: a list, or entries each an object (as the repo writes a scene) */
function open(_key: string, value: unknown): boolean {
  if (Array.isArray(value)) return true;
  if (typeof value !== 'object' || value === null) return false;
  const isObject = (field: unknown): boolean =>
    typeof field === 'object' && field !== null && !Array.isArray(field);
  return Object.values(value).every(isObject);
}

/** a scene as its file holds it: its entries as objects again */
const asFile = (scene: Scene): object => ({
  metal: scene.metal,
  tiles: scene.tiles && {
    floor: scene.tiles.floor && {
      ...scene.tiles.floor, offset: Object.fromEntries(scene.tiles.floor.offset)
    }
  },
  cabinets: scene.cabinets && Object.fromEntries(scene.cabinets),
  lamps: scene.lamps && Object.fromEntries(scene.lamps)
});

/* ================= THE LIBRARY'S SHOPS AND BOARDS ================= */

interface Shop {
  readonly name: string;
  readonly links?: readonly { readonly name: string; readonly url: string }[];
}
const SHOPS: Schema<{ readonly shops: readonly (readonly [string, Shop])[] }> = jsons.object({
  shops: jsons.entries(jsons.object({
    name: jsons.text,
    links: jsons.optional(jsons.list(jsons.object({ name: jsons.text, url: jsons.text })))
  }))
});
/** a board, as a product file has it: its thickness, lacquered or not, its sizes' names */
interface Board {
  readonly name: string;
  readonly thickness: number;
  readonly lacquered?: boolean;
  readonly sizes?: readonly [string, string];
}
const BOARD: Schema<Board> = jsons.object({
  name: jsons.text, thickness: jsons.number, lacquered: jsons.optional(jsons.flag),
  sizes: jsons.optional(jsons.pair(jsons.text))
});

/* ================= STORIES ================= */

const SCENE_FILE = new URL('proto/room/room_356.scene.json', PROJECT);
const kitchen = await jsons.read(SCENE_FILE, 'scene', 1, 'room: room_356.scene.json', SCENE);
const KITCHEN_TEXT = await readFile(SCENE_FILE, 'utf8');
const shops = await jsons.read(new URL('data/library/shops.json', PROJECT), 'shops', 1,
  'library: shops.json', SHOPS);
let absent = 'nothing';
try {
  const noRoom = new URL('proto/room/no_room.scene.json', PROJECT);
  await jsons.read(noRoom, 'scene', 1, 'room: no_room.scene.json', SCENE);
} catch (error) {
  absent = error instanceof Error ? error.message : String(error);
}

story('The kitchen\'s scene, read and checked as its room reads it', () => {
  // prototype: room/assembly.js:161 (its file read), 95, 100 (fixtures and lamps), 122, 123 (dir
  //   and pattern)
  const floor = kitchen.tiles?.floor;
  show('the metal', kitchen.metal, 'brass');
  show('the floor\'s tile', floor?.product, 'paradyz-authority-graphite');
  show('laid along', floor?.dir, 'x');
  show('its own size (none: the product\'s)', floor?.size, undefined);
  show('laid from, on surface f', floor?.offset, [['f', [4300, 4310]]]);
  show('its grout', floor?.grout, '#ffffff');
  show('cabinet groups', kitchen.cabinets?.map(([group]) => group), ['1', '2', '3']);
  show('facing', kitchen.cabinets?.map(([, group]) => group.front), ['N', 'E', 'S']);
  const lamps = kitchen.lamps ?? [];
  const pendant = lamps.find(([id]) => id === 'pendant1')?.[1];
  const downlight = lamps.find(([id]) => id === 'downlight1')?.[1];
  show('a pendant hangs to', pendant?.bottom, 1750);
  show('a downlight has no bottom', downlight?.bottom, undefined);
  show('a lamp is at [x, y]', pendant?.at.length, 2);
});

story('The kitchen\'s scene as its file\'s text, as the repo writes it: keys in order', () => {
  // prototype: room/assembly.js:84 (sceneText); room/finish.js:117 (a scene changed, written)
  const written = jsons.stringify('scene', 1, asFile(kitchen), open);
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
  const reread = jsons.file(JSON.parse(written), 'scene', 1, 'room: again', SCENE);
  show('read and written again: the same text',
    jsons.stringify('scene', 1, asFile(reread), open) === written, true);
});

story('Ten lamps and more: their keys in natural order', () => {
  // prototype: room/assembly.js:84 (sceneText)
  const at = { kind: 'downlight', at: [0, 0] };
  const lamps = { downlight10: at, downlight2: at, downlight1: at, d2b: at, d10a: at };
  const lines = jsons.stringify('scene', 1, { lamps }, open).split('\n').slice(4, 9);
  show('in order', lines.map(line => line.slice(3, line.indexOf('"', 3))),
    ['d2b', 'd10a', 'downlight1', 'downlight2', 'downlight10']);
  const bare = jsons.stringify('scene', 1, { metal: 'nickel', tiles: undefined }, open);
  show('a field not there is not written', bare.trimEnd().split('\n'),
    ['{', ' "format": "scene",', ' "version": 1,', ' "metal": "nickel"', '}']);
});

story('A board: a flag, two texts', () => {
  // prototype: library/catalog.js:28 (its files read); library/shapes.js:549 (A.lacquered)
  const navy = BOARD.check({ name: 'Navy shaker', thickness: 18, lacquered: true,
    sizes: ['2800', '2070'] }, 'library: boards:');
  show('the navy front is lacquered', navy.lacquered, true);
  show('its sizes', navy.sizes, ['2800', '2070']);
  const grey = BOARD.check({ name: 'Grey', thickness: 18, lacquered: null }, 'library: boards:');
  show('the grey board: null in the file, said nothing of', grey.lacquered, undefined);
  show('its fields: those given', Object.keys(grey), ['name', 'thickness']);
  show('a value kept as it is, for its owner to check', jsons.value.check({ price: 7 }, 'boards:'),
    { price: 7 });
});

story('The shops: entries, each with its links if it has any', () => {
  // prototype: library/catalog.js:28, 60 (shops read and kept)
  const mhm = shops.shops.find(([key]) => key === 'm-hm')?.[1];
  const tomdom = shops.shops.find(([key]) => key === 'tomdom')?.[1];
  show('the first shop', shops.shops[0]?.[0], 'bathroom-wholesale');
  show('its links', mhm?.links?.map(link => link.name),
    ['services (cutting, banding)', 'furniture boards']);
  show('a shop with no links', tomdom?.links, undefined);
});

story('A file from the editor, in hand: checked as if read', () => {
  // prototype: room/cabinets.js:310 (checkFormat in cabinetsOf)
  const MATERIALS = jsons.object({
    materials: jsons.keyed(['carcass', 'worktop'], jsons.text)
  });
  const edited = { format: 'cabinets', version: 1, materials: { carcass: 'egger-u708-st9-18' } };
  const file = jsons.file(edited, 'cabinets', 1, 'cabinets', MATERIALS);
  show('its data (the format and version are the file\'s)', file,
    { materials: { carcass: 'egger-u708-st9-18' } });
  show('a key not of the words', said(() => jsons.file({ ...edited, materials: { carcas: 'x' } },
    'cabinets', 1, 'cabinets', MATERIALS)),
  'cabinets: materials: carcas: not known; one of carcass, worktop');
});

story('A product\'s options: keys the file names, each checked alike', () => {
  // prototype: library/catalog.js:56 (a product's options, by field, by value)
  const OPTIONS = jsons.mapOf(jsons.mapOf(jsons.object({ code: jsons.optional(jsons.text) })));
  const options = { metal: { brass: { code: '73445140' }, nickel: {} } };
  show('the options, as written', OPTIONS.check(options, 'library: p:'), options);
  show('a value of the wrong kind', said(() => OPTIONS.check({ metal: { brass: 1 } },
    'library: p:')), 'library: p: metal.brass: an object; is 1');
});

story('Wrong files: each check throws, saying where', () => {
  // prototype: core/tools.js:15 (checkFormat's message); room/assembly.js:189 (a scene's faults)
  const tile = { product: 'p', dir: 'x', pattern: 'grid', offset: {}, grout: '#ffffff' };
  const sceneOf = (tiles: unknown): unknown => jsons.file({ format: 'scene', version: 1, tiles },
    'scene', 1, 'room: a.scene.json', SCENE);
  const floorOf = (floor: object): unknown => sceneOf({ floor });
  const version2 = { format: 'scene', version: 2 };
  show('a file of another version', said(() => jsons.file(version2, 'scene', 1,
    'room: a.scene.json', SCENE)), 'room: a.scene.json: scene 2, the code reads scene 1');
  show('of another format', said(() => jsons.file({ format: 'shops', version: 1 }, 'scene', 1,
    'room: a.scene.json', SCENE)), 'room: a.scene.json: shops 1, the code reads scene 1');
  show('no data at all', said(() => jsons.file([1, 2], 'scene', 1, 'room: a.scene.json', SCENE)),
    'room: a.scene.json: not a file of data; is a list');
  show('a word not of the list', said(() => floorOf({ ...tile, dir: 'z' })),
    'room: a.scene.json: tiles.floor.dir: one of x, y; is "z"');
  show('a field missing', said(() => floorOf({ product: 'p' })),
    'room: a.scene.json: tiles.floor: dir missing');
  show('a number as text', said(() => floorOf({ ...tile, joint: '2' })),
    'room: a.scene.json: tiles.floor.joint: a number; is "2"');
  show('a key mistyped', said(() => floorOf({ ...tile, pattren: 'grid' })),
    'room: a.scene.json: tiles.floor: pattren: not known');
  show('a value against its rule', said(() => floorOf({ ...tile, grout: 'white' })),
    'room: a.scene.json: tiles.floor.grout: a colour #rrggbb');
  show('a point of text', said(() => floorOf({ ...tile, offset: { f: [1, 'a'] } })),
    'room: a.scene.json: tiles.floor.offset.f[1]: a number; is "a"');
  show('two numbers where three are', said(() => jsons.vec3.check([1, 2], 'room: a:')),
    'room: a: three numbers; is a list');
  show('a range low over high', said(() => jsons.range.check([3, 1], 'room: a:')),
    'room: a: a range [low, high]');
  show('a flag as a word', said(() => jsons.flag.check('yes', 'room: a:')),
    'room: a: a flag; is "yes"');
  show('a list for an object', said(() => sceneOf([])),
    'room: a.scene.json: tiles: an object; is a list');
  show('a file not there', absent, 'room: no_room.scene.json: 404');
  show('a value that is no data', said(() => jsons.stringify('scene', 1, { at: Number.NaN }, open)),
    'json: NaN is not data');
});

told();
