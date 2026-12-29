// ts/test/core/surfaces.record.ts: core/surfaces against its record (surfaces.record.json,
// made when it agreed with the prototype's proto/core/surfaces.js): a wall of blocks with its
// insulation and its facade (three groups lying against each other), a slab under them, two
// blocks of one group meeting (their joint gone), a sloping roof over it all, one block with a
// raw material; their visible pieces, each plane's area by its group, its material and what
// covers it, and a piece's texture coordinates at its points.
// Run: npx tsx ts/test/core/surfaces.record.ts > ts/test/core/surfaces.record.out

import type { Geometry, Polygon, Vec3 } from '../../api/core/geometry';
import type { Cell, Surfaces } from '../../api/core/surfaces';
import { story } from '../../show';
import { record } from '../record';

console.log('core/surfaces record');

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { surfaces }: { readonly surfaces: Surfaces } =
  await import(new URL('core/surfaces.js', JS).href);
const { geometry }: { readonly geometry: Geometry } =
  await import(new URL('core/geometry.js', JS).href);
const rec = await record(import.meta.url);

/** a solid: a polygon in the y-h plane, along x from x1 to x2 */
interface Prism {
  readonly x1: number;
  readonly x2: number;
  readonly poly: Polygon;
}

const prism = (x1: number, x2: number, y: readonly [number, number],
  h: readonly [number, number]): Prism => ({ x1, x2, poly: [[y[0], h[0]], [y[1], h[0]],
  [y[1], h[1]], [y[0], h[1]]] });
const CELLS: readonly { readonly S: Prism; readonly group: string; readonly material: string;
  readonly raw?: string; readonly edges: boolean }[] = [
  { S: prism(0, 3000, [0, 240], [0, 2600]), group: 'blocks', material: 'block', raw: 'blockRaw',
    edges: true },
  { S: prism(3000, 5000, [0, 240], [0, 2600]), group: 'blocks', material: 'block', edges: true },
  { S: prism(0, 5000, [-150, 0], [0, 2600]), group: 'eps', material: 'eps', edges: true },
  { S: prism(0, 5000, [-170, -150], [0, 2600]), group: 'facade', material: 'render',
    edges: true },
  { S: prism(-500, 5500, [-500, 3000], [-250, 0]), group: 'slab', material: 'concrete',
    edges: true },
  { S: { x1: -500, x2: 5500, poly: [[-500, 2600], [3000, 3600], [3000, 3800], [-500, 2800]] },
    group: 'roof', material: 'tiles', edges: true }
];
const OURS: readonly Cell[] = CELLS.map(cell => ({
  solid: geometry.solid.sweep({ normal: [1, 0, 0], offset: 0 },
    geometry.region.ofPolygon(cell.S.poly), [cell.S.x1, cell.S.x2]),
  group: cell.group, material: cell.material, edges: cell.edges,
  ...(cell.raw === undefined ? {} : { raw: cell.raw }) }));

const ours = surfaces.create().pieces(OURS);

/** a polygon's area in space */
function area(points: readonly Vec3[]): number {
  let sum: Vec3 = [0, 0, 0];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length] ?? point;
    sum = geometry.vector.add(sum, geometry.vector.cross(point, next));
  });
  return Math.hypot(...sum) / 2;
}
/** the area of each plane by its group, its material, what covers it, m² to 0.001 */
function areas(pieces: readonly { readonly points: readonly Vec3[]; readonly normal: Vec3;
  readonly group: string; readonly material: string; readonly cover?: string }[]):
  readonly string[] {
  const sums = new Map<string, number>();
  for (const piece of pieces) {
    const offset = geometry.vector.dot(piece.normal, piece.points[0] ?? [0, 0, 0]);
    const key = [piece.group, piece.material, piece.cover ?? '-',
      piece.normal.map(v => Math.round(v * 1000) / 1000 + 0).join(','), Math.round(offset)]
      .join(' ');
    sums.set(key, (sums.get(key) ?? 0) + area(piece.points));
  }
  return [...sums].map(([key, sum]) => `${key}: ${Math.round(sum / 1000) / 1000}`).sort();
}

story('The visible pieces: each plane\'s area by its group, material, cover', () => {
  rec.check('the planes', areas(ours.map(piece => ({ ...piece,
    points: piece.points.map(p => p.position) }))));
});

story('A piece\'s texture: along x and up its slope', () => {
  const mine = ours.find(piece => piece.group === 'roof' && piece.normal[2] > 0.5);
  const point: Vec3 = [1000, 1000, 2885.714];
  rec.check('the roof\'s top at a point', mine?.uv(point).map(Math.round));
});

await rec.done();
