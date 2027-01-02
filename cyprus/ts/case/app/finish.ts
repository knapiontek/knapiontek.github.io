// ts/case/app/finish.ts: the use cases of app/finish, as the panel's Finish uses it, on the
// house's own rooms: the kitchen's rows (its metal, its boards with others to take their place,
// its floor's tiles, each surface as laid); another metal chosen, the fittings that are not
// said; a room with nothing to finish but its floor.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/app/finish.ts > ts/case/app/finish.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { finishPanels as implemented } from '../../src/app/finish';
import { houses } from '../../src/house/assembly';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, told } from '../../show';

console.log('app/finish');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const panels = covered(implemented);
const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const files = await houses.readRooms(model, new URL('room/', DATA));
const house = houses.assemble(model, files, catalog);
const laidOf = (id: string) => house.rooms.find(each => each.id === id)?.room.laid ?? [];
const kitchen = files.kitchen_06;

story('The kitchen\'s rows: its metal, its boards, its floor\'s tiles', () => {
  // prototype: app/finish.js:22 (panelOf)
  if (!kitchen) return;
  const rows = panels.panelOf(kitchen, {}, catalog, laidOf('kitchen_06'));
  show('its metal, the metals', [rows.metal, rows.metals.map(each => each.key).sort()],
    ['brass', ['black', 'brass', 'nickel']]);
  show('its boards with another to take their place, in the uses\' order',
    rows.boards.map(board => board.uses),
    ['Carcass', 'Drawer box, hob panel', 'Back panel', 'Wall panel']);
  const floor = rows.tiles[0];
  show('its floor\'s tiles: tile, pattern, direction, joint, grout', [floor?.where, floor?.product,
    floor?.pattern, floor?.lengthAlong, floor?.joint, floor?.grout],
  ['floor', 'paradyz-authority-graphite', 'grid', 'x', 2, '#ffffff']);
  show('its floor as laid: the point, the least piece at each edge', [floor?.surfaces[0]?.from,
    floor?.surfaces[0]?.cuts], [[2510, 4310], { low: [708, 708], high: [670, 898] }]);
});

story('Another metal chosen: the fittings not in it said', () => {
  // prototype: app/finish.js:22 (panelOf: finishChecks)
  if (!kitchen) return;
  const rows = panels.panelOf(kitchen, { metal: 'black' }, catalog, laidOf('kitchen_06'));
  show('the metal chosen', rows.metal, 'black');
  show('what is sold in brass only', rows.checks.flatMap(check => check.items), [
    'IKEA ENERYDA handle (ikea-eneryda-shell-brass): Gold (brass), the room Black',
    'Deante Silia tap (deante-silia-bqs-z73m): Gold (brass), the room Black']);
});

story('A room with nothing but its floor\'s tiles', () => {
  // prototype: app/finish.js:22 (panelOf)
  const hall = files.hall_11;
  if (!hall) return;
  const rows = panels.panelOf(hall, {}, catalog, laidOf('hall_11'));
  show('no metal, no board; its floor', [rows.metal, rows.boards.length, rows.tiles.map(tiles =>
    tiles.where)], [undefined, 0, ['floor']]);
});

told();
