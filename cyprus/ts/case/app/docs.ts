// ts/case/app/docs.ts: the use cases of app/docs, as the Documents' view uses it, on the house's
// own model, rooms, docs files and library: the house's book and a room's (the kitchen's), a
// room with no docs file (the hall); their sheets, Elements and Test; the test, ✓ or ✗ and
// what to correct (the docs files' faults with it); the book as an XLSX file, read back: its
// formulas live.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/app/docs.ts > ts/case/app/docs.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import type { Cell, Sheet } from '../../api/core/sheet';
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
const files = await houses.readRooms(model, new URL('room/', DATA));
const house = houses.assemble(model, files, catalog);
const docsFiles = await houseDocs.readDocs(model, new URL('room/', DATA));
const houseBook = docs.bookOf({ kind: 'house', model, files, house, docs: docsFiles,
  checks: [houseShapes.check(house, houseShapes.shapes(model))] }, catalog);
const kitchen = house.rooms.find(each => each.id === 'room_356')?.room;
const design = files.room_356?.cabinets;
const kitchenDocs = docsFiles.room_356;
const roomBook = kitchen === undefined || kitchenDocs === undefined ? undefined
  : docs.bookOf({ kind: 'room', id: 'room_356', name: '356. Kitchen', room: kitchen,
    ...(design ? { design } : {}), docs: kitchenDocs, checks: [rooms.check(kitchen)] },
  catalog);
const hall = house.rooms.find(each => each.id === 'hall_1')?.room;
const hallBook = hall === undefined ? undefined : docs.bookOf({ kind: 'room', id: 'hall_1',
  name: '1. Hall', room: hall, checks: [] }, catalog);

const text = (cell: Cell): string => (cell === undefined ? ''
  : typeof cell !== 'object' ? String(cell) : 'value' in cell ? String(cell.value) : cell.text);
const sheetOf = (name: string, book = roomBook): Sheet | undefined =>
  book?.sheets.find(sheet => sheet.name === name);

story('The books: the house\'s, a room\'s, a room with no docs file', () => {
  // prototype: app/docs.js:56 (bookOf); app/app.js:148 (houseSheets, roomSheets)
  show('the house\'s', houseBook.sheets.map(sheet => sheet.name),
    ['Rooms', 'Tiles', 'Doors', 'Products', 'Notes', 'Elements', 'Test']);
  show('the kitchen\'s', roomBook?.sheets.map(sheet => sheet.name),
    ['Estimate', 'Cut list', 'Notes', 'Elements', 'Test']);
  show('the hall\'s: no docs file, Elements and Test only', hallBook?.sheets.map(sheet =>
    sheet.name), ['Elements', 'Test']);
});

story('The test: each check ✓, or ✗ and how many, what to correct under it', () => {
  // prototype: app/docs.js:39 (testSheet)
  const test = sheetOf('Test');
  show('the kitchen\'s checks', test?.rows.filter(row => row.level === 0).map(row =>
    `${text(row.cells[0])}: ${text(row.cells[2])}`), [
    'Room: no solid in another: ✗ 2', 'Cabinets: what is wrong in their files: ✓',
    'Documents: the rooms\' docs files: ✓']);
  show('what to correct under each: the two overlaps', test?.rows.filter(row =>
    row.level === 1).length, 2);
  show('the house\'s: every room\'s docs file', sheetOf('Test', houseBook)?.rows.filter(row =>
    row.level === 0).map(row => `${text(row.cells[0])}: ${text(row.cells[2])}`), [
    'House: no solid in another: ✓', 'Cabinets: what is wrong in their files: ✓',
    'Documents: the rooms\' docs files: ✓']);
});

story('The elements: the tree of what is shown, a node a row', () => {
  // prototype: app/docs.js:27 (elementsSheet)
  const elements = sheetOf('Elements', houseBook);
  show('the site first, its level 0', [text(elements?.rows[2]?.cells[0]),
    elements?.rows[2]?.level], ['Site', 0]);
  show('every node of the house', (elements?.rows.length ?? 0) > 100, true);
  show('mm as they are, no decimals added', elements?.columns[2], { width: 9, fix: 7 });
});

const file = `${tmpdir()}/kitchen.xlsx`;
if (roomBook !== undefined) await docs.saveXlsx(roomBook, file);
const xlsx = await import('xlsx');
const read = xlsx.read(await readFile(file), { cellNF: true });

story('The book as an XLSX file: the same cells, the formulas live', () => {
  // prototype: app/docs.js:68 (saveXlsx); core/sheet.js:93 (worksheet)
  show('its sheets', read.SheetNames, roomBook?.sheets.map(sheet => sheet.name));
  const estimate = read.Sheets.Estimate;
  const at = (address: string): unknown => estimate?.[address]?.v;
  show('the waste: 15%, the sheet', [at('C3'), estimate?.C3?.z, at('C4')], [0.15, '0%', 5.796]);
  const rows = sheetOf('Estimate')?.rows ?? [];
  const board = rows.findIndex(row => row.cells[1] === 'Carcass board') + 1;
  show('the carcass board\'s sheets: the formula, its value', [estimate?.[`E${board}`]?.f,
    at(`E${board}`)], ['ROUNDUP(\'Cut list\'!$G$98*(1+$C$3)/$C$4,0)', 8]);
  show('its value: the formula of its quantity and price', estimate?.[`H${board}`]?.f,
    `ROUND(E${board}*G${board},2)`);
  show('its source: the links\' texts, its first link the cell\'s', [at(`I${board}`),
    typeof estimate?.[`I${board}`]?.l?.Target],
  ['Egger: decor U708 ST9 · m-hm.pl', 'string']);
  const cut = read.Sheets['Cut list'];
  show('the cut list\'s m²: its formula', cut?.G11?.f, 'C11*E11*H11/1000000');
});

told();
