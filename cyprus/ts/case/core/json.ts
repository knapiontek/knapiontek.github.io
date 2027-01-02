// ts/case/core/json.ts: the use cases of core/json, as the library, the rooms and the house read
// and write their files: a file's type written once as a schema beside it (Valibot), its text
// parsed and checked against it; data written back as the repo writes it. The files are the
// project's own (data/), read from the disk as the app reads them.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/json.ts > ts/case/core/json.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import * as v from 'valibot';
import type { Vec2 } from '../../api/core/geometry';
import type { Fields } from '../../api/core/json';
import { json } from '../../src/core/json';
import { covered, show, story, told } from '../../show';

console.log('core/json');

const DATA = new URL('../../../data/', import.meta.url);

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
async function saidOf(call: () => Promise<unknown>): Promise<string> {
  try {
    await call();
    return 'nothing';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/* ================= THE SHOPS: A TYPE, ITS SCHEMA ================= */

/** a page: its name, its address */
interface Link {
  readonly name: string;
  readonly url?: string;
}
/** a shop: its name, its pages */
interface Shop {
  readonly name: string;
  readonly links?: readonly Link[];
}
/** the shops file: each shop by its key */
interface ShopsFile {
  readonly shops: { readonly [key: string]: Shop };
}
const LINK = v.strictObject({
  name: v.string(), url: v.exactOptional(v.string())
} satisfies Fields<Link>);
const SHOP = v.strictObject({
  name: v.string(), links: v.exactOptional(v.array(LINK))
} satisfies Fields<Shop>);
const SHOPS_FILE = v.strictObject({
  shops: v.record(v.string(), SHOP)
} satisfies Fields<ShopsFile>);

const shops = await jsons.read(new URL('library/shops.json', DATA), 'shops', 1,
  'library: shops.json', SHOPS_FILE);
const missing = await saidOf(() => jsons.read(new URL('library/no.json', DATA), 'shops', 1,
  'library: no.json', SHOPS_FILE));
const otherVersion = await saidOf(() => jsons.read(new URL('library/shops.json', DATA), 'shops',
  2, 'library: shops.json', SHOPS_FILE));

story('The shops read: a file\'s type, its schema beside it, the file checked whole', () => {
  // prototype: library/catalog.js:28 (its files read), 60 (the shops kept)
  show('its shops, by key, the first', Object.keys(shops.shops)[0], 'bathroom-wholesale');
  show('a shop with its pages', shops.shops['m-hm']?.links?.length, 2);
  show('a shop without: none', shops.shops.porta?.links, undefined);
  show('a file not there', missing, 'library: no.json: 404');
  show('a file of another version', otherVersion,
    'library: shops.json: shops 1, the code reads shops 2');
});

/* ================= POINTS, RANGES ================= */

story('A point, a range: two numbers or three; a range its low first', () => {
  // prototype: room/assembly.js:124 (a point: two finite numbers)
  const at: Vec2 = jsons.check(jsons.vec2, [1200, 300], 'scene');
  show('a point on a plan', at, [1200, 300]);
  show('a point in space', jsons.check(jsons.vec3, [0, 0, 3060], 'scene'), [0, 0, 3060]);
  show('a range', jsons.check(jsons.range, [8490, 9440], 'house'), [8490, 9440]);
  show('a range, its high first', said(() => jsons.check(jsons.range, [9440, 8490], 'house')),
    'house: the low first; is [9440,8490]');
  show('a point of three on a plan', said(() => jsons.check(jsons.vec2, [1, 2, 3], 'scene')),
    'scene: [2]: one too many');
});

/* ================= WHAT IS WRONG, SAYING WHERE ================= */

story('Wrong values: each throws, saying the file, the path, what is wrong', () => {
  // prototype: core/tools.js:15 (checkFormat's message); room/assembly.js:189 (a scene's faults)
  const where = 'library: shops.json';
  show('a key missing', said(() => jsons.check(SHOPS_FILE, { shops: { a: {} } }, where)),
    'library: shops.json: shops.a.name: missing');
  show('a key not known (a typo)', said(() => jsons.check(SHOPS_FILE,
    { shops: { a: { name: 'A', link: [] } } }, where)),
  'library: shops.json: shops.a.link: not known');
  show('a value of another kind, in a list', said(() => jsons.check(SHOPS_FILE,
    { shops: { a: { name: 'A', links: [{ name: 1 }] } } }, where)),
  'library: shops.json: shops.a.links[0].name: string; is 1');
  const FACING = v.picklist(['S', 'E', 'N', 'W']);
  show('a value not one of those it may be', said(() => jsons.check(FACING, 'X', 'room')),
    'room: "S" | "E" | "N" | "W"; is "X"');
});

/* ================= A FILE IN HAND ================= */

story('A file from the editor, in hand: checked as if read', () => {
  // prototype: room/cabinets.js:310 (checkFormat in cabinetsOf)
  const draft = { format: 'shops', version: 1, shops: { porta: { name: 'esklep-porta.pl' } } };
  show('checked: its data', jsons.file(draft, 'shops', 1, 'editor', SHOPS_FILE),
    { shops: { porta: { name: 'esklep-porta.pl' } } });
  show('not a file of data', said(() => jsons.file([], 'shops', 1, 'editor', SHOPS_FILE)),
    'editor: not a file of data');
});

/* ================= DATA AS TEXT ================= */

const sceneText = await readFile(new URL('room/bathroom_07.scene.json', DATA), 'utf8');

story('Data as its file\'s text: an object a field a line; a list of values on its line', () => {
  // prototype: room/assembly.js:84 (sceneText); room/finish.js:117 (a scene changed, written)
  const parsed: unknown = JSON.parse(sceneText);
  const fields = new Map(Object.entries(typeof parsed === 'object' && parsed !== null
    ? parsed : {}));
  fields.delete('format');
  fields.delete('version');
  const written = jsons.stringify('scene', 3, Object.fromEntries(fields));
  show('a room\'s scene written again: its file, to the letter', written === sceneText, true);
  const deep = jsons.stringify('house', 2, {
    floors: [{ id: 'ground', rooms: [{ id: 'hall_03', area: [[0, 1000], [0, 2000]],
      tags: ['wet', 'tiled'] }] }]
  }).split('\n');
  show('nested: an object opened, a field a line; a list with no object in it on its line', deep,
    ['{', ' "format": "house",', ' "version": 2,', ' "floors": [', '  {', '   "id": "ground",',
      '   "rooms": [', '    {', '     "area": [[0, 1000], [0, 2000]],', '     "id": "hall_03",',
      '     "tags": ["wet", "tiled"]', '    }', '   ]', '  }', ' ]', '}', '']);
});

story('Ten lamps and more: their keys in natural order; a field undefined not written', () => {
  // prototype: room/assembly.js:84 (sceneText)
  const keys = Object.keys(JSON.parse(jsons.stringify('scene', 2, {
    lamps: { downlight10: 1, downlight2: 2, downlight1: 3 }
  })).lamps);
  show('downlight2 before downlight10', keys, ['downlight1', 'downlight2', 'downlight10']);
  show('a field undefined', jsons.stringify('scene', 2, { metal: undefined }),
    '{\n "format": "scene",\n "version": 2\n}\n');
  show('a value that is no data', said(() => jsons.stringify('scene', 2, { at: Number.NaN })),
    'json: NaN is not data');
});

told();
