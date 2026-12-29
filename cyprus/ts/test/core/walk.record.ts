// ts/test/core/walk.record.ts: core/walk against its record (walk.record.json, made when it
// agreed with the prototype's proto/core/walk.js): solids walked: a floor's slab, a step, a
// stair's treads, a wall, a door's leaf (a moving part, open and closed), a roof sloping over
// the room; at every point of a grid (none on an edge: every point 37 mm off the solids' lines),
// where one stands and whether one is blocked.
// Run: npx tsx ts/test/core/walk.record.ts > ts/test/core/walk.record.out

import type { Geometry, Polygon, Vec2 } from '../../api/core/geometry';
import type { Walker, Walks } from '../../api/core/walk';
import { story } from '../../show';
import { record } from '../record';

console.log('core/walk record');

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { walks }: { readonly walks: Walks } = await import(new URL('core/walk.js', JS).href);
const { geometry }: { readonly geometry: Geometry } =
  await import(new URL('core/geometry.js', JS).href);
const rec = await record(import.meta.url);

/** a solid: a polygon in the y-h plane swept along x, from x1 to x2; its mover */
interface Prism {
  readonly x1: number;
  readonly x2: number;
  readonly poly: Polygon;
  readonly mover?: string;
}
const box = (x1: number, x2: number, y: readonly [number, number], h: readonly [number, number],
  mover?: string): Prism => ({ x1, x2,
  poly: [[y[0], h[0]], [y[1], h[0]], [y[1], h[1]], [y[0], h[1]]],
  ...(mover === undefined ? {} : { mover }) });
const SOLIDS: readonly Prism[] = [
  box(0, 6000, [0, 5000], [-250, 0]),
  box(1000, 2000, [1000, 2000], [0, 150]),
  ...[1, 2, 3, 4, 5].map(i => box(4000, 5000, [i * 280, i * 280 + 280], [0, i * 180])),
  box(0, 6000, [4800, 5000], [0, 2600]),
  box(2500, 3300, [3000, 3040], [0, 2070], 'door'),
  { x1: 0, x2: 6000, poly: [[0, 2400], [5000, 1200], [5000, 1400], [0, 2600]] }
];
const ourMap = walks.map(SOLIDS.map(each => ({ solid: geometry.solid.sweep({ normal: [1, 0, 0],
  offset: 0 }, geometry.region.ofPolygon(each.poly), [each.x1, each.x2]),
...(each.mover === undefined ? {} : { mover: each.mover }) })));
const WALKER: Walker = { eye: 1650, low: 1100, step: 220, head: 150, reach: 200 };

const POINTS: readonly Vec2[] = Array.from({ length: 24 }, (_, i) => i).flatMap(i =>
  Array.from({ length: 20 }, (_, j): Vec2 => [i * 250 + 37, j * 250 + 37]));

story('Where one stands, at every point, feet on the floor and on the step', () => {
  for (const feet of [0, 150, 700]) {
    rec.check(`feet at ${feet}: where one stands at each of ${POINTS.length} points`,
      POINTS.map(point => walks.groundAt(ourMap, WALKER, point, feet, new Set()) ?? null));
  }
});

story('Whether one is blocked, the door closed and open', () => {
  for (const open of [new Set<string>(), new Set(['door'])]) {
    rec.check(`the door ${open.size ? 'open' : 'closed'}: blocked at each point`,
      POINTS.map(point => walks.blockedAt(ourMap, WALKER, point, 0, 1800, open)));
  }
});

await rec.done();
