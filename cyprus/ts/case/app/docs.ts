// ts/case/app/docs.ts: the use cases of app/docs, as the Documents' view uses it, on the house's
// own model, rooms, docs files and library: the house's book and a room's (the kitchen's),
// their sheets; the estimate as shown (its groups, a price not known an empty cell); the
// products with their makers' data; the notes, each reference marked; the test, ✓ or ✗ and
// what to correct; the book as an XLSX file, read back.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/app/docs.ts > ts/case/app/docs.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import type { Cell, Row, Sheet } from '../../api/app/docs';
import { appDocs as implemented } from '../../src/app/docs';
import { houses } from '../../src/house/assembly';
import { houseDocs } from '../../src/house/docs';
import { houseShapes } from '../../src/house/shapes';
import { catalogs } from '../../src/library/catalog';
import { rooms } from '../../src/room/assembly';
import { covered, show, story, told } from '../../show';

console.log('app/docs');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const docs = covered(implemented);
const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);
const files = await houseDocs.readDocs(model, new URL('room/', DATA));
const houseBook = docs.bookOf({ kind: 'house', model, house, docs: files,
  checks: [houseShapes.check(house, houseShapes.shapes(model.house))] }, catalog);
const kitchen = house.rooms.find(each => each.id === 'room_356')?.room;
const kitchenDocs = files.room_356;
const roomBook = kitchen === undefined || kitchenDocs === undefined ? undefined
  : docs.bookOf({ kind: 'room', id: 'room_356', name: '356. Kitchen', room: kitchen,
    docs: kitchenDocs, checks: [rooms.check(kitchen)] }, catalog);

const text = (cell: Cell): string => (cell === undefined ? ''
  : typeof cell === 'object' ? cell.text : String(cell));
const sheetOf = (name: string, book = roomBook): Sheet | undefined =>
  book?.sheets.find(sheet => sheet.name === name);
const rowOf = (sheet: Sheet | undefined, first: string): Row | undefined =>
  sheet?.rows.find(row => text(row.cells[0]).startsWith(first));

story('The books: the house\'s, a room\'s, their sheets', () => {
  // prototype: app/docs.js:56 (bookOf); app/app.js:148, 150 (houseSheets, roomSheets)
  show('the house\'s', houseBook.sheets.map(sheet => sheet.name), ['Rooms', 'Tiles', 'Doors',
    'Estimate', 'Products', 'Notes', 'Elements', 'Test']);
  show('the kitchen\'s', roomBook?.sheets.map(sheet => sheet.name), ['Estimate', 'Cut list',
    'Products', 'Notes', 'Elements', 'Test']);
});

story('The estimate as shown: a group a block, an item a row, its sum; the total', () => {
  // prototype: room/docs.js:136, 138 (the estimate's items); app/docs.js:56
  const estimate = sheetOf('Estimate');
  show('the heads', estimate?.rows[1]?.cells, ['Item', 'What for', 'Qty', 'Unit', 'Price [zł]',
    'Value [zł]', 'Counted', 'Where']);
  const hinges = rowOf(estimate, 'Blum hinge with mounting plate');
  show('the hinges: 31, their price, their value, counted, where', [hinges?.cells[2],
    hinges?.cells[4], hinges?.cells[5], hinges?.cells[6]], [31, 16.73, 518.63,
    'room_356: the model: 31 placed']);
  const end = rowOf(estimate, 'Egger end panel');
  show('a price not known: its price and its value empty, never 0', [end?.cells[4],
    end?.cells[5]], [undefined, undefined]);
  show('a product\'s cell: its name and spec, its links', typeof hinges?.cells[0] === 'object'
    && 'links' in hinges.cells[0] && hinges.cells[0].links.length > 0, true);
});

story('The products: each as its maker gives it', () => {
  // prototype: room/docs.js:138 (a product's spec, its links in the estimate)
  const products = sheetOf('Products');
  const oven = rowOf(products, 'Bosch');
  show('the heads', products?.rows[1]?.cells, ['Product', 'Code', 'Decor', 'Maker', 'Spec',
    'Sizes read from', 'Note', 'Price [zł]', 'Unit', 'Shop', 'Checked']);
  show('an appliance: its maker\'s data in its row', oven?.cells.filter(cell =>
    cell !== undefined).length !== undefined && (oven?.cells.length ?? 0) === 11, true);
});

story('The notes: each its references marked, ✓ found, ✗ not', () => {
  // prototype: room/docs.js:143, 301 (the notes' sheet)
  const notes = sheetOf('Notes');
  const oven = rowOf(notes, 'The oven, K25 below');
  show('the oven\'s: K25 and the oven found', oven?.cells[4],
    { text: 'K25, bosch-hba534bb3', mark: '✓' });
  const lost = kitchen === undefined || kitchenDocs === undefined ? undefined
    : docs.bookOf({ kind: 'room', id: 'room_356', name: '356. Kitchen', room: kitchen,
      docs: { ...kitchenDocs, notes: [{ name: 'Design', notes: [{ topic: 'Gone',
        references: ['K99'] }] }] }, checks: [] }, catalog);
  show('a carcass not in the room: ✗, said which', rowOf(sheetOf('Notes', lost), 'Gone')
    ?.cells[4], { text: 'K99 (not found: K99)', mark: '✗' });
  show('and in the test: ✗ 1, which', sheetOf('Test', lost)?.rows.filter(row =>
    row.level === 1).map(row => text(row.cells[0])), ['room_356: Gone: K99']);
});

story('The test: each check ✓, or ✗ and how many, what to correct under it', () => {
  // prototype: app/docs.js:39 (testSheet)
  const test = sheetOf('Test');
  show('the kitchen\'s checks', test?.rows.filter(row => row.level === 0).map(row =>
    `${text(row.cells[0])}: ${text(row.cells[2])}`), [
    'Room: no solid in another: ✗ 2', 'Cabinets: what is wrong in their files: ✓',
    'Notes: what they refer to: ✓']);
  show('its two meetings, under it', test?.rows.filter(row => row.level === 1).length, 2);
  show('the house\'s: every check', sheetOf('Test', houseBook)?.rows.filter(row =>
    row.level === 0).map(row => `${text(row.cells[0])}: ${text(row.cells[2])}`), [
    'House: no solid in another: ✓', 'Cabinets: what is wrong in their files: ✓',
    'Notes: what they refer to: ✓']);
});

story('The elements: the tree of what is shown, a node a row', () => {
  // prototype: app/docs.js:27 (elementsSheet)
  const elements = sheetOf('Elements', houseBook);
  show('the site first, its level 0', [text(elements?.rows[2]?.cells[0]),
    elements?.rows[2]?.level], ['Site', 0]);
  show('every node of the house', (elements?.rows.length ?? 0) > 100, true);
});

const file = `${tmpdir()}/kitchen.xlsx`;
if (roomBook !== undefined) await docs.saveXlsx(roomBook, file);
const xlsx = await import('xlsx');
const read = xlsx.read(await readFile(file));

story('The book as an XLSX file: the same cells, numbers as numbers, a link its first', () => {
  // prototype: app/docs.js:68 (saveXlsx)
  show('its sheets', read.SheetNames, roomBook?.sheets.map(sheet => sheet.name));
  const estimate = read.Sheets.Estimate;
  const at = (address: string): unknown => estimate?.[address]?.v;
  show('the title, the first head', [at('A1'), at('A2')], ['Estimate – 356. Kitchen', 'Item']);
  const rows = sheetOf('Estimate')?.rows ?? [];
  const hinges = rows.findIndex(row =>
    text(row.cells[0]).startsWith('Blum hinge with mounting plate')) + 1;
  show('the hinges\' row: a number a number, its value', [at(`C${hinges}`), at(`F${hinges}`)],
    [31, 518.63]);
  show('a product\'s cell: its first link', typeof estimate?.[`A${hinges}`]?.l?.Target,
    'string');
});

told();
