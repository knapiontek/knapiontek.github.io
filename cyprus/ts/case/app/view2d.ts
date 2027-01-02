// ts/case/app/view2d.ts: the use cases of app/view2d, as the app shows the 2D plan: the house's
// plan, a sheet a floor with its title and its cut; what the cut meets in its material's colour,
// the EPS hatched; the rooms named, numbered, their areas; the openings' labels; the inner doors
// open; the furniture seen from above, what is over the cut dashed; under the roof its clear
// heights, its windows, the stair's hole; the chains of dimensions; a floor with no cut said.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/app/view2d.ts > ts/case/app/view2d.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { PlanSettings } from '../../api/app/view2d';
import { views2d as implemented } from '../../src/app/view2d';
import { hierarchy } from '../../src/core/hierarchy';
import { houses } from '../../src/house/assembly';
import { houseShapes } from '../../src/house/shapes';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, thrown, told } from '../../show';

console.log('app/view2d');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const views = covered(implemented);
const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);
const model3d = hierarchy.create(houseShapes.model3d(house, houseShapes.shapes(model)));
const SETTINGS: PlanSettings = { cut: { ground: 1500, upper: 800 }, clearHeights: [1400, 2200],
  note: 'Garden at the top, the front at the bottom. Hatched: EPS.' };
const plan = views.plan(model, model3d, catalog, SETTINGS);
const count = (pattern: RegExp): number => plan.svg.match(pattern)?.length ?? 0;

story('The house\'s plan: a sheet a floor, its title its cut; the note', () => {
  // prototype: app/view2d.js:43 (planOf); app.js:134 (the plan shown)
  show('the sheets\' titles', plan.svg.match(/>[^<]* · cut \d+ mm</g)?.map(title =>
    title.slice(1, -1)), ['Ground · cut 1500 mm', 'Upper · cut 800 mm']);
  show('the note: each floor\'s cut, the settings\' note', plan.note,
    'The cut over the floor: ground 1500 mm, upper 800 mm. Garden at the top, the front at the'
      + ' bottom. Hatched: EPS.');
});

story('What the cut meets, the rooms, the openings, the doors, the furniture', () => {
  // prototype: app/view2d.js:158 (sections), 165 (labels), 132 (doorsOf), 185 (furnitureOf)
  show('the walls cut, in their colours; the EPS hatched',
    [count(/fill="#2d2f31"/g) > 20, count(/fill="url\(#hatch-insulation\)"/g) > 10],
    [true, true]);
  show('the rooms named, numbered: hall 3, salon 5, kitchen 6',
    ['>Hall<', '>Salon<', '>Kitchen<'].map(text => plan.svg.includes(text)), [true, true, true]);
  show('the openings\' labels: a circle each, width over height (the roof windows\' though the'
    + ' cut is under them)', count(/<circle/g), 25);
  show('the inner doors open: a leaf and its swing each', count(/<path d="M /g), 11);
  show('the furniture: seen from above; the hood over the cut, dashed',
    [count(/fill="#fbfaf7" stroke="#7b827e"/g) > 20, count(/stroke-dasharray="70 50"/g) > 0],
    [true, true]);
});

story('Under the roof: its clear heights, its windows, the stair\'s hole; the dimensions', () => {
  // prototype: app/view2d.js:114 (planUnderRoof), 147 (planChains)
  show('1400 written: the clear height on each side, the 3 roof windows\' heights',
    count(/>1400</g), 5);
  show('the roof windows dashed blue', count(/stroke="#3a6f8f"/g), 3);
  show('the stair\'s hole dashed', count(/stroke="#a3a7a2"/g) > 0, true);
  show('the chains of dimensions: texts round the sheets', count(/<text/g) > 100, true);
});

story('A floor with no cut: said', () => {
  // prototype: app/view2d.js:49 (cutOf)
  show('the upper floor\'s cut missing', thrown(() => views.plan(model, model3d, catalog,
    { cut: { ground: 1500 } })), 'throws');
});

told();
