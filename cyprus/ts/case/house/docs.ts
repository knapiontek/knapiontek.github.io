// ts/case/house/docs.ts: the use cases of house/docs, as the house's Documents use it, on the
// house's own model, rooms and library: the rooms' docs files read; the house's sheets: the
// rooms and their areas against archon's (a floor summed by a formula), the tiles laid (a value
// a formula of its area and price), the inner doors as bought, the products of the library (a
// row each as bought), the notes.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/house/docs.ts > ts/case/house/docs.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Cell, Sheet } from '../../api/core/sheet';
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
const files = await docs.readDocs(model, new URL('room/', DATA));
const sheets = docs.sheets(model, house, catalog);

/** a cell as the page reads it: a text, a number counted with its formula */
function seen(cell: Cell): unknown {
  if (cell === undefined || typeof cell === 'string' || typeof cell === 'number') return cell;
  if ('value' in cell) {
    return cell.formula === undefined ? cell.value
      : `${Math.round(cell.value * 100) / 100} =${cell.formula}`;
  }
  if ('mark' in cell) return cell.text;
  return [cell.text, ...cell.links.map(link => link.text)].join(' · ');
}
const sheet = (name: string): Sheet | undefined => sheets.find(each => each.name === name);
/** a sheet's row, from 1 */
const row = (of: Sheet | undefined, at: number): readonly unknown[] =>
  (of?.rows[at - 1]?.cells ?? []).map(seen);

story('The rooms\' docs files: each room the model gives one', () => {
  // prototype: room/docs.js:109 (each room's, read as its sheets are made)
  show('the rooms', Object.keys(files).sort(), ['bathroom_07', 'bathroom_15', 'bedroom_16',
    'kitchen_06', 'wardrobe_13', 'wardrobe_14', 'wardrobe_18']);
});

story('The house\'s sheets', () => {
  // prototype: house/docs.js:96 (houseSheets)
  show('their names', sheets.map(each => each.name),
    ['Rooms', 'Tiles', 'Doors', 'Products', 'Notes']);
});

story('Rooms: a floor a block, the model\'s area against archon\'s, a sum a floor', () => {
  // prototype: house/docs.js:26 (roomsSheet)
  const rooms = sheet('Rooms');
  show('the heads, the first floor', [row(rooms, 2), row(rooms, 3)],
    [['Room', 'Model [m²]', 'Archon [m²]'], ['Ground']]);
  show('the kitchen: its number and name, its areas', row(rooms, 8), ['06. Kitchen', 29.22, 9.67]);
  show('Ground\'s sums: formulas of its rooms', row(rooms, 11),
    ['Total', '91.25 =SUM(B4:B10)', '91.22 =SUM(C4:C10)']);
});

story('Tiles: each room\'s floor, then its walls, as laid; the value its area × its price', () => {
  // prototype: house/docs.js:46 (tilesSheet)
  const tiles = sheet('Tiles');
  show('the kitchen\'s floor', row(tiles, 7).slice(1, 7), ['06. Kitchen', 'floor',
    '40 tiles: 24 whole, 16 cut', 29.22, 119.92, '3504.06 =E7*F7']);
  show('a tile with its shop\'s link', row(tiles, 7)[0],
    'Paradyż My Way Authority Graphite · abcplytki.pl');
  const total = tiles?.rows.find(each => each.kind === 'sum')?.cells.map(seen);
  show('the sums: area, value', [total?.[4], total?.[6]],
    ['230.28 =SUM(E3:E19)', '18258.72 =SUM(G3:G19)']);
});

story('Doors: each inner door, what is bought for it, its price', () => {
  // prototype: house/docs.js:70 (doorsSheet)
  const doors = sheet('Doors');
  show('the first: its label and its rooms, its floor, its product, its price', row(doors, 3),
    ['900/2070 hall 03 bathroom 07', 'Ground',
      'Porta HIDE WC 80, flush, set: leaf + concealed frame, WC lock', 1745]);
  show('its extra: no price yet, an empty cell', row(doors, 4)[3], undefined);
  show('the sum', doors?.rows.at(-1)?.cells.map(seen)[3], '17413.84 =SUM(D3:D15)');
});

story('Products: the library, a group a category, each product as bought a row', () => {
  // prototype: none (the prototype's Products: an estimate's items only)
  const products = sheet('Products');
  show('the heads', row(products, 2), ['Product', 'Code', 'Maker, decor, spec', 'Price [zł]',
    'Unit', 'Shop, checked', 'Links', 'Sizes read from', 'Note']);
  show('the categories: the library\'s groups, in capitals', products?.rows.filter(each =>
    each.kind === 'category').map(each => String(each.cells[0])),
  catalog.groups().map(group => group.toUpperCase()));
  const runners = products?.rows.filter(each =>
    String(seen(each.cells[0])).startsWith('GTV H45 PRO'));
  show('a runner in its lengths: a row each', runners?.length,
    catalog.variants('gtv-pk-pro-h45').length);
  show('its links in their own column, its name alone', [runners?.[0]?.cells[0],
    typeof runners?.[0]?.cells[6]], ['GTV H45 PRO ball runners', 'object']);
});

story('Notes: the model\'s, under its source', () => {
  // prototype: house/docs.js:92 (notesSheet)
  const notes = sheet('Notes');
  show('the source, the heads', [row(notes, 1), row(notes, 2)], [[model.house.source],
    ['Notes']]);
  show('a note a row', (notes?.rows.length ?? 0) - 2, model.house.notes.length);
});

told();
