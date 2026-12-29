// ts/test/house/shapes.record.ts: house/shapes against its record (shapes.record.json, made
// when it agreed with the prototype's proto/house/shapes.js): what is drawn of the house (from
// data/house/model.json): every node drawn, each of its looks (a material; on a mover, with it):
// its volume and its box in the node's axes; each inner door's hinge. What stands in a room is
// not the house's.
// Run: npx tsx ts/test/house/shapes.record.ts > ts/test/house/shapes.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box, Face, Geometry, Solid } from '../../api/core/geometry';
import type { Houses } from '../../api/house/assembly';
import type { HouseShapes } from '../../api/house/shapes';
import { story } from '../../show';
import { record } from '../record';

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { houseShapes }: { readonly houseShapes: HouseShapes } =
  await import(new URL('house/shapes.js', JS).href);
const { geometry }: { readonly geometry: Geometry } =
  await import(new URL('core/geometry.js', JS).href);
const rec = await record(import.meta.url);

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const model = await houses.read(new URL('data/house/model.json', ROOT));
const drawn = houseShapes.shapes(model);

/* ================= A LOOK OF A NODE: ITS VOLUME, ITS BOX ================= */

/** what a node's parts of one look fill: their volume, their box (x, y, h low and high) */
interface Filled {
  volume: number;
  readonly box: number[];
}
type Looks = Map<string, Filled>;

const EMPTY = (): Filled => ({ volume: 0, box: [Infinity, -Infinity, Infinity, -Infinity,
  Infinity, -Infinity] });
function fill(looks: Looks, look: string, volume: number, box: readonly number[]): void {
  const filled = looks.get(look) ?? EMPTY();
  filled.volume += volume;
  for (let i = 0; i < 6; i++) {
    const value = box[i] ?? 0;
    filled.box[i] = i % 2 ? Math.max(filled.box[i] ?? value, value)
      : Math.min(filled.box[i] ?? value, value);
  }
  looks.set(look, filled);
}

/** a solid's volume: over its faces (each a fan of triangles from its first corner) */
const volumeOf = (of: Solid): number => geometry.solid.faces(of).reduce((sum: number,
  face: Face) => {
  const [first] = face.points;
  if (first === undefined) return sum;
  let area = 0;
  for (let i = 1; i + 1 < face.points.length; i++) {
    const a = geometry.vector.subtract(face.points[i] ?? first, first);
    const b = geometry.vector.subtract(face.points[i + 1] ?? first, first);
    area += geometry.vector.dot(first, geometry.vector.cross(a, b));
  }
  return sum + area / 6;
}, 0);
const sixOf = (box: Box | undefined): readonly number[] =>
  (box ? [box.x[0], box.x[1], box.y[0], box.y[1], box.h[0], box.h[1]] : []);

const ours = new Map<string, Looks>();
for (const [id, node] of Object.entries(drawn)) {
  if (node.parts.length === 0) continue;
  const looks: Looks = new Map();
  for (const part of node.parts) {
    fill(looks, part.material + (part.mover ? ` on ${part.mover}` : ''), volumeOf(part.solid),
      sixOf(geometry.solid.bounds(part.solid)));
  }
  ours.set(id, looks);
}

const round = (value: number): number => Math.round(value);
const said = (filled: Filled): string =>
  `${round(filled.volume / 1e6)} dm³ ${filled.box.map(round).join()}`;

story('Every node drawn, each of its looks: its volume, its box in the node\'s axes', () => {
  rec.check('each node, each look', Object.fromEntries([...ours].sort(([a], [b]) =>
    (a < b ? -1 : a > b ? 1 : 0)).map(([id, looks]) => [id, Object.fromEntries([...looks]
    .map(([look, filled]) => [look, said(filled)]))])));
});

story('Each inner door\'s hinge', () => {
  rec.check('each inner door\'s hinge', Object.entries(drawn).filter(([, node]) =>
    node.movers.length).map(([id, node]) => [id, node.movers[0]]));
});

await rec.done();
