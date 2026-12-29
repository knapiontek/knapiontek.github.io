// ts/test/house/shapes.parity.ts: house/shapes against the prototype: what is drawn of the house,
// the prototype's (proto/house/shapes.js, run by its assembly from its model.json; the site's
// lawn and surfaces: its assembly's) and the module's (from data/house/model.json). Their pieces
// are cut differently (the prototype gives each convex prism, the module a solid of its pieces),
// so compared: every node drawn, each of its looks (a material; on a mover, with it): its
// volume and its box in the node's axes; each inner door's hinge. What stands in a room is not
// the house's; an outer door, drawn by its leaves and windows, has no parts of its own. The
// prototype is only read.
// Run: npx tsx ts/test/house/shapes.parity.ts > ts/test/house/shapes.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box, Face, Geometry, Solid } from '../../api/core/geometry';
import type { Houses } from '../../api/house/assembly';
import type { HouseShapes } from '../../api/house/shapes';
import { show, story } from '../../show';

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { houseShapes }: { readonly houseShapes: HouseShapes } =
  await import(new URL('house/shapes.js', JS).href);
const { geometry }: { readonly geometry: Geometry } =
  await import(new URL('core/geometry.js', JS).href);

/** what the prototype's modules give, as they give them */
interface PrototypeNode {
  readonly id: string;
  readonly [field: string]: unknown;
}
interface PrototypeHierarchy {
  readonly root: PrototypeNode;
  walk(visit: (node: PrototypeNode) => void): void;
  chain(node: PrototypeNode): readonly PrototypeNode[];
}
interface PrototypeHouse {
  assembleHouse(catalog: unknown): Promise<{ readonly hierarchy: PrototypeHierarchy }>;
}
interface PrototypeCatalog {
  openCatalog(): Promise<unknown>;
}

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const PROTO = new URL('proto/', ROOT);
const prototypeHouse: PrototypeHouse = await import(new URL('house/assembly.js', PROTO).href);
const prototypeLibrary: PrototypeCatalog = await import(new URL('library/catalog.js', PROTO).href);
const theirs = await prototypeHouse.assembleHouse(await prototypeLibrary.openCatalog());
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

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const numbers = (value: unknown): readonly number[] =>
  (Array.isArray(value) ? value.map(item => (typeof item === 'number' ? item : NaN)) : []);
const records = (value: unknown): readonly PrototypeRecord[] =>
  (Array.isArray(value) ? value.filter(isRecord) : []);

/** the rooms: the nodes with an area */
const inRoom = (chain: readonly PrototypeNode[]): boolean =>
  chain.slice(0, -1).some(each => each.area !== undefined);
const theirLooks = new Map<string, Looks>();
const theirHinges = new Map<string, readonly PrototypeRecord[]>();
/** a node's looks, the prototype's; its walk visits no root: the site, given here */
function theirNode(node: PrototypeNode): void {
  if (inRoom(theirs.hierarchy.chain(node)) || node.area !== undefined) return;
  const parts = records(node.parts);
  const prisms = parts.filter(part => part.form === 'prism');
  const boxes = parts.filter(part => part.form === 'box');
  if (prisms.length || boxes.length) {
    const looks: Looks = new Map();
    for (const part of boxes) {
      /* a box: x, y, h low and high (the site's lawn and surfaces) */
      const [x1 = 0, x2 = 0, y1 = 0, y2 = 0, h1 = 0, h2 = 0] = numbers(part.box);
      fill(looks, String(part.material), (x2 - x1) * (y2 - y1) * (h2 - h1),
        [x1, x2, y1, y2, h1, h2]);
    }
    for (const part of prisms) {
      /* a prism: its section over y, h (a polygon) swept along x */
      const poly = (Array.isArray(part.poly) ? part.poly : []).map(numbers);
      let area = 0;
      poly.forEach((point, i) => {
        const next = poly[(i + 1) % poly.length] ?? point;
        area += (point[0] ?? 0) * (next[1] ?? 0) - (next[0] ?? 0) * (point[1] ?? 0);
      });
      const [x1 = 0, x2 = 0] = numbers(part.x);
      const ys = poly.map(point => point[0] ?? 0);
      const hs = poly.map(point => point[1] ?? 0);
      fill(looks, String(part.material) + (part.mover ? ` on ${String(part.mover)}` : ''),
        Math.abs(area) / 2 * (x2 - x1),
        [x1, x2, Math.min(...ys), Math.max(...ys), Math.min(...hs), Math.max(...hs)]);
    }
    theirLooks.set(node.id, looks);
  }
  if (node.type === 'door') theirHinges.set(node.id, records(node.movers));
}
theirNode(theirs.hierarchy.root);
theirs.hierarchy.walk(theirNode);

/* ================= WHAT IS DRAWN ================= */

const round = (value: number): number => Math.round(value);
const said = (filled: Filled | undefined): string => (filled
  ? `${round(filled.volume / 1e6)} dm³ ${filled.box.map(round).join()}` : 'none');

story('Every node drawn, each of its looks: its volume, its box in the node\'s axes', () => {
  const ids = [...new Set([...ours.keys(), ...theirLooks.keys()])].sort();
  show('the same nodes drawn', ids.filter(id => !ours.has(id) || !theirLooks.has(id)), []);
  const differ: string[] = [];
  let looks = 0;
  for (const id of ids) {
    const mine = ours.get(id) ?? new Map<string, Filled>();
    const their = theirLooks.get(id) ?? new Map<string, Filled>();
    for (const look of new Set([...mine.keys(), ...their.keys()])) {
      looks++;
      const a = mine.get(look);
      const b = their.get(look);
      const same = a !== undefined && b !== undefined
        && Math.abs(a.volume - b.volume) <= Math.max(1000, b.volume * 1e-6)
        && a.box.every((value, i) => Math.abs(value - (b.box[i] ?? NaN)) < 1);
      if (!same) differ.push(`${id}, ${look}: ${said(a)} vs ${said(b)}`);
    }
  }
  show('each look as the prototype\'s', differ, []);
  show('nodes, looks compared', [ours.size, looks], [theirLooks.size, looks]);
});

story('Each inner door\'s hinge, as the prototype\'s', () => {
  const hinge = (mover: PrototypeRecord | undefined): string => (mover
    ? `${String(mover.id)} ${numbers(mover.pivot).map(round).join()} ${numbers(mover.axis)
      .join()} ${String(mover.sign)} ${String(mover.travel)}` : 'none');
  const differ = [...theirHinges].filter(([id, movers]) => {
    const mine = drawn[id]?.movers[0];
    return hinge(movers[0]) !== (mine ? hinge({ ...mine }) : 'none');
  }).map(([id]) => id);
  show('the same hinges', differ, []);
  show('inner doors compared', theirHinges.size, 11);
});
