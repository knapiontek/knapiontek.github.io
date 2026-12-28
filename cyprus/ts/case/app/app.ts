// ts/case/app/app.ts: the use cases of app/app's own: the app's file read (the panel's layers,
// the views' settings); a model checked by it (every layer and floor known): the house's, and
// one with a layer and a floor the app does not know. The page itself (the part 'sketch') runs
// in the browser only: its audit is app.md.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/app/app.ts > ts/case/app/app.out

/// <reference types="node" />
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import type { Model3dNode } from '../../api/library/shapes';
import { apps as implemented } from '../../src/app/app';
import { geometry } from '../../src/core/geometry';
import { hierarchy } from '../../src/core/hierarchy';
import { houses } from '../../src/house/assembly';
import { houseShapes } from '../../src/house/shapes';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, told } from '../../show';

console.log('app/app');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const apps = covered(implemented);
const DATA = new URL('../../../data/', import.meta.url);
const file = await apps.read(new URL('app/app.json', DATA));
const oldUrl = new URL(`file://${tmpdir()}/app.json`);
await writeFile(oldUrl, await readFile(new URL('../../../proto/app/app.json', import.meta.url)));
const old = await apps.read(oldUrl).then(() => 'read', (error: unknown) =>
  (error instanceof Error ? error.message : String(error)));

story('The app\'s file: the panel\'s blocks of layers, the views\' settings', () => {
  // prototype: app/app.js:207 (load: app.json)
  show('its blocks, in their order', Object.keys(file.layers),
    ['floors', 'groups', 'construction', 'interiors', 'drawing']);
  show('the floors, from the ground up', Object.keys(file.layers.floors?.layers ?? {}),
    ['foundation', 'ground', 'upper', 'attic']);
  show('the plan\'s cuts; the walker\'s eye', [file.view.plan.cut, file.view.walk.eye],
    [{ ground: 1500, upper: 800 }, 1600]);
  show('the prototype\'s (version 1, unread fields): said', old,
    'app: app.json: app 1, the code reads app 2');
});

const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);
const model3d = hierarchy.create(houseShapes.model3d(house, houseShapes.shapes(model)));

story('A model checked by the app\'s file: every layer and floor known', () => {
  // prototype: app/app.js:146 (SITE.checks: layers, floors); core/hierarchy.js:139
  const check = apps.check(file, model3d);
  show('the house: its name, nothing unknown', [check.name, check.items],
    ['The app: every layer and floor is known', []]);
  const odd = hierarchy.create<Model3dNode>({ id: 'site', offset: [0, 0, 0], turn: 0,
    data: { name: 'site', layer: 'lawn', floor: 'ground', lights: [], movers: [], parts: [] },
    children: [{ id: 'shed', offset: [0, 0, 0], turn: 0, data: { name: 'shed', layer: 'sheds',
      floor: 'cellar', lights: [], movers: [], parts: [{ form: 'solid',
        solid: geometry.solid.of({ x: [0, 1], y: [0, 1], h: [0, 1] }), look: 'concrete',
        layer: 'shedRoof' }] } }] });
  show('a layer, a floor, a part\'s layer not known', apps.check(file, odd).items,
    ['shed: layer sheds', 'shed: floor cellar', 'shed: layer shedRoof']);
});

told();
