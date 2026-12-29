// ts/test/house/docs.record.ts: house/docs against its record (docs.record.json, made when it
// agreed with the prototype's proto/house/docs.js): the house's sheets Rooms, Tiles, Doors,
// Products, Notes (from data/), row by row: each row's kind and its cells as the page shows
// them, each formula's text by its place.
// Run: npx tsx ts/test/house/docs.record.ts > ts/test/house/docs.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Cell, Sheet, Sheets } from '../../api/core/sheet';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { HouseDocs } from '../../api/house/docs';
import { story } from '../../show';
import { record } from '../record';

console.log('house/docs record');

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { sheets }: { readonly sheets: Sheets } = await import(new URL('core/sheet.js', JS).href);
const { houseDocs }: { readonly houseDocs: HouseDocs } =
  await import(new URL('house/docs.js', JS).href);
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

story('the house\'s sheets, row by row', () => {
  const mine = houseDocs.sheets(model, house, catalog);
  rec.check('the sheets', mine.map(sheet => sheet.name));
  for (const sheet of mine) sheetChecked('the house', sheet);
});

await rec.done();
