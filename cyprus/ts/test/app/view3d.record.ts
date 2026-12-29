// ts/test/app/view3d.record.ts: app/view3d against its record (view3d.record.json, made when it
// agreed with the prototype's proto/app/view3d.js): the site drawn in 3D (the house's model in
// 3D, house/shapes), without a canvas: what is drawn of each group (its layer, floor, group of
// cabinets, room) and look: its meshes and their area; the edges of each layer and floor: their
// length, and those of all edges (two pieces in one plane); the kitchen's moving parts: what
// each does; what covers each room from above. three.js from its package.
// Run: npx tsx ts/test/app/view3d.record.ts > ts/test/app/view3d.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import type { View3d, ViewGroup, ViewLook, Views3d } from '../../api/app/view3d';
import type { Hierarchies } from '../../api/core/hierarchy';
import type { Houses } from '../../api/house/assembly';
import type { HouseShapes } from '../../api/house/shapes';
import type { Catalogs } from '../../api/library/catalog';
import { story } from '../../show';
import { record } from '../record';

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const JS = new URL('js/', ROOT);
const DATA = new URL('data/', ROOT);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { houseShapes }: { readonly houseShapes: HouseShapes } =
  await import(new URL('house/shapes.js', JS).href);
const { hierarchy }: { readonly hierarchy: Hierarchies } =
  await import(new URL('core/hierarchy.js', JS).href);
const { views3d }: { readonly views3d: Views3d } = await import(new URL('app/view3d.js', JS).href);
const rec = await record(import.meta.url);

const app: { readonly view: { readonly sight: never; readonly walk: never } } =
  JSON.parse(await readFile(new URL('app/app.json', DATA), 'utf8'));
const EDGES = { color: '#7d807b', opacity: 0.45 };

const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);
const model3d = hierarchy.create(houseShapes.model3d(house, houseShapes.shapes(model)));
const ours: View3d = views3d.create({ catalog, edges: EDGES, sight: app.view.sight,
  walk: app.view.walk });

/* ================= WHAT IS DRAWN, BY GROUP AND LOOK ================= */

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');
/** a group as a key: its layer, floor, group of cabinets, room */
const groupKey = (group: ViewGroup): string =>
  [group.layer, group.floor, group.cabinets, group.room].map(textOf).join('|');
/** a look as a key: its material, or its product (its core, its photo turned, tiles) */
const lookKey = (look: ViewLook): string =>
  (textOf(look.material) || textOf(look.product)) + (look.bare ? ' bare' : '')
  + (look.turned ? ' turned' : '') + (look.tile ? ' tiles' : '');
/** a mesh's area (m²): its triangles' */
function areaOf(geometry: THREE.BufferGeometry): number {
  const positions = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const corner = (i: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(positions,
    index ? index.getX(i) : i);
  const count = index ? index.count : positions.count;
  let area = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = corner(i);
    area += new THREE.Vector3().subVectors(corner(i + 1), a)
      .cross(new THREE.Vector3().subVectors(corner(i + 2), a)).length() / 2;
  }
  return area / 1e6;
}
/** a set of lines' length (m) */
function lengthOf(geometry: THREE.BufferGeometry): number {
  const positions = geometry.getAttribute('position');
  let length = 0;
  for (let i = 0; i + 1 < positions.count; i += 2) {
    length += new THREE.Vector3().fromBufferAttribute(positions, i)
      .distanceTo(new THREE.Vector3().fromBufferAttribute(positions, i + 1));
  }
  return length / 1000;
}
/** each key's sum, the keys in order */
const sums = (pairs: readonly (readonly [string, number])[]): { [key: string]: number } => {
  const out = new Map<string, number>();
  for (const [key, value] of pairs) out.set(key, (out.get(key) ?? 0) + value);
  return Object.fromEntries([...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
};

/* the site as the page shows it (its root: the lawn, the surfaces, the house), two rooms */
for (const path of ['', 'house/ground/room_356', 'house/upper/bathroom_5']) {
  story(`${path || 'the site'}: what is drawn, by group and look; the edges, by group`, () => {
    ours.show(model3d, path);
    const meshes = ours.meshes();
    const at = path || 'the site';
    rec.check(`${at}: meshes by group and look`, sums(meshes.map(each =>
      [`${groupKey(each.group)} ${lookKey(each.look)}`, 1])));
    rec.check(`${at}: their area (m²)`, sums(meshes.map(each =>
      [`${groupKey(each.group)} ${lookKey(each.look)}`, areaOf(each.mesh.geometry)])));
    const lines = ours.lines();
    rec.check(`${at}: edges: each layer's and floor's length (m)`, sums(lines
      .filter(each => each.all === undefined).map(each =>
        [`${textOf(each.group.layer)}|${textOf(each.group.floor)}`,
          lengthOf(each.lines.geometry)])));
    rec.check(`${at}: all edges: each layer's and floor's length (m)`, sums(lines
      .filter(each => each.all !== undefined).map(each =>
        [`${textOf(each.group.layer)}|${textOf(each.group.floor)}`,
          lengthOf(each.lines.geometry)])));
    rec.check(`${at}: nothing left undrawn`, ours.count().skipped);
  });
}

/* ================= THE KITCHEN'S MOVING PARTS ================= */

story('The kitchen\'s moving parts: each by its key, what it does', () => {
  ours.show(model3d, 'house/ground/room_356');
  rec.check('the kitchen\'s moving parts', ours.movers().map(each => {
    const does = 'direction' in each.mover ? `slides ${each.mover.distance}`
      : `turns ${each.mover.sign * each.mover.travel}`;
    return `${each.key}: ${does}`;
  }).sort());
});

/* ================= WHAT COVERS EACH ROOM ================= */

story('What covers each room from above: the floors over it, the layers wholly over it', () => {
  const floors = ['ground', 'upper', 'attic'];
  for (const floor of model.house.floors) {
    for (const room of floor.rooms) {
      const path = `house/${floor.id}/${room.id}`;
      rec.check(path, [...views3d.coversOf(model3d, path, floors)].sort());
    }
  }
});

await rec.done();
