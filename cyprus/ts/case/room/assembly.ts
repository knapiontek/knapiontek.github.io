// ts/case/room/assembly.ts: the use cases of room/assembly, as the house and the editor ask it:
// a scene file read and written; a small bathroom under the roof assembled in the shell its
// house gives it (a mirror and a glass door on the walls, a drain set into the floor, a casing
// with a niche cut under the slope, a downlight and a pendant, its tiles, a group of cabinets);
// what is wrong in a scene, thrown, saying where. The scene is written below; its products are
// the library's own (data/library), the cabinets a room's own (data/room/bathroom_5). The rooms'
// own scenes are assembled whole against the prototype by ts/test/room/assembly.parity.ts.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/room/assembly.ts > ts/case/room/assembly.out

/// <reference types="node" />
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import type { Box, Rect } from '../../api/core/geometry';
import type { NodeIn } from '../../api/core/hierarchy';
import type {
  PlacedSolid, RoomNode, RoomShell, SceneFile, SceneFixture, SurfaceStart, Tiling
} from '../../api/room/assembly';
import { geometry } from '../../src/core/geometry';
import { catalogs } from '../../src/library/catalog';
import { rooms as implemented } from '../../src/room/assembly';
import { cabinets } from '../../src/room/cabinets';
import { covered, show, story, told } from '../../show';

console.log('room/assembly');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const design = await cabinets.read(new URL('room/bathroom_5.cabinets.json', DATA));
const rooms = covered(implemented);

const rect = (x: readonly [number, number], y: readonly [number, number]): Rect =>
  ({ x: [x[0], x[1]], y: [y[0], y[1]] });
const box = (x0: number, x1: number, y0: number, y1: number, h0: number, h1: number): Box =>
  ({ x: [x0, x1], y: [y0, y1], h: [h0, h1] });

/* ================= A SMALL BATHROOM UNDER THE ROOF ================= */

/** a bathroom 3000 × 2000 under a ceiling 2600 high, the roof sloping down to 2000 at its front
    wall (h = 2000 + 1 · y, up to the ceiling at y 600); a door in its back wall */
const SHELL: RoomShell = {
  id: 'attic_1',
  floor: [rect([0, 3000], [0, 2000])],
  ceilingHeight: 2600,
  slopes: [{ height: 2000, rise: 1 }],
  walls: [
    { along: 'x', at: 0, inward: 1, from: 0, to: 3000, openings: [] },
    { along: 'y', at: 3000, inward: -1, from: 0, to: 2000, openings: [] },
    { along: 'x', at: 2000, inward: -1, from: 0, to: 3000,
      openings: [{ box: box(1000, 1800, 2000, 2200, 0, 2070), kind: 'door' }] },
    { along: 'y', at: 0, inward: 1, from: 0, to: 2000, openings: [] }
  ],
  doorways: [rect([1000, 1800], [2000, 2100])]
};

/** its scene: the cabinets' group against the right wall facing west; a mirror over it; a glass
    door in the casing's niche; a drain along the left wall; a casing on the left, 300 deep,
    up to the ceiling (under the slope at the front), a niche in it; a downlight, a pendant;
    the floor tiled, the walls not */
const FLOOR: Tiling = {
  product: 'paradyz-authority-grey', lengthAlong: 'x', pattern: 'grid',
  starts: [{ surface: 'f', from: [0, 0] }], grout: '#000000'
};
const MIRROR: SceneFixture = {
  id: 'mirror', product: 'mirror-led-600x800', offset: [3000, 1200, 1300], front: 'W',
  layer: 'mirror'
};
const SCENE: SceneFile = {
  metal: 'nickel',
  tiles: { floor: FLOOR },
  cabinets: [{ group: 1, offset: [3000, 1500], front: 'W' }],
  fixtures: [
    MIRROR,
    { id: 'door', product: 'ikea-hejsta-40x80-anthracite', offset: [300, 1400, 1000],
      front: 'E', layer: 'wallCabinet', hand: 'right' },
    { id: 'drain', product: 'linear-drain-vogi-duo-880', offset: [300, 100, 0], front: 'E',
      layer: 'shower', inFloor: true, size: { width: 800 } }
  ],
  casings: [{
    id: 'casing1', name: 'A casing on the left', box: box(0, 300, 0, 2000, 0, 2600),
    niches: [box(0, 300, 1000, 1400, 1000, 1800)], material: 'plasterWhite'
  }],
  lamps: [
    { id: 'downlight1', product: 'downlight-gu10-70', offset: [1500, 1000] },
    { id: 'pendant1', product: 'pendant-dome-300', offset: [2000, 1500], shadeHeight: 1750 }
  ]
};

const room = rooms.assemble(SHELL, SCENE, design, catalog);
const node = (id: string): NodeIn<RoomNode> | undefined =>
  room.nodes.find(each => each.id === id);

const read = await rooms.read(new URL('room/room_356.scene.json', DATA));
const written = new URL(`file://${tmpdir()}/room_356.scene.json`);
await writeFile(written, rooms.stringify(read));
const readBack = await rooms.read(written);
const repoText = await readFile(new URL('room/room_356.scene.json', DATA), 'utf8');
story('A scene file read (data/room/room_356), written, read back the same', () => {
  // prototype: room/assembly.js:161 (readScene), 84 (sceneText); room/finish.js:117
  show('its groups placed', read.cabinets?.map(placement => placement.group), [1, 2, 3]);
  show('its lamps: two pendants, four downlights',
    read.lamps?.map(lamp => lamp.shadeHeight ?? 'down'), [1750, 1750, 'down', 'down', 'down',
      'down']);
  const text = rooms.stringify(read);
  show('its text: a placement a line', text.split('\n').filter(line =>
    line.includes('"group"')).length, 3);
  show('its text read back, written again: the same', rooms.stringify(readBack) === text, true);
  show('its text: the repo\'s file as it is', text === repoText, true);
});

story('The room\'s nodes: the fixtures, the tiles, the casings, the lamps, the groups', () => {
  // prototype: room/assembly.js:199 (fixtures), 209 (tiles), 212 (builtIns), 223 (lamps),
  // 233 (groups)
  show('in that order', room.nodes.map(each => each.id),
    ['mirror', 'door', 'drain', 'floorTiles', 'casing1', 'downlight1', 'pendant1', 'g1']);
  show('its metal', room.metal, 'nickel');
  show('its cabinets assembled once', room.cabinets?.model.length, 1);
  show('no problems', room.problems, []);
});

story('A fixture placed by its anchor, turned the way it faces', () => {
  // prototype: room/assembly.js:199, 201 (zeroAt by the anchor)
  const mirror = node('mirror');
  show('the mirror, facing west: a quarter turn back', mirror?.turn, 3);
  show('its zero: the scene\'s point (its anchor its zero)', mirror?.offset, [3000, 1200, 1300]);
  show('its box: its maker\'s size, before the wall', mirror?.extent,
    { x: [0, 600], y: [-30, 0], h: [0, 800] });
  const door = node('door');
  show('a hand given: a glass door', door?.data.kind === 'fixture' && door.data.shape.movers
    .length, 1);
  const drain = node('drain');
  show('a fixture in the size the room builds it: 800 long',
    drain?.extent?.x, [0, 800]);
});

story('What is set into the floor: the floor\'s tiles end round it', () => {
  // prototype: room/assembly.js:203 (inFloor), 209 (the tiles round it)
  const floor = room.laid.find(laid => laid.where === 'floor');
  /* the floor 3000 × 2000 and the doorway (800 × 100), less the casing (300 × 2000) and the
     drain (60 × 800 along y) */
  show('the floor tiled: m²', floor?.count.area, 5.43);
  show('its one surface, from its point', floor?.surfaces.map(surface => [surface.id,
    surface.from]), [['f', [0, 0]]]);
  const tiles = node('floorTiles');
  show('its faces: level, facing up', tiles?.data.kind === 'tiles'
    && [...new Set(tiles.data.faces.map(face => face.normal.join(',')))], ['0,0,1']);
});

story('A casing: its box less its niche, cut under the slope', () => {
  // prototype: room/assembly.js:212, 219 (boxesMinus, prism under the slopes)
  const casing = node('casing1');
  show('its zero: its box\'s low corner', casing?.offset, [0, 0, 0]);
  const parts = casing?.data.kind === 'casing' ? casing.data.parts : [];
  show('in pieces: before the niche, under it, over it, behind it', parts.length, 4);
  /* the piece before the niche: y 0 to 1000, up to the slope (2000 + y) and the ceiling (2600) */
  const first = parts.find(part => part.form === 'extrude'
    && part.outline.some(point => point[0] === 0 && point[1] === 2000));
  show('the piece at the front: under the slope, then the ceiling',
    first?.form === 'extrude' && [...first.outline].map(point => point.join(',')).sort(),
    ['0,0', '0,2000', '1000,0', '1000,2600', '600,2600']);
});

story('The lamps: a downlight in the ceiling, a pendant over the table', () => {
  // prototype: room/assembly.js:141 (lampOf), 223
  const downlight = node('downlight1');
  show('a downlight: on its layer', downlight?.data.kind === 'fixture'
    && downlight.data.layer, 'downlights');
  show('its light under the ceiling, at its place',
    downlight?.data.kind === 'fixture' && downlight.data.shape.lights.length, 1);
  const pendant = node('pendant1');
  show('a shade\'s height given: a pendant', pendant?.data.kind === 'fixture'
    && pendant.data.layer, 'pendants');
});

story('The cabinets\' group placed: at the wall, turned the way its fronts face', () => {
  // prototype: room/assembly.js:233 (the group's offset and turn), 232 (a group not placed)
  const group = node('g1');
  show('at its place on the floor, facing west', [group?.offset, group?.turn],
    [[3000, 1500, 0], 3]);
  const none = rooms.assemble(SHELL, { ...SCENE, cabinets: [] }, design, catalog);
  show('a group the scene does not place: not drawn', none.nodes.some(each => each.id === 'g1'),
    false);
  show('its cabinets assembled all the same', none.cabinets?.model.length, 1);
});

/* ================= WHAT IS WRONG IN A SCENE ================= */

/** what a call throws, as its message */
function said(call: () => unknown): string {
  try {
    call();
    return 'does not throw';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

story('Wrong scenes: each fault throws, saying where', () => {
  // prototype: room/assembly.js:93, 95 (sceneFaults), 59 (each surface its point)
  const withFixture = (fixture: Partial<SceneFixture>): string => said(() => rooms.assemble(
    SHELL, { ...SCENE, fixtures: [{ ...MIRROR, ...fixture }] }, design, catalog));
  show('a product not in the library', withFixture({ product: 'mirror-x' }),
    'room: attic_1.scene.json: fixtures.mirror: library: no product mirror-x');
  show('a hand on a product not a glass door', withFixture({ hand: 'left' }),
    'room: attic_1.scene.json: fixtures.mirror: library: mirror-led-600x800: not a glassDoor');
  const tiled = (starts: readonly SurfaceStart[]): string => said(() => rooms.assemble(SHELL,
    { ...SCENE, tiles: { floor: { ...FLOOR, starts } } }, design, catalog));
  show('a surface given no point, one the room has not', tiled([{ surface: 'w9', from: [0, 0] }]),
    'room: attic_1.scene.json: tiles.floor: f: no point; w9: no such surface');
  show('a group the design has not', said(() => rooms.assemble(SHELL,
    { ...SCENE, cabinets: [{ group: 2, offset: [0, 0], front: 'E' }] }, design, catalog)),
  'room: attic_1.scene.json: cabinets: group 2: the design has none');
  show('groups placed, no design', said(() => rooms.assemble(SHELL, SCENE, undefined, catalog)),
    'room: attic_1.scene.json: cabinets: no design');
});

story('No solid in another: what stands in the room as solids, the meetings, its check', () => {
  // prototype: room/assembly.js:247 (meetings), 278 (roomChecks)
  const all = rooms.solids(room, { offset: [0, 0, 0], turn: 0 }, '');
  show('the casing, under the slope, less its niche: its solids\' layer', [...new Set(all
    .filter(each => each.what.startsWith('casing1')).map(each => each.what))], ['casing1 casings']);
  const moved = rooms.solids(room, { offset: [1000, 2000, 3060], turn: 1 }, 'upper/attic_1');
  show('where the room is and named from where the check looks: the mirror',
    moved.find(each => each.what.startsWith('upper/attic_1/mirror'))?.product,
    'upper/attic_1/mirror');
  const solid = (x0: number, x1: number): ReturnType<typeof geometry.solid.of> =>
    geometry.solid.of(box(x0, x1, 0, 100, 0, 100));
  const a: PlacedSolid = { what: 'a plinth', layer: 'plinth', solid: solid(0, 100) };
  const b: PlacedSolid = { what: 'b plinth', layer: 'plinth', solid: solid(99, 200) };
  const c: PlacedSolid = { what: 'c plinth', layer: 'plinth', solid: solid(200, 300) };
  const casing: PlacedSolid = { what: 'casing1 casings', layer: 'casings', solid: solid(0, 300) };
  const riser: PlacedSolid = { what: 'riser riser', layer: 'riser', solid: solid(100, 150) };
  const tap: PlacedSolid = { what: 'tap body', layer: 'tap', solid: solid(0, 50), product: 'tap' };
  const spout: PlacedSolid = { what: 'tap spout', layer: 'tap', solid: solid(40, 90),
    product: 'tap' };
  show('two meeting by 1, two touching: the first pair only',
    rooms.meetings([a, b, c], () => true), ['a plinth × b plinth']);
  show('a casing and what it hides; two parts of one product: no meeting',
    rooms.meetings([casing, riser, tap, spout], () => true), ['casing1 casings × tap body',
      'casing1 casings × tap spout']);
  show('the pairs kept only', rooms.meetings([a, b, casing], (first, second) =>
    first.layer === 'casings' || second.layer === 'casings'),
  ['a plinth × casing1 casings', 'b plinth × casing1 casings']);
  const check = rooms.check(room);
  show('the room\'s own check: its name, what it found', [check.name, check.items],
    ['Room: no solid in another', []]);
});

told();
