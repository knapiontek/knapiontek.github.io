// ts/test/room/tiles.record.ts: room/tiles against its record (tiles.record.json, made when it
// agreed with the prototype's proto/room/tiles.js), on rooms written here: each surface (its
// id, name, tiling, plane, its areas), each outline (in the surface, in the room), the tiles
// laid on it in each pattern and both ways (every piece and its outline, the count), the cuts
// at its edges.
// Run: npx tsx ts/test/room/tiles.record.ts > ts/test/room/tiles.record.out

import type { Box, Rect, Vec2 } from '../../api/core/geometry';
import type { TileModule } from '../../api/library/catalog';
import type { Pattern, TileRoom, Tiles } from '../../api/room/tiles';
import { story } from '../../show';
import { record } from '../record';

/** the module as the browser runs it: js/, compiled from src/, seen through its contract */
const COMPILED = new URL('../../../js/room/tiles.js', import.meta.url).href;
const { tiles }: { readonly tiles: Tiles } = await import(COMPILED);
const rec = await record(import.meta.url);

/* ================= THE ROOMS ================= */

const rect = (x: readonly [number, number], y: readonly [number, number]): Rect =>
  ({ x: [x[0], x[1]], y: [y[0], y[1]] });
const box = (x0: number, x1: number, y0: number, y1: number, h0: number, h1: number): Box =>
  ({ x: [x0, x1], y: [y0, y1], h: [h0, h1] });

/** a bathroom: four walls, a door and a window, a casing against the back wall with a niche, a
    casing standing free; a drain set into the floor; a doorway */
const BATHROOM: TileRoom = {
  floor: [rect([0, 3000], [0, 2500])],
  ceilingHeight: 2600,
  slopes: [],
  walls: [
    { along: 'x', at: 0, inward: 1, from: 0, to: 3000,
      openings: [{ box: box(400, 1200, -200, 0, 0, 2100), kind: 'door' }] },
    { along: 'y', at: 3000, inward: -1, from: 0, to: 2500,
      openings: [{ box: box(3000, 3200, 900, 1700, 1000, 2200), kind: 'window' }] },
    { along: 'x', at: 2500, inward: -1, from: 0, to: 3000, openings: [] },
    { along: 'y', at: 0, inward: 1, from: 0, to: 2500, openings: [] }
  ],
  doorways: [rect([400, 1200], [-100, 0])],
  casings: [
    { box: box(0, 1200, 2300, 2500, 0, 1200), niches: [box(300, 900, 2300, 2420, 800, 1100)] },
    { box: box(1800, 2200, 1000, 1400, 0, 900), niches: [] }
  ],
  setInFloor: [box(1500, 2500, 100, 160, -20, 0)]
};

/** an attic room under the roof: an L of a floor, two slopes, a casing on the floor */
const ATTIC: TileRoom = {
  floor: [rect([0, 4000], [0, 3000]), rect([0, 1500], [3000, 4200])],
  ceilingHeight: 2700,
  slopes: [{ height: 900, rise: 0.8 }, { height: 4300, rise: -0.7 }],
  walls: [
    { along: 'x', at: 0, inward: 1, from: 0, to: 4000, openings: [] },
    { along: 'y', at: 4000, inward: -1, from: 0, to: 3000, openings: [] },
    { along: 'x', at: 3000, inward: -1, from: 1500, to: 4000, openings: [] },
    { along: 'y', at: 1500, inward: -1, from: 3000, to: 4200, openings: [] },
    { along: 'x', at: 4200, inward: -1, from: 0, to: 1500, openings: [] },
    { along: 'y', at: 0, inward: 1, from: 0, to: 4200,
      openings: [{ box: box(-200, 0, 1000, 1900, 0, 2000), kind: 'door' }] }
  ],
  doorways: [],
  casings: [{ box: box(2600, 4000, 0, 600, 0, 700), niches: [box(3000, 3600, 0, 300, 200, 600)] }],
  setInFloor: []
};

const ROOMS: readonly (readonly [string, TileRoom])[] = [['bathroom', BATHROOM], ['attic', ATTIC]];

const TILE: TileModule = { length: 598, width: 298, joint: 2 };
const PATTERNS: readonly Pattern[] = ['grid', 'half', 'third', 'quarter'];

for (const [name, room] of ROOMS) {
  const ours = tiles.surfaces(room);
  story(`The ${name}'s surfaces`, () => {
    rec.check(`${name}: the surfaces`, ours);
    for (const surface of ours) {
      const outlines = tiles.outlines(surface);
      rec.check(`${name} ${surface.id}: outlines`, outlines);
      rec.check(`${name} ${surface.id}: outlines in the room`,
        outlines.map(outline => outline.map(point => tiles.pointOf(surface, point))));
    }
  });
  story(`The ${name}'s tiles: each pattern, both ways`, () => {
    for (const surface of ours) {
      for (const pattern of PATTERNS) {
        const ways: readonly ('x' | 'y')[] = ['x', 'y'];
        for (const lengthAlong of ways) {
          const from: Vec2 = [-137, 41];
          const laid = tiles.lay(surface, TILE, { lengthAlong, pattern, from });
          const what = `${name} ${surface.id} ${pattern} along ${lengthAlong}`;
          rec.check(`${what}: count`, laid.count);
          rec.check(`${what}: pieces`, laid.pieces);
          if (laid.pieces.length > 0) rec.check(`${what}: edge cuts`, tiles.edgeCuts(laid.pieces));
        }
      }
    }
  });
}

await rec.done();
