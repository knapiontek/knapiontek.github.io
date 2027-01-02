// ts/test/app/cabinet.record.ts: app/cabinet against its record (cabinet.record.json, made
// when it agreed with the prototype's proto/app/cabinet.js), on every room's cabinets
// (data/room/<room>.cabinets.json): the tables' rows (each cell), the materials' table (by use),
// the fronts drawn (the SVG's text), what is wrong; and the tables back as the file: the file
// as read, the same text.
// Run: npx tsx ts/test/app/cabinet.record.ts > ts/test/app/cabinet.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { CabinetTables, Rows } from '../../api/app/cabinet';
import type { Catalogs } from '../../api/library/catalog';
import type { CabinetsModule } from '../../api/room/cabinets';
import { show, story } from '../../show';
import { record } from '../record';

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const JS = new URL('js/', ROOT);
const { cabinetTables }: { readonly cabinetTables: CabinetTables } =
  await import(new URL('app/cabinet.js', JS).href);
const { cabinets }: { readonly cabinets: CabinetsModule } =
  await import(new URL('room/cabinets.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const catalog = await catalogs.open(new URL('data/library/', ROOT));
const rec = await record(import.meta.url);

const ROOMS = [
  'bathroom_15', 'bathroom_07', 'bedroom_16', 'kitchen_06', 'wardrobe_13', 'wardrobe_14',
  'wardrobe_18'
];
const TABLES: readonly (keyof Rows)[] = ['groups', 'columns', 'components', 'notes'];
/** the cells of a table, a line a row; its id left out */
const cells = (rows: readonly object[]): readonly string[] => rows.map(row =>
  Object.entries(row).filter(([key]) => key !== 'id' && key !== 'runner')
    .map(([key, value]) => `${key}=${String(value)}`).join(' '));

for (const room of ROOMS) {
  const file = await cabinets.read(new URL(`data/room/${room}.cabinets.json`, ROOT));
  story(`${room}: the tables, the materials, the fronts, what is wrong`, () => {
    const rows: Rows = cabinetTables.rowsOf(file);
    for (const table of TABLES) {
      rec.check(`${room}: ${table}: each row's cells`, cells(rows[table]));
    }
    rec.check(`${room}: the materials' table`, cabinetTables.materialsOf(file, catalog));
    const design = cabinetTables.designOf(file, rows, catalog, 2600);
    rec.check(`${room}: the fronts drawn: the SVG`, design.svg);
    rec.check(`${room}: what is wrong`, design.issues.map(each => each.text));
    show('the tables back as the file: the file as read',
      cabinets.stringify(cabinetTables.fileOf(file, rows).file) === cabinets.stringify(file), true);
  });
}

await rec.done();
