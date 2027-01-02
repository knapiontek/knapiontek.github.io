// ts/case/house/assembly.ts: the use cases of house/assembly, as the app and the documents ask
// it: the model read (data/house/model.json), the menu's places, a room's shell as the house
// tells it (a bathroom under the roof, one with an L-shaped floor), where a passage's floor ends
// (its door line), the house assembled with its
// rooms, an editor's draft of a room in place of the repo's, what is wrong in a model. The
// whole house against its record: ts/test/house/assembly.record.ts.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/house/assembly.ts > ts/case/house/assembly.out

/// <reference types="node" />
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import type { Rect } from '../../api/core/geometry';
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
  show('its rooms', model.house.floors.map(floor => floor.rooms.length), [7, 8]);
  show('a wall\'s type: block 240, hosting openings, cut by them',
    model.house.types.block240, { name: 'block 240 mm', material: 'plasterInside', cap: 'block',
      thickness: 240, layer: 'blocks', opened: true, host: true });
});

story('The menu\'s places: each floor and its rooms', () => {
  // prototype: house/assembly.js:150 (placesOf)
  show('the floors', houses.places(model).map(floor => floor.name), ['Ground', 'Upper']);
  show('the ground floor\'s rooms, by their locations', houses.places(model)[0]?.rooms
    .map(houses.roomName), ['01. Vestibule', '02. Garage', '03. Hall', '05. Salon', '06. Kitchen',
    '07. Bathroom', '08. Boiler room with laundry']);
});

story('A room under the roof: its ceiling, the slopes over it, its door to the hall', () => {
  // prototype: house/assembly.js:79 (roomFacts), 122 (the roof's slopes)
  const shell = shellOf('bathroom_15');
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
  const shell = shellOf('bathroom_07');
  show('its floor: two rects', shell?.floor.length, 2);
  show('seven walls: no wall where the shower\'s niche opens into the room',
    shell?.walls.length, 7);
  show('the window on its South side, on both its walls there', shell?.walls
    .filter(wall => wall.openings.some(opening => opening.kind === 'window')).length, 2);
});

story('A passage\'s door line: a room\'s floor ends where the leaf stands', () => {
  // prototype: house/shapes.js:190 (a glazed door's frame), 161 (a leaf), 226 (an inner door);
  //   house/assembly.js:94 (a door's line, its rooms' doorways)
  const doorways = (id: string): readonly Rect[] => {
    const node = find(house.tree, id);
    if (node?.data.kind !== 'room') return [];
    const [dx, dy] = node.offset;
    return node.data.shell.doorways.map(rect =>
      ({ x: [rect.x[0] + dx, rect.x[1] + dx], y: [rect.y[0] + dy, rect.y[1] + dy] }));
  };
  /* the entrance wall: x 1100 – 1340, its outer face West at 1100 */
  show('the boiler room\'s glass door: to its frame\'s middle, 40 in from the outer face',
    doorways('boiler_08').find(rect => rect.x[0] < 1340)?.x, [1140, 1340]);
  show('the vestibule\'s entrance door: to its leaf\'s middle, 10 – 70 in from the outer face',
    doorways('vestibule_01').find(rect => rect.x[0] < 1340)?.x, [1140, 1340]);
  /* the bathroom's door: in a wall y 3450 – 3570, flush with its North face, 40 deep */
  show('the bathroom\'s door: to its leaf\'s middle, flush with the wall on its flush side',
    doorways('bathroom_15')[0]?.y, [3450, 3550]);
});

story('The house assembled: its tree, its rooms, their problems', () => {
  // prototype: house/assembly.js:30 (assembleHouse), 44 (houseShapes), 58 (assembleRoom)
  show('the site at the root, the house on it', [house.tree.id, house.tree.children
    ?.map(node => node.id)], ['site', ['house']]);
  show('the house: its foundation, floors, facade, roof, stair', find(house.tree, 'house')
    ?.children?.map(node => node.id),
  ['foundation', 'ground', 'upper', 'facade', 'roof', 'stair']);
  show('every room with a scene assembled', house.rooms.length, 15);
  show('the kitchen\'s groups under it', find(house.tree, 'kitchen_06')?.children
    ?.filter(node => /^g\d$/.test(node.id)).map(node => node.id), ['g1', 'g2', 'g3']);
  show('no issues', house.issues, []);
  const window = find(house.tree, 'window_bathroom_07')?.data;
  show('an opening: on its layer', window?.kind === 'opening' && window.layer, 'windows');
});

story('An editor\'s draft: a room\'s files in place of the repo\'s', () => {
  // prototype: house/assembly.js:30 (drafts), app/app.js:56
  const own = files.bathroom_15;
  const draft: RoomFilesById = own
    ? { ...files, bathroom_15: { ...own, scene: { ...own.scene, fixtures: [] } } } : files;
  const drafted = houses.assemble(model, draft, catalog);
  const count = (tree: HouseTreeNode): number | undefined =>
    find(tree, 'bathroom_15')?.children?.filter(node => node.data.kind === 'fixture'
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
  await said(text => text.replace('"version": 6', '"version": 1')),
  await said(text => text.replace('"location": "07"', '"location": "06"')),
  await said(text => text.replace('"location": "11"', '"location": "01"'))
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
  })(), 'house: door_hall_03_bathroom_07: library: no product porta-hide-x');
  show('a file of another version', faults[3],
    'house: model.json: house 1, the code reads house 6');
  show('a location twice in the house, not the end of its room\'s id', faults[4],
    'house: model.json: bathroom_07: location 06: not the end of its id; location 06 twice');
  show('a location not its floor\'s', faults[5], 'house: model.json: hall_11: location 01: not'
    + ' on floor 1 (upper); hall_11: location 01: not the end of its id; location 01 twice');
});

story('A room\'s name: its location, its name', () => {
  show('wardrobe 3 (Upper), bathroom 7 (Ground), the kitchen (Ground)', houses.places(model)
    .flatMap(floor => floor.rooms).filter(room => ['wardrobe_13', 'bathroom_07', 'kitchen_06']
      .includes(room.id)).map(houses.roomName), ['06. Kitchen', '07. Bathroom', '13. Wardrobe']);
});

told();
