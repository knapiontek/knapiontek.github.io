// ts/test/app/cabinet.parity.ts: app/cabinet against the prototype, on every room's cabinets:
// the module's of data/room/<room>.cabinets.json, the prototype's (proto/app/cabinet.js) of its
// room/<room>.cabinets.json. Compared: the tables' rows (each cell; a group's offset its
// carcasses' back from the wall), the materials' table (by use: the files give them in another
// order; a worktop's length the library's, the prototype's none), the fronts drawn (the SVG's
// text), what is wrong. And the tables back as the file: the file as read, the same text.
// The prototype is only read.
// Run: npx tsx ts/test/app/cabinet.parity.ts > ts/test/app/cabinet.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { CabinetTables, Rows } from '../../api/app/cabinet';
import type { Catalogs } from '../../api/library/catalog';
import type { CabinetsModule } from '../../api/room/cabinets';
import { show, story } from '../../show';

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const JS = new URL('js/', ROOT);
const PROTO = new URL('proto/', ROOT);
const { cabinetTables }: { readonly cabinetTables: CabinetTables } =
  await import(new URL('app/cabinet.js', JS).href);
const { cabinets }: { readonly cabinets: CabinetsModule } =
  await import(new URL('room/cabinets.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);

/** what the prototype gives */
type PrototypeRecord = { readonly [field: string]: unknown };
const prototype: {
  rowsOf(file: unknown): { readonly [table: string]: readonly PrototypeRecord[] };
  designOf(base: unknown, rows: unknown, catalog: unknown): PrototypeRecord;
  materialsOf(file: unknown, catalog: unknown): readonly PrototypeRecord[];
} = await import(new URL('app/cabinet.js', PROTO).href);
const prototypeCabinets: { readCabinets(id: string): Promise<unknown> } =
  await import(new URL('room/cabinets.js', PROTO).href);
const prototypeLibrary: { openCatalog(): Promise<unknown> } =
  await import(new URL('library/catalog.js', PROTO).href);
const theirCatalog = await prototypeLibrary.openCatalog();
const catalog = await catalogs.open(new URL('data/library/', ROOT));

const ROOMS = [
  'bathroom_5', 'bathroom_7', 'bedroom_6', 'room_356', 'wardrobe_3', 'wardrobe_4', 'wardrobe_8'
];
const TABLES: readonly (keyof Rows)[] = ['groups', 'columns', 'components', 'notes'];
/** the cells of a table, a line a row; its id left out */
const cells = (rows: readonly object[]): readonly string[] => rows.map(row =>
  Object.entries(row).filter(([key]) => key !== 'id' && key !== 'runner')
    .map(([key, value]) => `${key}=${String(value)}`).join(' '));
const warningsOf = (value: unknown): readonly string[] =>
  (Array.isArray(value) ? value.map(String) : []);

for (const room of ROOMS) {
  const file = await cabinets.read(new URL(`data/room/${room}.cabinets.json`, ROOT));
  const theirFile = await prototypeCabinets.readCabinets(room);
  story(`${room}: the tables, the materials, the fronts, what is wrong`, () => {
    const rows: Rows = cabinetTables.rowsOf(file);
    const their = prototype.rowsOf(theirFile);
    for (const table of TABLES) {
      show(`${table}: each row's cells`, cells(rows[table]), cells(their[table] ?? []));
    }
    /* by use (the files' uses in another order); a size's length where the library gives it */
    const theirs = new Map(prototype.materialsOf(theirFile, theirCatalog).map(each =>
      [String(each.use), each]));
    show('the materials\' table: each use as the prototype\'s', cabinetTables.materialsOf(file,
      catalog).filter(each => {
      const their = theirs.get(each.use);
      const size = String(their?.size ?? '');
      return !their || their.key !== each.key || their.name !== each.name
        || their.color !== each.color || their.lacquered !== each.lacquered
        || (size !== each.size && !(size.startsWith('?') && each.size.endsWith(size.slice(1))));
    }).map(each => each.use), []);
    const design = cabinetTables.designOf(file, rows, catalog, 2600);
    const theirDesign = prototype.designOf(theirFile, their, theirCatalog);
    show('the fronts drawn: the same SVG', design.svg === theirDesign.svg, true);
    show('what is wrong', design.issues.map(each => each.text),
      warningsOf(theirDesign.warnings));
    show('the tables back as the file: the file as read',
      cabinets.stringify(cabinetTables.fileOf(file, rows).file) === cabinets.stringify(file), true);
  });
}
