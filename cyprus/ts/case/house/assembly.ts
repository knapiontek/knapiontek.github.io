// ts/case/house/assembly.ts: the use cases of house/assembly, as the app and the documents ask
// it: the model read (data/house/model.json), the menu's places, a room's shell as the house
// tells it (a bathroom under the roof, one with an L-shaped floor), the house assembled with its
// rooms, an editor's draft of a room in place of the repo's, what is wrong in a model. The
// whole house against the prototype: ts/test/house/assembly.parity.ts.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/house/assembly.ts > ts/case/house/assembly.out

/// <reference types="node" />
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import type { TreeNode } from '../../api/core/hierarchy';
import type { HouseNode, RoomFilesById } from '../../api/house/assembly';
import type { RoomNode, RoomShell } from '../../api/room/assembly';
import { houses as implemented } from '../../src/house/assembly';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, told } from '../../show';

console.log('house/assembly');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const DATA = new URL('../../../data/', import.meta.url);
const houses = covered(implemented);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const files = await houses.readRooms(model, new URL('room/', DATA));
const house = houses.assemble(model, files, catalog);

type HouseTreeNode = TreeNode<HouseNode | RoomNode>;
/** a node of the tree by its id */
function find(node: HouseTreeNode, id: string): HouseTreeNode | undefined {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return undefined;
}
/** a room's shell, by its id */
function shellOf(id: string): RoomShell | undefined {
  const data = find(house.tree, id)?.data;
  return data?.kind === 'room' ? data.shell : undefined;
}

story('The model read: the house, its floors, its rooms, its element types', () => {
  // prototype: house/assembly.js:32 (readFormat model.json)
  show('the site, the house on it', [model.id, model.house.id], ['site', 'house']);
  show('its floors, lowest first', model.house.floors.map(floor => floor.level),
    ['ground', 'upper']);
  show('its rooms', model.house.floors.map(floor => floor.rooms.length), [5, 8]);
  show('a wall\'s type: block 240, hosting openings, cut by them',
    model.house.types.block240, { name: 'block 240 mm', material: 'plasterInside', cap: 'block',
      thickness: 240, layer: 'blocks', opened: true, host: true });
});

story('The menu\'s places: each floor and its rooms', () => {
  // prototype: house/assembly.js:150 (placesOf)
  show('the floors', houses.places(model).map(floor => floor.name), ['Ground', 'Upper']);
  show('the ground floor\'s rooms, as the drawings number them', houses.places(model)[0]?.rooms
    .map(room => `${room.number}. ${room.name ?? room.id}`),
  ['1. Vestibule', '2. Garage', '356. Room', '7. Bathroom', '8. Boiler room with laundry']);
});

story('A room under the roof: its ceiling, the slopes over it, its door to the hall', () => {
  // prototype: house/assembly.js:79 (roomFacts), 122 (the roof's slopes)
  const shell = shellOf('bathroom_5');
  show('its ceiling: the attic\'s ceiling, 2850 over its floor', shell?.ceilingHeight, 2850);
  /* the roof's underside 42° up from either eave, in the room's axes */
  show('two slopes: up toward the ridge, down from it', shell?.slopes.map(slope =>
    Math.round(slope.rise * 1000) / 1000), [0.9, -0.9]);
  show('its four walls, its door in the North one', shell?.walls.map(wall =>
    `${wall.along} at ${wall.at}: ${wall.openings.map(opening => opening.kind).join() || '-'}`),
  ['x at 0: -', 'x at 3010: door', 'y at 0: -', 'y at 2730: -']);
  /* the door's leaf flush with the hall's side of the wall (120 thick), 40 deep: its line 100
     into the wall from the bathroom's side */
  show('its doorway: from its wall to the door\'s line', shell?.doorways,
    [{ x: [1060, 1960], y: [3010, 3110] }]);
});

story('An L-shaped room: a wall each side of its floor, none where its rects meet', () => {
  // prototype: core/geometry.js:31 (outlineOf), house/assembly.js:104
  const shell = shellOf('bathroom_7');
  show('its floor: two rects', shell?.floor.length, 2);
  show('seven walls: no wall where the shower\'s niche opens into the room',
    shell?.walls.length, 7);
  show('the window on its South side, on both its walls there', shell?.walls
    .filter(wall => wall.openings.some(opening => opening.kind === 'window')).length, 2);
});

story('The house assembled: its tree, its rooms, their problems', () => {
  // prototype: house/assembly.js:30 (assembleHouse), 44 (houseShapes), 58 (assembleRoom)
  show('the site at the root, the house on it', [house.tree.id, house.tree.children
    ?.map(node => node.id)], ['site', ['house']]);
  show('the house: its foundation, floors, facade, roof, stair', find(house.tree, 'house')
    ?.children?.map(node => node.id),
  ['foundation', 'ground', 'upper', 'facade', 'roof', 'stair']);
  show('every room with a scene assembled', house.rooms.length, 13);
  show('the kitchen\'s groups under it', find(house.tree, 'room_356')?.children
    ?.filter(node => /^g\d$/.test(node.id)).map(node => node.id), ['g1', 'g2', 'g3']);
  show('no problems', house.problems, []);
  const window = find(house.tree, 'window_bathroom_7')?.data;
  show('an opening: on its layer', window?.kind === 'opening' && window.layer, 'windows');
  /* what is drawn of a node, on it (house/shapes) */
  const drawnOf = (id: string): readonly [number, number] | undefined => {
    const data = find(house.tree, id)?.data;
    return data && 'shape' in data ? [data.shape.parts.length, data.shape.movers.length]
      : undefined;
  };
  show('a node drawn: its parts, its moving parts (the roof: two slopes; an inner door: its'
    + ' frame, its leaf on its hinge)', [drawnOf('roof'), drawnOf('door_vestibule_1_garage_2')],
  [[2, 0], [12, 1]]);
});

story('An editor\'s draft: a room\'s files in place of the repo\'s', () => {
  // prototype: house/assembly.js:30 (drafts), app/app.js:56
  const own = files.bathroom_5;
  const draft: RoomFilesById = own
    ? { ...files, bathroom_5: { ...own, scene: { ...own.scene, fixtures: [] } } } : files;
  const drafted = houses.assemble(model, draft, catalog);
  const count = (tree: HouseTreeNode): number | undefined =>
    find(tree, 'bathroom_5')?.children?.filter(node => node.data.kind === 'fixture'
      && !['downlights', 'pendants'].includes(node.data.layer)).length;
  show('the repo\'s bathroom: its fixtures', count(house.tree), 13);
  show('the draft\'s: none', count(drafted.tree), 0);
});

/* ================= WHAT IS WRONG IN A MODEL ================= */

/** what reading a model changed so throws, as its message */
async function said(change: (model: string) => string): Promise<string> {
  const text = await readFile(new URL('house/model.json', DATA), 'utf8');
  const url = new URL(`file://${tmpdir()}/model.json`);
  await writeFile(url, change(text));
  try {
    await houses.read(url);
    return 'does not throw';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
const faults = [
  await said(text => text.replace('"id": "wall3"', '"id": "wall2"')),
  await said(text => text.replace('"type": "block120"', '"type": "block100"')),
  await said(text => text.replace('"cuts": ["stairVoid", "chimney"]',
    '"cuts": ["stairVoid", "chimny"]')),
  await said(text => text.replace('"version": 2', '"version": 1'))
];

story('Wrong models: each fault throws, saying where', () => {
  // prototype: core/tools.js (readFormat), house/assembly.js:94
  show('an id twice', faults[0], 'house: model.json: wall2: an id twice');
  show('a type not named', faults[1], 'house: model.json: wall3: type block100: not named');
  show('a cut naming nothing', faults[2], 'house: model.json: slab: cut chimny: names nothing');
  const floors = model.house.floors.map(floor => ({
    ...floor, elements: floor.elements.map(element => (element.openings ? {
      ...element, openings: element.openings.map(opening =>
        (opening.kind === 'door' ? { ...opening, product: 'porta-hide-x' } : opening))
    } : element))
  }));
  show('an inner door whose product is not the library\'s', (() => {
    try {
      houses.assemble({ ...model, house: { ...model.house, floors } }, files, catalog);
      return 'does not throw';
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  })(), 'house: door_hall_3_bathroom_7: library: no product porta-hide-x');
  show('a file of another version', faults[3],
    'house: model.json: house 1, the code reads house 2');
});

story('The house\'s own check: no solid of the house in another, nor in what stands in a room',
  () => {
  // prototype: house/assembly.js:162 (houseChecks)
  const check = houses.check(house);
  show('its name, what it found: nothing', [check.name, check.items],
    ['House: no solid in another', []]);
  show('what it looked at: the house\'s own solids, those in its rooms',
    check.about.slice(0, check.about.indexOf(') against') + 1),
    'Every solid of the house (330 of its own, 1808 in its rooms)');
});

told();
