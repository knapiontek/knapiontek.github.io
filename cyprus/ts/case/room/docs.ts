// ts/case/room/docs.ts: the use cases of room/docs, as a room's Documents use it, on a
// small room written here: a bathroom 2400 × 2000, the vanity of bathroom 5 (its cabinets file:
// two drawers under two basins and their taps, a top) against its right wall, a mirror over it,
// two downlights; its cut list (a block for each kind or board, the same pieces together, where
// each stands), every product in it counted, its estimate (from its docs file, as bathroom 5's),
// its notes checked; a carcass more, its pieces, its drawer, its screws more.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/room/docs.ts > ts/case/room/docs.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Rect } from '../../api/core/geometry';
import type { CabinetsFile } from '../../api/room/cabinets';
import type { RoomShell, SceneFile } from '../../api/room/assembly';
import type { CutBlock, DocsFile, Estimate, EstimateItem } from '../../api/room/docs';
import { catalogs } from '../../src/library/catalog';
import { rooms } from '../../src/room/assembly';
import { cabinets } from '../../src/room/cabinets';
import { roomDocs as implemented } from '../../src/room/docs';
import { covered, show, story, told } from '../../show';

console.log('room/docs');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const vanity = await cabinets.read(new URL('room/bathroom_5.cabinets.json', DATA));
const docs = covered(implemented);

const rect = (x: readonly [number, number], y: readonly [number, number]): Rect =>
  ({ x: [x[0], x[1]], y: [y[0], y[1]] });
/** a bathroom 2400 × 2000, 2600 high, no slope, no door */
const SHELL: RoomShell = {
  id: 'bath_1', floor: [rect([0, 2400], [0, 2000])], ceilingHeight: 2600, slopes: [],
  walls: [
    { along: 'x', at: 0, inward: 1, from: 0, to: 2400, openings: [] },
    { along: 'y', at: 2400, inward: -1, from: 0, to: 2000, openings: [] },
    { along: 'x', at: 2000, inward: -1, from: 0, to: 2400, openings: [] },
    { along: 'y', at: 0, inward: 1, from: 0, to: 2000, openings: [] }
  ],
  doorways: []
};
/** the vanity against the right wall, its fronts west; the mirror over it; two downlights */
const SCENE: SceneFile = {
  metal: 'nickel',
  cabinets: [{ group: 1, offset: [2400, 1800], front: 'W' }],
  fixtures: [{ id: 'mirror', product: 'mirror-led-600x800', offset: [2400, 1000, 1300],
    front: 'W', layer: 'mirror' }],
  lamps: [
    { id: 'downlight1', product: 'downlight-gu10-70', offset: [800, 1000] },
    { id: 'downlight2', product: 'downlight-gu10-70', offset: [1600, 1000] }
  ]
};
const room = rooms.assemble(SHELL, SCENE, vanity, catalog);
const blocks = docs.cutList(room);
const products = docs.products(room);
const DOCS: DocsFile = await docs.read(new URL('room/bathroom_5.docs.json', DATA));
const priced = docs.estimate(room, DOCS, catalog);
const item = (key: string, from: Estimate = priced): EstimateItem | undefined =>
  from.categories.flatMap(category => category.items).find(each => each.product.key === key);
const block = (id: string, from: readonly CutBlock[] = blocks): CutBlock | undefined =>
  from.find(each => each.id === id);

story('The cut list: a block for each kind or board, its code, its sums', () => {
  // prototype: room/docs.js:53 (cutList), 181 (blockRows), 197 (blockTotals)
  show('the blocks: fronts, the carcasses\' board, the drawers\', the top',
    blocks.map(each => `${each.code} ${each.id}`),
    ['FR fronts', 'KO carcass', 'SZ drawerBox', 'BL worktops']);
  show('the carcasses: their board, pieces, m², banding m, cutting m',
    [block('carcass')?.board, block('carcass')?.count, block('carcass')?.area,
      block('carcass')?.banding, block('carcass')?.cutting],
    ['egger-h1180-st37', 10, 1.745, 4.724, 9.35]);
});

story('A row: the same pieces together, the longer side first, where each stands', () => {
  // prototype: room/docs.js:53 (cutList), 172 (longFirst, sortRows)
  const side = block('carcass')?.rows.find(row => row.name === 'Side');
  show('the sides: 450 × 418, four, two in each carcass', [side?.size, side?.count, side?.where],
    [[450, 418], 4, ['V1 ×2', 'V2 ×2']]);
  show('their finished edge: one, along the width', side?.edges.map(edge =>
    [edge.side, edge.length, edge.along]), [['front', 418, 1]]);
  const front = block('fronts')?.rows[0];
  show('a front: by what it does, width × height', [front?.name, front?.size, front?.count],
    ['drawer', [796, 414], 2]);
  const top = block('worktops')?.rows[0];
  show('the top: each basin\'s two holes, its drain\'s Ø60 and its tap\'s Ø35',
    top?.cutouts.map(cutout => [cutout.on, cutout.size[0]]),
    [[[400, 300], 60], [[400, 95], 35], [[1200, 300], 60], [[1200, 95], 35]]);
});

story('Every product in the room counted, where each stands', () => {
  // prototype: room/docs.js:245 (placeholder: {nodes:…}, {n:…})
  show('by their keys: the drawers, the basins, the lamps, the taps, the mirror',
    products.map(used => `${used.product.key} ${used.count}`), [
      'blum-tandembox-antaro-d-400 2', 'catalano-green-lux-60x40 2', 'downlight-gu10-70 2',
      'hansgrohe-tecturis-e-110 2', 'mirror-led-600x800 1'
    ]);
  show('where: their nodes', products.find(used => used.product.key === 'downlight-gu10-70')
    ?.where, ['downlight1', 'downlight2']);
});

story('A carcass more: its pieces, its front, its drawer follow', () => {
  // prototype: room/docs.js:118 (docsOf, from the cabinets as built)
  const [group] = vanity.groups;
  const [, drawer] = vanity.components;
  const more: CabinetsFile = group === undefined || drawer === undefined ? vanity : {
    ...vanity,
    groups: [{ ...group, columns: [...group.columns, 600] }],
    components: [...vanity.components, { ...drawer, carcass: 'V3', column: 3 }]
  };
  const after = rooms.assemble(SHELL, SCENE, more, catalog);
  const cut = docs.cutList(after);
  show('the carcasses\' pieces: 10, then 14', [block('carcass')?.count,
    block('carcass', cut)?.count], [10, 14]);
  show('the fronts: 2, then 3', [block('fronts')?.count, block('fronts', cut)?.count], [2, 3]);
  show('the drawers: 2, then 3', docs.products(after).find(used =>
    used.product.key === 'blum-tandembox-antaro-d-400')?.count, 3);
  const before = item('standers-screw-4x16')?.counted;
  const then = item('standers-screw-4x16', docs.estimate(after, DOCS, catalog))?.counted;
  show('the drawers\' screws: 12 a drawer, of 2 then of 3', [before, then], [
    'assumed: 12 a thing × 2 drawers; 35 a pack', 'assumed: 12 a thing × 3 drawers; 35 a pack']);
});

story('The estimate: each thing bought, how many, counted from what, its price', () => {
  // prototype: room/docs.js:118 (docsOf), 138 (an item: its product, quantity, price); the room's
  //   docs.json (the categories, their items, the quantities as formulas)
  show('its groups, as the library\'s', priced.categories.map(category => category.name),
    ['boards', 'building', 'fasteners', 'hardware', 'lighting', 'sanitary', 'services']);
  const board = item('egger-h1180-st37');
  show('the decor board: the fronts\', the carcasses\', the top\'s m², a sheet\'s', board?.counted,
    'cut list FR, KO, BL: 3.17 m² / 5.8 m² a sheet');
  show('bought whole: a sheet, its value', [board?.quantity, board?.unit, board?.value],
    [1, 'sheet', 667.18]);
  show('the banding: every board\'s banded edges, in m', [item('edge-banding-22-pur')?.quantity,
    item('edge-banding-22-pur')?.counted], [15.08, 'cut list FR, KO, SZ, BL: 15.08 m banded']);
  show('the cutting: the sheets\' cuts', item('m-hm-board-cutting')?.counted,
    'cut list FR, KO, BL: 13.85 m cut');
  show('the plasterboard: as bought, 2 boards', [item('norgips-gkbi-12-5')?.quantity,
    item('norgips-gkbi-12-5')?.unit], [2, 'pc']);
  show('the basins: placed in the model', [item('catalano-green-lux-60x40')?.quantity,
    item('catalano-green-lux-60x40')?.counted], [2, 'the model: 2 placed']);
  show('the hangers: one a carcass, assumed', item('camar-807-hangers')?.counted,
    'assumed: 1 a thing × 2 carcasses hung');
  show('the plugs: not in the model, from the docs file, what for', [item(
    'catalano-plug-white')?.quantity, item('catalano-plug-white')?.use,
  item('catalano-plug-white')?.counted], [2, 'the basins\' drains', 'the docs file']);
});

story('A price not known: no value, out of the sums; the total of the sums', () => {
  // prototype: room/docs.js:138 (an item's value: quantity × price)
  const all = priced.categories.flatMap(category => category.items);
  const none = all.filter(each => each.value === undefined);
  show('no price: no value, counted', [none.length, priced.unpriced, none.every(each =>
    each.price === undefined)], [priced.unpriced, priced.unpriced, true]);
  show('a sum: its items\' values', priced.categories.every(category => Math.abs(category.sum -
    category.items.reduce((sum, each) => sum + (each.value ?? 0), 0)) < 0.01), true);
  show('the total: the sums\'', Math.abs(priced.total - priced.categories.reduce((sum, each) =>
    sum + each.sum, 0)) < 0.01, true);
  show('the total', priced.total, 8993.93);
});

story('The notes: plain text, each thing it refers to found in the room or not', () => {
  // prototype: room/docs.js:226 (the notes' sheet), the room's docs.json (notes)
  const groups = docs.notes(room, DOCS, catalog);
  const vanityNote = groups[0]?.notes[0];
  show('the vanity: its topic, its carcasses found', [vanityNote?.topic, vanityNote?.refers],
    ['The vanity', [{ id: 'V1', found: true }, { id: 'V2', found: true }]]);
  const gone: DocsFile = { ...DOCS, notes: [{ name: 'Design', notes: [{ topic: 'The tall unit',
    refers: ['K25', 'catalano-green-lux-60x40'] }] }] };
  show('a carcass not in the room: not found (the note marked), a product found',
    docs.notes(room, gone, catalog)[0]?.notes[0]?.refers,
    [{ id: 'K25', found: false }, { id: 'catalano-green-lux-60x40', found: true }]);
});

story('No cabinets: no cut list; the products in it still counted', () => {
  // prototype: room/docs.js:106 (roomSheets: no cabinets, none)
  const bare = rooms.assemble(SHELL, { ...SCENE, cabinets: [] }, undefined, catalog);
  show('no blocks; the mirror and the lamps', [docs.cutList(bare).length,
    docs.products(bare).map(used => used.product.key)],
  [0, ['downlight-gu10-70', 'mirror-led-600x800']]);
});

told();
