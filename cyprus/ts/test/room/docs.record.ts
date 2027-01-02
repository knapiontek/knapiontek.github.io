// ts/test/room/docs.record.ts: room/docs against its record (docs.record.json, made when it
// agreed with the prototype's proto/room/docs.js), on every room with a docs file: its sheets
// Estimate, Cut list, Notes (the house's rooms as assembled from data/, their docs files), row
// by row: each row's kind and its cells as the page shows them (a number by its column's
// digits, a text with links as its text and its links), each formula's text by its place; the
// docs file's faults.
// Run: npx tsx ts/test/room/docs.record.ts > ts/test/room/docs.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Cell, Sheet, Sheets } from '../../api/core/sheet';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { RoomDocs } from '../../api/room/docs';
import { story } from '../../show';
import { record } from '../record';

console.log('room/docs record');

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { sheets }: { readonly sheets: Sheets } = await import(new URL('core/sheet.js', JS).href);
const { roomDocs }: { readonly roomDocs: RoomDocs } =
  await import(new URL('room/docs.js', JS).href);
const rec = await record(import.meta.url);

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const DATA = new URL('data/', ROOT);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const files = await houses.readRooms(model, new URL('room/', DATA));
const house = houses.assemble(model, files, catalog);

/** a row as the page shows it: its kind, its cells (the trailing empty ones dropped) */
function shown(kind: string, cells: readonly string[]): string {
  const its = [...cells];
  while (its.length && its[its.length - 1] === '') its.pop();
  return `${kind}| ${its.join(' | ')}`;
}

/** the module's cell as the page shows it */
function ours(cell: Cell, digits: number | undefined): string {
  if (cell === undefined) return '';
  if (typeof cell === 'string') return cell;
  if (typeof cell === 'number') return sheets.shown(cell, digits);
  if ('value' in cell) return sheets.shown(cell.value, digits, cell.percent);
  if ('mark' in cell) return cell.text;
  return [cell.text, ...cell.links.map(link => `${link.text} <${link.href}>`)]
    .filter(Boolean).join(' · ');
}

/** the module's sheet: each row as the page shows it, each formula's text by its place */
function ourRows(sheet: Sheet): { readonly rows: readonly string[];
  readonly formulas: ReadonlyMap<string, string> } {
  const formulas = new Map<string, string>();
  const rows = sheet.rows.map((row, r) => shown(row.kind ?? '', row.cells.map((cell, c) => {
    if (typeof cell === 'object' && 'formula' in cell && cell.formula !== undefined) {
      formulas.set(`${sheets.letter(c)}${r + 1}`, cell.formula);
    }
    return ours(cell, sheet.columns[c]?.digits);
  })));
  return { rows, formulas };
}

/** a sheet recorded: each row as the page shows it, each formula by its place */
function sheetChecked(at: string, sheet: Sheet): void {
  const { rows, formulas } = ourRows(sheet);
  rec.check(`${at}: ${sheet.name}: its rows`, rows);
  rec.check(`${at}: ${sheet.name}: its formulas`, Object.fromEntries(formulas));
}

for (const { id, room } of house.rooms) {
  const design = files[id]?.cabinets;
  const placed = model.house.floors.flatMap(floor => floor.rooms).find(each => each.id === id);
  if (design === undefined || !placed?.files.includes('docs')) continue;
  const docs = await roomDocs.read(new URL(`room/${id}.docs.json`, DATA));
  const mine = roomDocs.sheets(room, design, docs, catalog, houses.location(model, id));
  story(`${id}: its sheets, row by row`, () => {
    rec.check(`${id}: the docs file's faults`, mine.faults);
    for (const sheet of mine.sheets) sheetChecked(id, sheet);
  });
}

await rec.done();
