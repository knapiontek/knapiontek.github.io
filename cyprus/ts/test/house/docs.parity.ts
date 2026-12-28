// ts/test/house/docs.parity.ts: house/docs against the prototype: the module's data (from
// data/) against the prototype's sheets (proto/house/docs.js, from its assembly, its model.json
// and its rooms' files), a row as its cells' text: the rooms' areas and the floors' sums, the
// tiles laid, the inner doors, the notes. The prototype's cells read as their values: a formula
// ({ f }) as its number (the prototype's evaluator), a number to change ({ v }) as its number,
// a link's cell as its text; a number to 0.01; empty: ''. The Rooms' Note column (no room has a
// note) left out; a tile's value with no price: empty (the prototype's formula gives 0). The
// prototype is only read.
// Run: npx tsx ts/test/house/docs.parity.ts > ts/test/house/docs.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Houses } from '../../api/house/assembly';
import type { HouseDocs } from '../../api/house/docs';
import type { Catalogs } from '../../api/library/catalog';
import { show, story } from '../../show';

console.log('house/docs parity');

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { houseDocs }: { readonly houseDocs: HouseDocs } =
  await import(new URL('house/docs.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);

/** what the prototype's modules give, as they give them */
interface PrototypeHierarchy {
  node(path: string): unknown;
}
interface PrototypeHouse {
  assembleHouse(catalog: unknown): Promise<{ readonly hierarchy: PrototypeHierarchy;
    readonly laid: unknown }>;
}
interface PrototypeCatalog {
  openCatalog(): Promise<unknown>;
}
interface PrototypeSheet {
  evaluator(book: { readonly sheets: readonly unknown[] }):
    (sheet: unknown, column: number, row: number) => number;
}
interface PrototypeDocs {
  houseSheets(house: unknown, catalog: unknown, hierarchy: PrototypeHierarchy, laid: unknown):
    readonly unknown[];
}

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const PROTO = new URL('proto/', ROOT);
const prototypeHouse: PrototypeHouse = await import(new URL('house/assembly.js', PROTO).href);
const prototypeLibrary: PrototypeCatalog = await import(new URL('library/catalog.js', PROTO).href);
const prototypeDocs: PrototypeDocs = await import(new URL('house/docs.js', PROTO).href);
const prototypeSheet: PrototypeSheet = await import(new URL('core/sheet.js', PROTO).href);
const theirCatalog = await prototypeLibrary.openCatalog();
const theirs = await prototypeHouse.assembleHouse(theirCatalog);
const theirSheets = prototypeDocs.houseSheets(theirs.hierarchy.node('house'), theirCatalog,
  theirs.hierarchy, theirs.laid);

const DATA = new URL('data/', ROOT);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);

/* ================= THE PROTOTYPE'S ROWS, AS TEXT ================= */

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const records = (value: unknown): readonly PrototypeRecord[] =>
  (Array.isArray(value) ? value.filter(isRecord) : []);

/** a number to 0.01, as text; none: '' */
const said = (value: number | string | undefined): string => (value === undefined ? ''
  : typeof value === 'number' ? String(Math.round(value * 100) / 100) : value);

/** a cell's value as text: a formula's and a number's as numbers to 0.01, a link's its text */
function cellOf(value: unknown, counted: () => number): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return said(value);
  if (!isRecord(value)) return String(value);
  if (typeof value.f === 'string') return said(counted());
  if (typeof value.v === 'number') return said(value.v);
  return String(value.text);
}
/** a sheet's rows of a kind (none: its plain rows), each its cells' text */
function theirRows(name: string, kind?: string): readonly (readonly string[])[] {
  const sheet = theirSheets.find(each => isRecord(each) && each.name === name);
  const count = prototypeSheet.evaluator({ sheets: theirSheets });
  return records(isRecord(sheet) ? sheet.rows : []).flatMap((row, r) =>
    (row.kind === kind && Array.isArray(row.cells) ? [row.cells.map((cell: unknown,
      c: number) => cellOf(cell, () => count(sheet, c, r + 1)))] : []));
}

/* ================= THE MODULE'S, AS TEXT ================= */

const name = (room: { readonly number: number; readonly name?: string; readonly id: string }):
  string => `${room.number}. ${room.name ?? room.id}`;
const floors = houseDocs.rooms(model);
const laid = houseDocs.tiles(model, house, catalog);
const doors = houseDocs.doors(model, catalog);
const notes = houseDocs.notes(model);
const where = (id: string, label: string): string =>
  `${label} ${id.replace(/^door_/, '').replace(/_/g, ' ')}`;
const sum = (values: readonly (number | undefined)[]): number =>
  values.reduce<number>((total, value) => total + (value ?? 0), 0);
const close = (first: readonly (readonly string[])[], second: readonly (readonly string[])[]):
  readonly string[] => {
  /* a number the same to 0.01 (a sum: of the values shown against the values unrounded) */
  const same = (a: string, b: string): boolean => a === b || (a !== '' && b !== ''
    && !Number.isNaN(Number(a)) && Math.abs(Number(a) - Number(b)) <= 0.011);
  const rows = Math.max(first.length, second.length);
  const differ: string[] = [];
  for (let i = 0; i < rows; i++) {
    const ours = first[i] ?? [];
    const their = second[i] ?? [];
    if (ours.length !== their.length || !ours.every((cell, c) => same(cell, their[c] ?? ''))) {
      differ.push(`row ${i + 1}: ${JSON.stringify(ours)} vs ${JSON.stringify(their)}`);
    }
  }
  return differ;
};

story('The rooms, a floor a block: the model\'s area, archon\'s; the sums', () => {
  show('the floors', floors.map(floor => floor.floor), theirRows('Rooms', 'cat')
    .map(row => row[0] ?? ''));
  show('each room', close(floors.flatMap(floor => floor.rooms.map(room =>
    [name(room), said(room.model), said(room.archon)])),
  theirRows('Rooms').filter(row => row.length === 4).map(row => row.slice(0, 3))), []);
  show('the sums', close(floors.map(floor => ['Total', said(floor.model), said(floor.archon)]),
    theirRows('Rooms', 'sum')), []);
});

story('The tiles as laid: the product, the room, where, how many, the area, the price, the value',
  () => {
    show('each', close(laid.map(each => [each.product.name, name(each.room), each.where,
      `${each.count.tiles} tiles: ${each.count.whole} whole, ${each.count.cut} cut`,
      said(each.count.area), said(each.product.price?.amount), said(each.value)]),
    theirRows('Tiles').filter(row => row.length === 7).map(row =>
      (row[5] === '' ? [...row.slice(0, 6), ''] : row))), []);
    show('the sums', close([['Total', '', '', '', said(sum(laid.map(each => each.count.area))),
      '', said(sum(laid.map(each => each.value)))]], theirRows('Tiles', 'sum')), []);
  });

story('The inner doors: where, the floor, each product, its price; the sum', () => {
  const bought = doors.flatMap(door => door.products.map(product =>
    [where(door.id, door.label), door.floor, product.name, said(product.price?.amount)]));
  show('each', close(bought, theirRows('Doors')), []);
  show('the sum', close([['Total', '', '', said(sum(doors.flatMap(door =>
    door.products.map(product => product.price?.amount))))]], theirRows('Doors', 'sum')), []);
});

story('The notes under their source', () => {
  show('the source', [notes.source], theirRows('Notes', 'title').map(row => row[0] ?? ''));
  show('a note a row', close(notes.notes.map(note => [note]), theirRows('Notes')), []);
});
