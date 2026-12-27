// ts/test/house/docs.parity.ts: house/docs against the prototype: the house's sheets, the
// prototype's (proto/house/docs.js, from its assembly, its model.json and its rooms' files) and
// the module's (from data/), compared row by row, cell by cell. The prototype's cells read as
// the module writes them: a formula ({ f }) as its number (the prototype's evaluator, to 0.01),
// a number to change ({ v, input }) as its number, null and '' an empty cell, 'cat' a
// category, a column's z its format; the Rooms' Note column (no room has a note) left out; a
// tile's value with no price: empty (the prototype's formula gives 0); a number the same to
// 0.01 (a sum: of the values shown, the prototype's of the values unrounded). The prototype is
// only read.
// Run: npx tsx ts/test/house/docs.parity.ts > ts/test/house/docs.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Cell, Row, Sheet } from '../../api/core/sheet';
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
const ours = houseDocs.sheets(model, house, catalog);

/* ================= THE PROTOTYPE'S CELLS, AS THE MODULE WRITES THEM ================= */

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const records = (value: unknown): readonly PrototypeRecord[] =>
  (Array.isArray(value) ? value.filter(isRecord) : []);

/** a cell as the module writes it: a formula and a number to change as their numbers (the
    prototype's evaluator, to 0.01) */
function cellOf(value: unknown, counted: () => number): Cell {
  if (value === null || value === '' || value === undefined) return undefined;
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (!isRecord(value)) return String(value);
  if (typeof value.f === 'string') return Math.round(counted() * 100) / 100;
  if (typeof value.v === 'number') return value.v;
  return { text: String(value.text), links: records(value.links).map(link =>
    ({ text: String(link.text), href: String(link.href) })) };
}
const KINDS: { readonly [kind: string]: Row['kind'] } =
  { title: 'title', head: 'head', cat: 'category', sum: 'sum' };
function sheetOf(value: unknown): Sheet {
  const sheet = isRecord(value) ? value : {};
  const count = prototypeSheet.evaluator({ sheets: theirSheets });
  const name = String(sheet.name);
  /* a column: as it is, but its format (z) */
  const columns = records(sheet.cols).map(column => Object.fromEntries(Object.entries(column)
    .map(([key, value]) => [key === 'z' ? 'format' : key, value])));
  return { name, columns: columns.map(column => ({ width: Number(column.width), ...column })),
    rows: records(sheet.rows).map((row, r) => {
    const all = Array.isArray(row.cells) ? row.cells.map((cell: unknown, c: number) =>
      cellOf(cell, () => count(value, c, r + 1))) : [];
    const unpriced = name === 'Tiles' && row.kind === undefined && all.length === 7
      && all[5] === undefined;
    const cells = name === 'Rooms' && all.length === 4 ? all.slice(0, 3)
      : unpriced ? [...all.slice(0, 6), undefined] : all;
    const kind = typeof row.kind === 'string' ? KINDS[row.kind] : undefined;
    return kind === undefined ? { cells } : { kind, cells };
  }) };
}

/* ================= THE SHEETS ================= */

/** a row as text: its kind, its cells */
const said = (row: Row | undefined): string => (row === undefined ? 'none'
  : `${row.kind ?? ''}: ${JSON.stringify(row.cells.map(cell => cell ?? null))}`);

story('The house\'s sheets, row by row, cell by cell, as the prototype\'s', () => {
  const their = theirSheets.map(sheetOf);
  show('the same sheets', ours.map(sheet => sheet.name), their.map(sheet => sheet.name));
  for (const sheet of ours) {
    const other = their.find(each => each.name === sheet.name);
    const rows = Math.max(sheet.rows.length, other?.rows.length ?? 0);
    const differ: string[] = [];
    /* a number the same to 0.01: a sum of the values shown (the module's), against the sum of
       the values unrounded (the prototype's) */
    const same = (first: Row | undefined, second: Row | undefined): boolean =>
      first !== undefined && second !== undefined && first.kind === second.kind
      && first.cells.length === second.cells.length && first.cells.every((cell, c) => {
        const other = second.cells[c];
        return typeof cell === 'number' && typeof other === 'number'
          ? Math.abs(cell - other) <= 0.011 : JSON.stringify(cell) === JSON.stringify(other);
      });
    for (let i = 0; i < rows; i++) {
      if (!same(sheet.rows[i], other?.rows[i])) {
        differ.push(`row ${i + 1}: ${said(sheet.rows[i])} vs ${said(other?.rows[i])}`);
      }
    }
    show(`${sheet.name}: ${sheet.rows.length} rows, each as the prototype's`, differ, []);
    const columns = (of: Sheet | undefined): string => JSON.stringify((of?.columns ?? [])
      .map(column => Object.entries(column).sort()).slice(0, sheet.name === 'Rooms' ? 3 : 99));
    show(`${sheet.name}: its columns as the prototype's`, columns(sheet), columns(other));
  }
});
