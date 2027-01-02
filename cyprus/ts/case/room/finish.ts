// ts/case/room/finish.ts: the use cases of room/finish, as the panel's Finish uses it, on
// bathroom 5's files (data/room/): its metal (nickel: the radiator, the taps), its vanity of oak
// (H1180, its top 19), its tiles; the metal chosen brass, the oak another decor, the floor's tiles
// another product; the check; what Export gives.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/room/finish.ts > ts/case/room/finish.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { RoomFiles } from '../../api/room/assembly';
import { catalogs } from '../../src/library/catalog';
import { rooms } from '../../src/room/assembly';
import { cabinets } from '../../src/room/cabinets';
import { finishes as implemented } from '../../src/room/finish';
import { covered, show, story, told } from '../../show';

console.log('room/finish');

async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const finishes = covered(implemented);
const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const FILES: RoomFiles = {
  scene: await rooms.read(new URL('room/bathroom_15.scene.json', DATA)),
  cabinets: await cabinets.read(new URL('room/bathroom_15.cabinets.json', DATA))
};
const fixture = (files: RoomFiles, id: string) =>
  files.scene.fixtures?.find(each => each.id === id);

story('What a finish may take: the metals, a board\'s stand-ins', () => {
  // prototype: room/finish.js:23, 35 (metalsOf, standIns); app/finish.js:27, 35
  show('the metals', finishes.metals(catalog).map(metal => metal.key), ['black', 'brass',
    'nickel']);
  const oak = finishes.standIns(catalog, 'egger-h1180-st37');
  show('the oak\'s: the sheets of its kind and thickness, itself among them',
    [oak.includes('egger-h1180-st37'), oak.includes('egger-h1199-st12'),
      oak.includes('hdf-white-3')], [true, true, false]);
  show('not a board: itself only', finishes.standIns(catalog, 'mexen-hades-1200x400'),
    ['mexen-hades-1200x400']);
});

story('The files finished: the metal, a board in a board\'s place, the floor\'s tiles', () => {
  // prototype: room/finish.js:65 (finishOf); app/finish.js:111 (shown in 3D at once)
  const done = finishes.finish(FILES, { metal: 'brass',
    boards: { 'egger-h1180-st37': 'egger-h1199-st12' },
    floor: { product: 'paradyz-authority-graphite', pattern: 'half' } }, catalog);
  show('the scene\'s metal; the radiator and the bath\'s tap in it', [done.scene.metal,
    fixture(done, 'radiator')?.options, fixture(done, 'bathTap')?.options],
  ['brass', { metal: 'brass' }, { metal: 'brass' }]);
  show('the carcass, the fronts, the top: the other decor', [done.cabinets?.materials.carcass,
    done.cabinets?.materials.worktop], ['egger-h1199-st12', 'egger-h1199-st12']);
  show('the floor: the other tile, half bond; the walls as they were',
    [done.scene.tiles?.floor?.product, done.scene.tiles?.floor?.pattern,
      done.scene.tiles?.walls?.product], ['paradyz-authority-graphite', 'half',
      'paradyz-authority-grey']);
  show('the files given unchanged', [FILES.scene.metal, FILES.cabinets?.materials.carcass],
    ['nickel', 'egger-h1180-st37']);
  show('a metal not of the library: left out', finishes.finish(FILES, { metal: 'gold' }, catalog)
    .scene.metal, 'nickel');
});

story('The check: every product sold in a colour of metal in the room\'s', () => {
  // prototype: room/finish.js:95 (finishChecks); app/finish.js:36
  show('as the files are: nothing', finishes.check(FILES, catalog).items, []);
  const odd: RoomFiles = { ...FILES, scene: { ...FILES.scene, metal: 'black' } };
  show('the room black, the taps nickel: each said', finishes.check(odd, catalog).items.length > 0,
    true);
});

story('What Export gives: each file the finish changes, as the repo writes it', () => {
  // prototype: room/finish.js:115 (exportsOf); app/finish.js:124, 125 (downloaded)
  show('nothing chosen: nothing', finishes.exports('bathroom_15', FILES,
    finishes.finish(FILES, {}, catalog)), []);
  const metal = finishes.exports('bathroom_15', FILES, finishes.finish(FILES, { metal: 'brass' },
    catalog));
  show('the metal: the scene (its taps) and the cabinets (the basin\'s tap)', metal.map(each =>
    each.file), ['bathroom_15.scene.json', 'bathroom_15.cabinets.json']);
  show('a board swapped: the cabinets alone', finishes.exports('bathroom_15', FILES,
    finishes.finish(FILES, { boards: { 'egger-h1180-st37': 'egger-h1199-st12' } }, catalog))
    .map(each => each.file), ['bathroom_15.cabinets.json']);
  show('its text: the scene as written', metal[0]?.text.includes('"metal": "brass"'), true);
});

told();
