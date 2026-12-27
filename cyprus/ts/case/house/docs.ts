// ts/case/house/docs.ts: the use cases of house/docs, as the house's Documents use it, on the
// house's own model, rooms and library: the rooms and their areas against archon's, a floor
// summed; the tiles laid with their prices and sums; the inner doors as bought; the notes.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/house/docs.ts > ts/case/house/docs.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Cell, Row, Sheet } from '../../api/core/sheet';
import { houses } from '../../src/house/assembly';
import { houseDocs as implemented } from '../../src/house/docs';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, told } from '../../show';

console.log('house/docs');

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
const sheets = docs.sheets(model, house, catalog);
const sheet = (name: string): Sheet | undefined => sheets.find(each => each.name === name);
/** a sheet's rows of a kind (none: its plain rows) */
const rowsOf = (name: string, kind?: Row['kind']): readonly Row[] =>
  sheet(name)?.rows.filter(row => row.kind === kind) ?? [];
const text = (cell: Cell): string => (cell === undefined ? '' : typeof cell === 'object'
  ? ('text' in cell ? cell.text : 'formula' in cell ? `=${cell.formula}` : String(cell.value))
  : String(cell));
const line = (row: Row | undefined): string => (row ? row.cells.map(text).join(' | ') : 'none');

story('The house\'s sheets', () => {
  // prototype: house/docs.js:107 (houseSheets)
  show('Rooms, Tiles, Doors, Notes', sheets.map(each => each.name),
    ['Rooms', 'Tiles', 'Doors', 'Notes']);
});

story('The rooms: a floor a block, the model\'s area against archon\'s, summed', () => {
  // prototype: house/docs.js:24 (roomsSheet)
  show('the floors', rowsOf('Rooms', 'category').map(line), ['Ground', 'Upper']);
  const kitchen = rowsOf('Rooms').find(row => row.cells[0] === '356. Room');
  show('a room: its number and name, the model\'s area (its rectangles), archon\'s',
    line(kitchen), '356. Room | 50.74 | 50.55');
  show('a floor\'s sum: its rooms\' rows', rowsOf('Rooms', 'sum').map(line),
    ['Total | =SUM(B4:B8) | =SUM(C4:C8)', 'Total | =SUM(B11:B18) | =SUM(C11:C18)']);
});

story('The tiles as laid: each room\'s floor and walls, the area, its price, the value', () => {
  // prototype: house/docs.js:47 (tilesSheet)
  const rows = rowsOf('Tiles').filter(row => row.cells.length > 4);
  const by = (start: string): number => rows.filter(row => text(row.cells[0]).startsWith(start))
    .length;
  show('every floor and wall tiled (15): graphite, grey (the bathrooms), oak (Upper\'s rooms)',
    [by('Paradyż My Way Authority Graphite'), by('Paradyż My Way Authority Grey'),
      by('Atlas Concorde Log Icon Oak')], [5, 3, 7]);
  show('the kitchen\'s floor', line(rows.find(row => row.cells[1] === '356. Room')),
    'Paradyż My Way Authority Graphite | 356. Room | floor | 76 tiles: 43 whole, 33 cut | 50.77'
    + ' | 119.92 | =E5*F5');
  show('each: its product with its shop\'s link, how many tiles (whole, cut), its area, its price'
    + ' to change, its value', rows.every(row => {
    const [name, , , laid, area, price, value] = row.cells;
    return typeof name === 'object' && 'links' in name && name.links.length > 0
      && /tiles: \d+ whole, \d+ cut$/.test(String(laid)) && typeof area === 'number' && area > 0
      && (price === undefined ? value === undefined : typeof price === 'object'
        && 'input' in price && typeof value === 'object' && 'formula' in value);
  }), true);
  show('a price not known (the oak\'s): its price and its value empty, never 0',
    line(rows.find(row => row.cells[1] === '2. Bedroom')),
    'Atlas Concorde Log Icon Oak Forest 300×1200 mm | 2. Bedroom | floor | 110 tiles: 48 whole,'
    + ' 62 cut | 28.91 |  | ');
  show('a price: the product\'s, a m²', rows.some(row => {
    const price = row.cells[5];
    return typeof price === 'object' && 'value' in price && price.value === 119.92;
  }), true);
  show('the sums: the area, the value', line(rowsOf('Tiles', 'sum')[0]),
    'Total |  |  |  | =SUM(E3:E17) |  | =SUM(G3:G17)');
});

story('The inner doors as bought: each its product and its extras, its floor, its price', () => {
  // prototype: house/docs.js:73 (doorsSheet)
  const rows = rowsOf('Doors');
  show('a WC door: its set (its price), its handle (no price known), on Ground', rows.filter(row =>
    String(row.cells[0]).endsWith('hall 3 bathroom 7')).map(line), [
    '900/2070 hall 3 bathroom 7 | Ground | Porta HIDE WC 80, flush, set: leaf + concealed frame,'
      + ' WC lock | 1745',
    '900/2070 hall 3 bathroom 7 | Ground | WC handle with rosette, in the fittings\' colour | ']);
  show('every door its product: eleven doors, two with a WC handle',
    [rows.length, rows.filter(row => String(row.cells[2]).startsWith('WC handle')).length],
    [13, 2]);
  show('a door\'s price to change: every set\'s', rows.filter(row =>
    String(row.cells[2]).startsWith('Porta')).every(row => {
    const price = row.cells[3];
    return typeof price === 'object' && 'input' in price;
  }), true);
  show('their sum', line(rowsOf('Doors', 'sum')[0]), 'Total |  |  | =SUM(D3:D15)');
});

story('The notes under their source', () => {
  // prototype: house/docs.js:103 (notesSheet)
  const notes = sheet('Notes');
  show('the source the title', String(notes?.rows[0]?.cells[0]).startsWith(
    'Geometry from the archon.pl plans'), true);
  show('a note a row', notes?.rows.length, 2 + model.house.notes.length);
});

told();
