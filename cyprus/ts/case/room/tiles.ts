// ts/case/room/tiles.ts: the use cases of room/tiles, as a room's scene lays its tiles: a small
// bathroom (a door, a casing against the back wall with a niche, a drain set into the floor),
// its surfaces to tile and its floor's tiles laid from a point outside it; an attic's walls under
// the roof. A surface in its own x, y (a wall along x: the room's x, h; along y: its y, h; level:
// its x, y); into the room's axes by pointOf. Every number expected here is the prototype's
// (room/tiles.js) for the same room.
// Run: npx tsx ts/case/room/tiles.ts > ts/case/room/tiles.out

import type { Box, Rect, Vec2 } from '../../api/core/geometry';
import type { TileModule } from '../../api/library/catalog';
import type { Surface, TileRoom } from '../../api/room/tiles';
import { tiles as implemented } from '../../src/room/tiles';
import { covered, show, story, thrown, told } from '../../show';

const tiles = covered(implemented);

console.log('room/tiles');

const rect = (x: readonly [number, number], y: readonly [number, number]): Rect =>
  ({ x: [x[0], x[1]], y: [y[0], y[1]] });
const box = (x0: number, x1: number, y0: number, y1: number, h0: number, h1: number): Box =>
  ({ x: [x0, x1], y: [y0, y1], h: [h0, h1] });

/** a bathroom 2000 × 1600 under a ceiling 2500 high: a door in the front wall (its doorway to
    the door's line), a casing 900 wide against the back wall, 1100 high, a niche in its front;
    a drain set into the floor */
const BATHROOM: TileRoom = {
  floor: [rect([0, 2000], [0, 1600])],
  ceilingHeight: 2500,
  slopes: [],
  walls: [
    { along: 'x', at: 0, inward: 1, from: 0, to: 2000,
      openings: [{ box: box(300, 1100, -200, 0, 0, 2100), kind: 'door' }] },
    { along: 'y', at: 2000, inward: -1, from: 0, to: 1600, openings: [] },
    { along: 'x', at: 1600, inward: -1, from: 0, to: 2000, openings: [] },
    { along: 'y', at: 0, inward: 1, from: 0, to: 1600, openings: [] }
  ],
  doorways: [rect([300, 1100], [-100, 0])],
  casings: [
    { box: box(0, 900, 1400, 1600, 0, 1100), niches: [box(200, 700, 1400, 1500, 600, 1000)] }
  ],
  setInFloor: [box(1200, 2000, 200, 260, -20, 0)]
};

const TILE: TileModule = { length: 598, width: 298, joint: 2 };

const surfaceOf = (surfaces: readonly Surface[], id: string): Surface => {
  const found = surfaces.find(surface => surface.id === id);
  if (found === undefined) throw new Error(`no surface ${id}`);
  return found;
};

story('A bathroom\'s surfaces: its walls, its casing, its floor', () => {
  // prototype: room/assembly.js:50 (tiledSurfaces); room/tiles.js:104
  const surfaces = tiles.surfaces(BATHROOM);
  show('each, as the scene names it', surfaces.map(surface => `${surface.id} ${surface.name}`), [
    'w1 Wall 1 · along x at y 0', 'w2 Wall 2 · along y at x 2000',
    'w3 Wall 3 · along x at y 1600',
    'w4 Wall 4 · along y at x 0', 'b1s0 Casing 1 · face y−', 'b1s3 Casing 1 · face x+',
    'b1c1s1 Casing 1 · niche 1 · side y+', 'b1c1s2 Casing 1 · niche 1 · side x−',
    'b1c1s3 Casing 1 · niche 1 · side x+', 'b1t Casing 1 · top',
    'b1c1f Casing 1 · niche 1 · floor', 'b1c1t Casing 1 · niche 1 · top', 'f Floor'
  ]);
  const front = surfaceOf(surfaces, 'w1');
  show('the front wall: in x, h at y 0, facing in', [front.facesAlong, front.at, front.facing],
    ['y', 0, 1]);
  show('less its door: beside it, over it (its x: the room\'s x; its y: h)', front.areas, [
    rect([0, 300], [0, 2500]), rect([1100, 2000], [0, 2500]), rect([300, 1100], [2100, 2500])
  ]);
  show('the back wall: less the casing against it', surfaceOf(surfaces, 'w3').areas,
    [rect([900, 2000], [0, 2500]), rect([0, 900], [1100, 2500])]);
  show('the casing\'s front: round its niche\'s mouth', surfaceOf(surfaces, 'b1s0').areas, [
    rect([0, 200], [0, 1100]), rect([700, 900], [0, 1100]),
    rect([200, 700], [0, 600]), rect([200, 700], [1000, 1100])
  ]);
  show('the niche\'s left side: at x 200, facing into it; its x: the room\'s y', (() => {
    const side = surfaceOf(surfaces, 'b1c1s2');
    return [side.facesAlong, side.at, side.facing, side.areas];
  })(), ['x', 200, 1, [rect([1400, 1500], [600, 1000])]]);
  const floor = surfaceOf(surfaces, 'f');
  show('the floor: its own tiles, level at 0, facing up', [floor.tiling, floor.facesAlong,
    floor.at, floor.facing], ['floor', 'h', 0, 1]);
  show('with the doorway, round the drain and the casing', floor.areas, [
    rect([900, 1200], [0, 1600]), rect([1200, 2000], [0, 200]), rect([1200, 2000], [260, 1600]),
    rect([0, 900], [0, 1400]), rect([300, 1100], [-100, 0])
  ]);
  show('its outlines: each area, nothing over it', tiles.outlines(floor).length, 5);
});

story('The floor\'s tiles, laid from a point outside the room', () => {
  // prototype: room/assembly.js:63, 64, 56 (layTiles, edgeCuts, SHIFT); room/tiles.js:33, 72
  const floor = surfaceOf(tiles.surfaces(BATHROOM), 'f');
  const from: Vec2 = [-150, -40];
  const grid = tiles.lay(floor, TILE, { lengthAlong: 'x', pattern: 'grid', from });
  show('598 × 298 along x, a grid: counted', grid.count,
    { area: 3.05, tiles: 26, whole: 8, cut: 18 });
  show('the least piece at each edge (low x, y; high x, y)', tiles.edgeCuts(grid.pieces),
    { low: [448, 58], high: [350, 140] });
  show('the first piece: in the doorway, cut from row −1', grid.pieces[0], {
    rect: rect([300, 448], [-100, -42]), row: -1, column: 0, corner: [-150, -340], whole: false
  });
  const half = tiles.lay(floor, TILE, { lengthAlong: 'x', pattern: 'half', from });
  show('a half bond: each row moved half a tile', tiles.rowShift('half'), 0.5);
  show('counted', half.count, { area: 3.05, tiles: 27, whole: 10, cut: 17 });
  show('its edges', tiles.edgeCuts(half.pieces), { low: [148, 58], high: [50, 140] });
  const along = tiles.lay(floor, TILE, { lengthAlong: 'y', pattern: 'grid', from });
  show('along y: counted', along.count, { area: 3.05, tiles: 28, whole: 8, cut: 20 });
  show('its edges', tiles.edgeCuts(along.pieces), { low: [148, 58], high: [50, 440] });
  show('a third bond moves a row a third', tiles.rowShift('third'), 1 / 3);
  // prototype: room/tiles.js:24 (PATTERNS); app/finish.js:32 (the patterns to choose)
  show('the patterns to choose', tiles.patterns(), ['grid', 'half', 'third', 'quarter']);
});

/** an attic 3000 × 3000 under a ceiling 2600 high, its roof rising from 1000 at y 0 */
const ATTIC: TileRoom = {
  floor: [rect([0, 3000], [0, 3000])],
  ceilingHeight: 2600,
  slopes: [{ height: 1000, rise: 0.8 }],
  walls: [
    { along: 'x', at: 0, inward: 1, from: 0, to: 3000, openings: [] },
    { along: 'y', at: 3000, inward: -1, from: 0, to: 3000, openings: [] },
    { along: 'x', at: 3000, inward: -1, from: 0, to: 3000, openings: [] },
    { along: 'y', at: 0, inward: 1, from: 0, to: 3000, openings: [] }
  ],
  doorways: [],
  casings: [],
  setInFloor: []
};

story('An attic\'s walls, under the roof', () => {
  // prototype: room/assembly.js:67 (under, pointOf); room/tiles.js:119 (roof)
  const surfaces = tiles.surfaces(ATTIC);
  show('the low wall: up to the roof over it, 1000', tiles.outlines(surfaceOf(surfaces, 'w1')),
    [[[0, 0], [3000, 0], [3000, 1000], [0, 1000]]]);
  const side = surfaceOf(surfaces, 'w2');
  show('a side wall: under the slope, then the ceiling', tiles.outlines(side),
    [[[0, 0], [3000, 0], [3000, 2600], [2000, 2600], [0, 1000]]]);
  show('the high wall: up to the ceiling', tiles.outlines(surfaceOf(surfaces, 'w3')),
    [[[0, 0], [3000, 0], [3000, 2600], [0, 2600]]]);
  show('the side wall\'s corner under the roof, in the room', tiles.pointOf(side, [2000, 2600]),
    [3000, 2000, 2600]);
  const laid = tiles.lay(side, TILE, { lengthAlong: 'x', pattern: 'grid', from: [0, 0] });
  show('its tiles, lying along it from its corner: counted', laid.count,
    { area: 6.2, tiles: 39, whole: 30, cut: 9 });
  show('its edges', tiles.edgeCuts(laid.pieces), { low: [598, 298], high: [598, 200] });
});

story('The edges of nothing laid; a point of the floor in the room', () => {
  const floor = surfaceOf(tiles.surfaces(BATHROOM), 'f');
  show('the edges of nothing laid', thrown(() => tiles.edgeCuts([])), 'throws');
  show('a floor\'s point in the room: on the floor', tiles.pointOf(floor, [500, 700]),
    [500, 700, 0]);
});

told();
