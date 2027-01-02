// ts/case/room/docs.ts: the use cases of room/docs, as the Documents use it, on the house's own
// rooms, as assembled from data/: wardrobe 3 (two runs of carcasses, drawers of board on ball
// runners, their inset fronts) and the kitchen (fronts by what they do, the worktop's cut-outs,
// notes with an appliance's links). Its docs file read; the Cut list (a block a kind or a board, a
// row the same parts, its sums); the Estimate (the parameters, a quantity counted: its value and
// its formula from the same terms, a value, the sums, the reserve, the total); the Notes (lettered,
// numbered, each on its own: nothing refers to them); a docs file naming what the room has not: its
// faults; the check.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/room/docs.ts > ts/case/room/docs.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Cell, Row, Sheet } from '../../api/core/sheet';
import type { DocsFile } from '../../api/room/docs';
import { houses } from '../../src/house/assembly';
import { catalogs } from '../../src/library/catalog';
import { roomDocs as implemented } from '../../src/room/docs';
import { covered, show, story, told } from '../../show';

console.log('room/docs');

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

/** a room's sheets, as the Documents make them */
async function sheetsOf(id: string): Promise<{ readonly file: DocsFile;
  readonly sheets: readonly Sheet[]; readonly faults: readonly string[] }> {
  const room = house.rooms.find(each => each.id === id)?.room;
  const design = files[id]?.cabinets;
  const file = await docs.read(new URL(`room/${id}.docs.json`, DATA));
  if (room === undefined || design === undefined) throw new Error(`${id}: no cabinets`);
  const location = model.house.floors.flatMap(floor => floor.rooms)
    .find(each => each.id === id)?.location ?? id;
  return { file, ...docs.sheets(room, design, file, catalog, location) };
}
const wardrobe = await sheetsOf('wardrobe_13');
const misread = await docs.read(new URL('room/wardrobe_13.cabinets.json', DATA))
  .then(() => 'read', () => 'throws');
const kitchen = await sheetsOf('kitchen_06');

/** a cell as the page reads it: a text, a number counted with its formula */
function seen(cell: Cell): unknown {
  if (cell === undefined || typeof cell === 'string' || typeof cell === 'number') return cell;
  if ('value' in cell) {
    return cell.formula === undefined ? Math.round(cell.value * 1e6) / 1e6
      : `${Math.round(cell.value * 1e6) / 1e6} =${cell.formula}`;
  }
  if ('mark' in cell) return cell.text;
  return [cell.text, ...cell.links.map(link => link.text)].filter(Boolean).join(' · ');
}
const sheet = (of: typeof wardrobe, name: string): Sheet | undefined =>
  of.sheets.find(each => each.name === name);
/** a sheet's row, from 1 */
const row = (of: Sheet | undefined, at: number): readonly unknown[] =>
  (of?.rows[at - 1]?.cells ?? []).map(seen);
const rowOf = (of: Sheet | undefined, first: (cells: readonly Cell[]) => boolean):
  Row | undefined => of?.rows.find(each => first(each.cells));

story('The docs file read: its format, its version, every field of its kind', () => {
  // prototype: room/docs.js:109 (readFormat … 'docs')
  show('wardrobe 3\'s: its blocks, its categories, its sections of notes',
    [wardrobe.file.blocks.map(block => block.code), wardrobe.file.categories.length,
      wardrobe.file.notes.length], [['KO', 'SZ', 'FR', 'PL', 'CO'], 3, 2]);
  show('a quantity counted: the file\'s terms',
    wardrobe.file.categories[0]?.items[0]?.quantity,
    { of: ['carcass.m2'], allowance: 'waste', per: 'sheet', up: 0 });
  show('its faults: none', wardrobe.faults, []);
});

story('The Cut list: the title, the file\'s note, the legend; a block a kind or a board', () => {
  // prototype: room/docs.js:73 (cutListSheet); 154 (cutoutLegend)
  const cut = sheet(wardrobe, 'Cut list');
  show('the sheets', wardrobe.sheets.map(each => each.name), ['Estimate', 'Cut list', 'Notes']);
  show('its title', row(cut, 1), ['Cut list – walk-in wardrobe 3 (sizes in mm)']);
  show('the legend: the labels, the notation (no cut-outs here)', [row(cut, 4)[0], row(cut, 5)[0]],
    ['Label', 'Notation']);
  show('the kitchen\'s legend: its cut-outs, the sink\'s first', sheet(kitchen, 'Cut list')?.rows
    .slice(3, 7).map(each => each.cells[0]), ['Label', 'CS', 'CH', 'Notation']);
  show('a block: its title (the file\'s), the heads', [row(cut, 7), row(cut, 8)],
    [['CARCASSES – every part of White melamine chipboard 18 mm 18: cut + banding on the edges'
      + ' seen'], ['Label', 'Part', 'Length [mm]', 'Edge', 'Width [mm]', 'Edge', 'm²', 'Qty',
      'Banding [m]', 'Cuts [m]', 'Cut-outs', 'Where']]);
});

story('A row: its label (the block, the room\'s location, the row), the same parts, the longer'
  + ' side first, its edges along each, its sums', () => {
  // prototype: room/docs.js:53 (cutList); 164 (edgeCounts); 172 (longFirst); 173 (sortRows)
  const cut = sheet(wardrobe, 'Cut list');
  show('KO-13-01: 2 shelves 762 × 377, one edge banded along the length: m², banding, cuts',
    row(cut, 9).slice(0, 10), ['KO-13-01', 'Adjustable shelf', 762, 1, 377, 0,
      '0.574548 =C9*E9*H9/1000000', 2, '1.524 =762*H9/1000', '2.278 =(C9+E9)*H9/1000']);
  show('a side lying the other way: turned, its edge along its width', row(cut, 47).slice(0, 6),
    ['SZ-13-10', 'Drawer side', 264, 0, 250, 1]);
  show('where they stand: a carcass, ×2 for two there', row(cut, 27)[11], 'P3U ×2');
  show('the block\'s sums: formulas of its rows', row(cut, 34).slice(6, 10),
    ['19.72184 =SUM(G9:G33)', '67 =SUM(H9:H33)', '55.24 =SUM(I9:I33)',
      '79.059 =SUM(J9:J33)']);
  show('the drawers\' inset fronts: the opening less 2 all round, banded all round',
    rowOf(cut, cells => cells[0] === 'FR-13-01')?.cells.slice(0, 6).map(seen),
    ['FR-13-01', 'drawer front', 760, 2, 296, 2]);
  show('backs: not banded, cut', rowOf(cut, cells => cells[0] === 'PL-13-01')?.cells.slice(8, 10)
    .map(seen), [undefined, '2.496 =(C59+E59)*H59/1000']);
  const fronts = sheet(kitchen, 'Cut list');
  show('the kitchen\'s fronts: by what they do (the file\'s names), width × height',
    rowOf(fronts, cells => cells[0] === 'FR-06-08')?.cells.slice(0, 6).map(seen),
    ['FR-06-08', 'door, drawers behind it', 594, 2, 517, 2]);
  show('a worktop\'s cut-outs: a line each, its corner from the left end and the back',
    rowOf(fronts, cells => cells[0] === 'BL-06-01')?.cells[10],
    'CH\u00a0560×490\u00a0@\u00a0429x54\nCS\u00a0680×420\u00a0@\u00a01805x110');
});

story('The Estimate: the parameters, a category a row, a thing a row', () => {
  // prototype: core/estimate.js:45 (estimate); room/docs.js:315 (estimate({ … }))
  const estimate = sheet(wardrobe, 'Estimate');
  show('the waste and the sheet: the cells the formulas refer to ($C$3, $C$4)',
    [row(estimate, 3), row(estimate, 4)], [['Board waste allowance', undefined, 0.15],
      ['Board sheet 2800×2070 [m²]', undefined, 5.796]]);
  show('a category: its sum', row(estimate, 7), [undefined, 'Boards', undefined, undefined,
    undefined, undefined, undefined, '1578.08 =SUM(H8:H10)']);
  show('a thing: its number, name, spec, use, how many, unit, price, value', row(estimate, 8)
    .slice(0, 8), [1, 'Carcass board', 'White melamine chipboard 18 mm 18, sheet 2800 × 2070',
    'sides, bottoms, tops, shelves; + 15% waste',
    '4 =ROUNDUP(\'Cut list\'!$G$34*(1+$C$3)/$C$4,0)', 'sheet', 220.13,
    '880.52 =ROUND(E8*G8,2)']);
  show('its shops\' links', row(estimate, 8)[8], 'castorama.pl');
});

story('A quantity counted: its value and its formula from the same terms', () => {
  // prototype: room/docs.js:267 (evalQty); 310 (toExcel)
  const estimate = sheet(wardrobe, 'Estimate');
  const quantity = (id: number): unknown => row(estimate, id)[4];
  show('the cuts of four blocks: the Cut list\'s sums', quantity(12),
    '168.9842 =\'Cut list\'!$J$34+\'Cut list\'!$J$48+\'Cut list\'!$J$65+\'Cut list\'!$J$55');
  show('their banding + 10%', quantity(13), '120.1244 =(\'Cut list\'!$I$34+\'Cut list\'!$I$48'
    + '+\'Cut list\'!$I$55)*(1+0.1)');
  show('the runners of each length (the drawers of board)', [quantity(15), quantity(16)],
    ['6 =6', '8 =8']);
  show('shelf pins in packs of 100', quantity(19), '1 =ROUNDUP(16/100,0)');
  show('confirmats: 16 a carcass, in packs of 1000', quantity(20),
    '1 =ROUNDUP(12*16/1000,0)');
  show('brackets: 2 a carcass, as counted', quantity(21), '24 =12*2');
  show('a number given: no formula (the kitchen\'s connecting screws)',
    rowOf(sheet(kitchen, 'Estimate'), cells => cells[1] === 'Connecting screws')?.cells[4],
    { value: 1 });
});

story('The sums: furniture, appliances, the reserve, the total; what is not included', () => {
  // prototype: core/estimate.js:76 (totals, reserve, grand)
  const estimate = sheet(wardrobe, 'Estimate');
  show('the furniture: its categories; no appliances', [row(estimate, 24)[7],
    row(estimate, 25)[7]], ['4071.98 =H7+H11+H14', '0 =0']);
  show('the reserve: 5% of the furniture', row(estimate, 26).slice(6, 8),
    [0.05, '203.6 =ROUND(H24*G26,2)']);
  show('the total', row(estimate, 27).slice(1, 8), ['TOTAL GROSS', undefined, undefined,
    undefined, undefined, undefined, '4275.58 =H24+H25+H26']);
  show('then what is not included, the way to the notes', [row(estimate, 30), row(estimate, 31)],
    [[undefined, '• Labour, transport.'], [undefined,
      '• Questions and assumptions: see the sheet Notes.']]);
});

story('The Notes: a section lettered, a note numbered on through them', () => {
  // prototype: room/docs.js:301 (notes)
  const notes = sheet(wardrobe, 'Notes');
  show('the heads', row(notes, 3), ['No.', 'Topic', 'Description', 'Assumed in the estimate',
    'To decide']);
  show('the sections', notes?.rows.filter(each => each.kind === 'category')
    .map(each => each.cells[0]), ['A. CONSTRUCTION', 'B. PRICES AND SCOPE']);
  show('the first of B: number 7', row(notes, 12).slice(0, 2), ['7', 'The board']);
  show('nothing in the Estimate refers to a note', sheet(wardrobe, 'Estimate')?.rows.some(each =>
    each.cells.some(cell => typeof cell === 'object' && 'links' in cell
      && cell.links.some(link => link.text.startsWith('see note')))), false);
  const oven = rowOf(sheet(kitchen, 'Notes'), cells => cells[0] === '1')?.cells[2];
  show('the kitchen\'s oven: its own links, with the text',
    typeof oven === 'object' && 'links' in oven ? oven.links.length : 0, 3);
});

story('A docs file naming what the room has not: a fault each, the sheets still made', () => {
  // prototype: room/docs.js:243 (placeholder: NaN where there is none)
  const room = house.rooms.find(each => each.id === 'wardrobe_13')?.room;
  const design = files.wardrobe_13?.cabinets;
  if (room === undefined || design === undefined) return;
  const [first] = wardrobe.file.categories;
  const wrong: DocsFile = { ...wardrobe.file,
    blocks: [...wardrobe.file.blocks, { id: 'shelves', code: 'XX', title: 'SHELVES' }],
    categories: first === undefined ? [] : [{ ...first, items: [{ id: 'pins', product:
      'shelf-pins-5-zinc', quantity: { of: ['count.placed.shelfPin', 'rate.pinsPerShelf'] } }] }]
  };
  const made = docs.sheets(room, design, wrong, catalog, '13');
  show('its faults', made.faults, ['blocks: shelves: not a kind of part, nor a use of the design',
    'Boards: pins: rate.pinsPerShelf: not a source of the room']);
  show('the quantity not counted: NaN, its formula NA()', row(made.sheets[0], 8)[4],
    'NaN =16+NA()');
  show('a file of another format read as a docs file', misread, 'throws');
});

story('The check of the rooms\' docs files: each fault, its room', () => {
  // prototype: app/app.js:151 (a fault of the docs file: thrown, a check)
  show('wardrobe 3, the kitchen: none', docs.check([{ id: 'wardrobe_13',
    faults: wardrobe.faults }, { id: 'kitchen_06', faults: kitchen.faults }]).items, []);
  show('a room\'s fault, with its room', docs.check([{ id: 'wardrobe_13',
    faults: ['Boards: pins: rate.pinsPerShelf: not a source of the room'] }]).items,
  ['wardrobe_13: Boards: pins: rate.pinsPerShelf: not a source of the room']);
});

told();
