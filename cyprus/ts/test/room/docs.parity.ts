// ts/test/room/docs.parity.ts: room/docs against the prototype, on every room with a docs
// file: the module's sheets Estimate, Cut list, Notes (the house's rooms as assembled from
// data/, their docs files) against the prototype's (proto/room/docs.js docsOf, from its rooms
// and its docs files), row by row: each row's kind and its cells as the page shows them: a
// number by its column's digits, a formula by its value (the prototype's evaluator), a text with
// links as its text and its links; empty: ''. The prototype's references to its notes left
// out (its 'see note N' links, a note's '(see 13)', the Notes' line on them): the module's
// notes stand on their own, nothing refers to them. A row not the same: ✗, both shown. Then
// each formula's text where the two write it otherwise (the same value, another shape: listed,
// no ✗). The prototype is only read.
// Run: npx tsx ts/test/room/docs.parity.ts > ts/test/room/docs.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Cell, Sheet, Sheets } from '../../api/core/sheet';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { RoomDocs } from '../../api/room/docs';
import { show, story } from '../../show';

console.log('room/docs parity');

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { roomDocs }: { readonly roomDocs: RoomDocs } =
  await import(new URL('room/docs.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { sheets }: { readonly sheets: Sheets } = await import(new URL('core/sheet.js', JS).href);

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };
/** what the prototype's modules give, as they give them */
interface PrototypeHouse {
  assembleHouse(catalog: unknown): Promise<{ readonly rooms: PrototypeRecord;
    readonly laid: readonly PrototypeRecord[] }>;
}
interface PrototypeCatalog {
  openCatalog(): Promise<unknown>;
}
interface PrototypeDocs {
  docsOf(o: { readonly cabinets: unknown; readonly file: unknown; readonly docs: unknown;
    readonly catalog: unknown; readonly laid: readonly unknown[] }): { readonly sheets: unknown };
}
interface PrototypeSheet {
  evaluator(book: { readonly sheets: unknown }): (sheet: unknown, column: number, row: number) =>
    number;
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
const prototypeDocs: PrototypeDocs = await import(new URL('room/docs.js', PROTO).href);
const prototypeSheet: PrototypeSheet = await import(new URL('core/sheet.js', PROTO).href);
const theirCatalog = await prototypeLibrary.openCatalog();
const theirs = await prototypeHouse.assembleHouse(theirCatalog);

const DATA = new URL('data/', ROOT);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const files = await houses.readRooms(model, new URL('room/', DATA));
const house = houses.assemble(model, files, catalog);

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const records = (value: unknown): readonly PrototypeRecord[] =>
  (Array.isArray(value) ? value.filter(isRecord) : []);
const numberOf = (value: unknown): number | undefined =>
  (typeof value === 'number' ? value : undefined);

/** a link as both are compared: its text, where it goes */
const linkText = (link: PrototypeRecord): string => `${String(link.text)} <${String(link.href)}>`;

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

/** the prototype's sheet: each row as the page shows it, each formula's text by its place */
function theirRows(sheet: PrototypeRecord, value: (column: number, row: number) => number):
  { readonly rows: readonly string[]; readonly formulas: ReadonlyMap<string, string> } {
  const columns = records(sheet.cols);
  const formulas = new Map<string, string>();
  const rows = records(sheet.rows).filter(row => !(Array.isArray(row.cells)
    && String(row.cells[0]).startsWith('The estimate\'s items refer here'))).map((row, r) => {
    const cells = Array.isArray(row.cells) ? row.cells : [];
    return shown(row.kind === 'cat' ? 'category' : String(row.kind ?? ''),
      cells.map((cell: unknown, c: number): string => {
        const digits = numberOf(isRecord(cell) ? cell.digits : undefined)
          ?? numberOf(columns[c]?.digits);
        if (cell === null || cell === undefined) return '';
        if (typeof cell === 'string') return cell;
        if (typeof cell === 'number') return sheets.shown(cell, digits);
        if (!isRecord(cell)) return String(cell);
        if (typeof cell.text === 'string' && Array.isArray(cell.links)) {
          return [cell.text.replace(/ \(see \d+\)/g, ''), ...records(cell.links)
            .filter(link => !String(link.text).startsWith('see note')).map(linkText)]
            .filter(Boolean).join(' · ');
        }
        const percent = cell.pct === true;
        if (typeof cell.f === 'string') {
          formulas.set(`${sheets.letter(c)}${r + 1}`, cell.f);
          return sheets.shown(value(c, r + 1), digits, percent);
        }
        if ('v' in cell) return sheets.shown(Number(cell.v), digits, percent);
        if (typeof cell.mark === 'string') return String(cell.text);
        if (typeof cell.href === 'string') return linkText(cell);
        return [String(cell.text ?? ''), ...records(cell.links)
          .filter(link => !String(link.text).startsWith('see note')).map(linkText)]
          .filter(Boolean).join(' · ');
      }));
  });
  return { rows, formulas };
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

for (const { id, room } of house.rooms) {
  const design = files[id]?.cabinets;
  const placed = model.house.floors.flatMap(floor => floor.rooms).find(each => each.id === id);
  if (design === undefined || !placed?.files.includes('docs')) continue;
  const docs = await roomDocs.read(new URL(`room/${id}.docs.json`, DATA));
  const mine = roomDocs.sheets(room, design, docs, catalog);
  const assembled = theirs.rooms[id];
  const theirDocs = JSON.parse(await readFile(new URL(`room/${id}.docs.json`, PROTO), 'utf8'));
  const book = prototypeDocs.docsOf({ cabinets: isRecord(assembled) ? assembled.cabinets : {},
    file: isRecord(assembled) && isRecord(assembled.files) ? assembled.files.cabinets : {},
    docs: theirDocs, catalog: theirCatalog, laid: theirs.laid.filter(each => each.room === id) });
  const value = prototypeSheet.evaluator({ sheets: book.sheets });
  story(`${id}: its sheets as the prototype's, row by row`, () => {
    show('the docs file\'s faults', mine.faults, []);
    for (const their of records(book.sheets)) {
      const sheet = mine.sheets.find(each => each.name === their.name);
      const name = String(their.name);
      if (sheet === undefined) {
        show(`${name}: in the module's`, false, true);
        continue;
      }
      const theirsShown = theirRows(their, (column, row) => value(their, column, row));
      const oursShown = ourRows(sheet);
      const count = Math.max(theirsShown.rows.length, oursShown.rows.length);
      let same = 0;
      for (let r = 0; r < count; r++) {
        const a = oursShown.rows[r] ?? '(none)';
        const b = theirsShown.rows[r] ?? '(none)';
        if (a === b) same++;
        else show(`${name} row ${r + 1}`, a, b);
      }
      show(`${name}: rows the same`, `${same} of ${count}`, `${count} of ${count}`);
      const shapes = [...oursShown.formulas].filter(([at, formula]) =>
        theirsShown.formulas.has(at) && theirsShown.formulas.get(at) !== formula);
      for (const [at, formula] of shapes) {
        console.log(`  ${name} ${at}: =${formula}  (the prototype's =${
          theirsShown.formulas.get(at) ?? ''})`);
      }
    }
  });
}
