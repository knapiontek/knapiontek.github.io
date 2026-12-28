// ts/test/app/docs.parity.ts: app/docs against the prototype: the house's book, its sheets
// Rooms, Tiles and Doors (the module's, from data/) against the prototype's (proto/house/docs.js,
// from its assembly, its model.json and its rooms' files), row by row, each row's kind and its
// cells' text: a formula ({ f }) as its number (the prototype's evaluator), a number to change
// ({ v }) as its number, a text with links as its text and its links; a number to 0.01; empty:
// ''. Each sheet's columns as the prototype's. The Rooms' Note column (no room has a note) left
// out; a tile's value with no price: empty (the prototype's formula gives 0); a door's product:
// its text (the module's has its shop's link, the prototype's none). The prototype is only read.
// Run: npx tsx ts/test/app/docs.parity.ts > ts/test/app/docs.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Houses } from '../../api/house/assembly';
import type { AppDocs, Cell, Sheet } from '../../api/app/docs';
import type { HouseDocs } from '../../api/house/docs';
import type { Catalogs } from '../../api/library/catalog';
import { show, story } from '../../show';

console.log('app/docs parity');

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { houseDocs }: { readonly houseDocs: HouseDocs } =
  await import(new URL('house/docs.js', JS).href);
const { appDocs }: { readonly appDocs: AppDocs } =
  await import(new URL('app/docs.js', JS).href);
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

const docs = await houseDocs.readDocs(model, new URL('room/', DATA));
const book = appDocs.bookOf({ kind: 'house', model, house, docs, checks: [] }, catalog);

/* ================= BOTH, AS TEXT ================= */

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const records = (value: unknown): readonly PrototypeRecord[] =>
  (Array.isArray(value) ? value.filter(isRecord) : []);
const said = (value: number | string): string =>
  (typeof value === 'number' ? String(Math.round(value * 100) / 100) : value);
const linksOf = (value: unknown): string => records(value)
  .map(link => `${String(link.text)} <${String(link.href)}>`).join(' ');

/** a prototype's cell as text */
function theirCell(value: unknown, counted: () => number): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return said(value);
  if (!isRecord(value)) return String(value);
  if (typeof value.f === 'string') return said(counted());
  if (typeof value.v === 'number') return said(value.v);
  return `${String(value.text)} ${linksOf(value.links)}`;
}
/** the module's cell as text (a door's product: its text alone; the prototype's has no link) */
const ourCell = (cell: Cell, links: boolean): string => (cell === undefined ? ''
  : typeof cell === 'string' || typeof cell === 'number' ? said(cell)
    : 'mark' in cell ? `${cell.mark} ${cell.text}` : !links ? cell.text
      : `${cell.text} ${cell.links.map(link => `${link.text} <${link.href}>`).join(' ')}`);
const KINDS: { readonly [kind: string]: string } = { cat: 'category' };

function theirRows(name: string): readonly string[] {
  const sheet = theirSheets.find(each => isRecord(each) && each.name === name);
  const count = prototypeSheet.evaluator({ sheets: theirSheets });
  return records(isRecord(sheet) ? sheet.rows : []).map((row, r) => {
    const kind = typeof row.kind === 'string' ? KINDS[row.kind] ?? row.kind : '';
    const all = Array.isArray(row.cells) ? row.cells.map((cell: unknown, c: number) =>
      theirCell(cell, () => count(sheet, c, r + 1))) : [];
    const cells = name === 'Rooms' && all.length === 4 ? all.slice(0, 3)
      : name === 'Tiles' && kind === '' && all.length === 7 && all[5] === ''
        ? [...all.slice(0, 6), ''] : all;
    return `${kind}: ${JSON.stringify(cells)}`;
  });
}
const ourRows = (sheet: Sheet | undefined): readonly string[] => (sheet?.rows ?? [])
  .map(row => `${row.kind ?? ''}: ${JSON.stringify(row.cells.map(cell =>
    ourCell(cell, sheet?.name !== 'Doors')))}`);
const columnsOf = (value: unknown): string => JSON.stringify(records(value).map(column =>
  Object.entries(column).map(([key, field]) => [key === 'z' ? 'format' : key, field]).sort()));

/** a number the same to 0.01 (a sum: of the values shown against the values unrounded) */
function differ(first: readonly string[], second: readonly string[]): readonly string[] {
  const near = (a: string, b: string): boolean => {
    const [x, y] = [a.split(/("[^"]*")/), b.split(/("[^"]*")/)];
    return x.length === y.length && x.every((part, i) => {
      const other = y[i] ?? '';
      const [p, q] = [Number(part.slice(1, -1)), Number(other.slice(1, -1))];
      return part === other || (part.startsWith('"') && part.length > 2 && other.length > 2
        && !Number.isNaN(p) && !Number.isNaN(q) && Math.abs(p - q) <= 0.011);
    });
  };
  const rows = Math.max(first.length, second.length);
  const out: string[] = [];
  for (let i = 0; i < rows; i++) {
    const [a, b] = [first[i] ?? 'none', second[i] ?? 'none'];
    if (!near(a, b)) out.push(`row ${i + 1}: ${a} vs ${b}`);
  }
  return out;
}

for (const name of ['Rooms', 'Tiles', 'Doors']) {
  story(`${name}: row by row, cell by cell, as the prototype's`, () => {
    const ours = book.sheets.find(sheet => sheet.name === name);
    show(`${ours?.rows.length ?? 0} rows, each as the prototype's`, differ(ourRows(ours),
      theirRows(name)), []);
    const theirSheet = theirSheets.find(each => isRecord(each) && each.name === name);
    const theirColumns = JSON.parse(columnsOf(isRecord(theirSheet) ? theirSheet.cols : []));
    show('its columns as the prototype\'s', JSON.stringify((ours?.columns ?? []).map(column =>
      Object.entries(column).sort())), JSON.stringify(Array.isArray(theirColumns)
      ? theirColumns.slice(0, name === 'Rooms' ? 3 : 99) : []));
  });
}
