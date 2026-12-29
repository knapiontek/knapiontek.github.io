// ts/test/app/view3d.parity.ts: app/view3d against the prototype: the site drawn in 3D, the
// prototype's (proto/app/view3d.js, its house assembled by its own modules) and the module's
// (the house's model in 3D, house/shapes), both without a canvas. Their faces are cut into
// pieces differently, so compared: what is drawn of each group (its layer, floor, group of
// cabinets, room) and look: its meshes and their area; the edges of each layer and floor: their
// length, within 6% (a line where two pieces meet split or not); the kitchen's moving parts: what
// each does; what covers each room from above. A front panel's edges the cut list does not
// lacquer: the module's bare, as cut (the prototype's lacquered): compared in its board's look.
// The lamps and the hood are drawn in the library's own forms (library/shapes: a
// visualization, not the prototype's): not compared. three.js from its package for both (the
// prototype's from its CDN: here the same, by a hook on the import). The prototype is only
// read.
// Run: npx tsx ts/test/app/view3d.parity.ts > ts/test/app/view3d.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import type { View3d, ViewGroup, ViewLook, Views3d } from '../../api/app/view3d';
import type { Hierarchies } from '../../api/core/hierarchy';
import type { Houses } from '../../api/house/assembly';
import type { HouseShapes } from '../../api/house/shapes';
import type { Catalogs } from '../../api/library/catalog';
import { show, story } from '../../show';

/* the prototype's three.js, from its CDN: here the package's */
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.187.0/';
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(`${CDN}examples/jsm/`)) {
      return next(`three/addons/${specifier.slice(`${CDN}examples/jsm/`.length)
        .replace('/+esm', '')}`, context);
    }
    return next(specifier.startsWith(CDN) ? 'three' : specifier, context);
  }
});

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const JS = new URL('js/', ROOT);
const DATA = new URL('data/', ROOT);
const PROTO = new URL('proto/', ROOT);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { houseShapes }: { readonly houseShapes: HouseShapes } =
  await import(new URL('house/shapes.js', JS).href);
const { hierarchy }: { readonly hierarchy: Hierarchies } =
  await import(new URL('core/hierarchy.js', JS).href);
const { views3d }: { readonly views3d: Views3d } = await import(new URL('app/view3d.js', JS).href);

/** what the prototype gives, as it gives it */
type PrototypeRecord = { readonly [field: string]: unknown };
interface PrototypeView {
  show(hierarchy: unknown, node: unknown): void;
  meshes(): readonly unknown[];
  lines(): readonly unknown[];
  movers(): readonly unknown[];
  count(): PrototypeRecord;
}
interface PrototypeHierarchy {
  node(path: string): unknown;
  walk(visit: (node: PrototypeRecord) => void): void;
  path(node: unknown): string;
}
interface PrototypeModules {
  createView3d(options: PrototypeRecord): PrototypeView;
  coversOf(hierarchy: unknown, path: string, floors: readonly string[]): readonly string[];
}
const prototypeView: PrototypeModules = await import(new URL('app/view3d.js', PROTO).href);
const prototypeHouse: {
  assembleHouse(catalog: unknown): Promise<{ readonly hierarchy: PrototypeHierarchy }>
} = await import(new URL('house/assembly.js', PROTO).href);
const prototypeLibrary: { openCatalog(): Promise<unknown> } =
  await import(new URL('library/catalog.js', PROTO).href);

const app: { readonly view: { readonly sight: never; readonly walk: never } } =
  JSON.parse(await readFile(new URL('app/app.json', PROTO), 'utf8'));
const EDGES = { color: '#7d807b', opacity: 0.45 };

const theirCatalog = await prototypeLibrary.openCatalog();
const { hierarchy: theirHouse } = await prototypeHouse.assembleHouse(theirCatalog);
const theirs = prototypeView.createView3d({ catalog: theirCatalog, edges: EDGES,
  sight: app.view.sight, walker: app.view.walk });

const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);
const model3d = hierarchy.create(houseShapes.model3d(house, houseShapes.shapes(model)));
const ours: View3d = views3d.create({ catalog, edges: EDGES, sight: app.view.sight,
  walk: app.view.walk });

/* ================= WHAT IS DRAWN, BY GROUP AND LOOK ================= */

const isRecord = (value: unknown): value is PrototypeRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');
/** a group as a key: its layer, floor, group of cabinets, room */
const groupKey = (group: ViewGroup | PrototypeRecord): string =>
  [group.layer, group.floor, group.cabinets, group.room].map(textOf).join('|');
/** a look as a key: its material, or its product (its core, its photo turned, tiles) */
const lookKey = (look: ViewLook | PrototypeRecord): string =>
  (textOf(look.material) || textOf(look.product)) + (look.bare ? ' bare' : '')
  + (look.turned ? ' turned' : '') + (look.tile ? ' tiles' : '');
/** a geometry of the prototype's (its three.js its own copy of the package): its points, its
    triangles' corners, as ours */
function geometryOf(object: PrototypeRecord): THREE.BufferGeometry {
  const made = new THREE.BufferGeometry();
  const geometry = isRecord(object.geometry) ? object.geometry : {};
  const attributes = isRecord(geometry.attributes) ? geometry.attributes : {};
  const position = isRecord(attributes.position) ? attributes.position.array : undefined;
  if (position instanceof Float32Array) {
    made.setAttribute('position', new THREE.BufferAttribute(position, 3));
  }
  const index = isRecord(geometry.index) ? geometry.index.array : undefined;
  if (index instanceof Uint16Array || index instanceof Uint32Array) {
    made.setIndex(new THREE.BufferAttribute(index, 1));
  }
  return made;
}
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
type Totals = Map<string, { meshes: number; area: number }>;
const add = (totals: Totals, key: string, area: number): void => {
  const total = totals.get(key) ?? { meshes: 0, area: 0 };
  total.meshes++;
  total.area += area;
  totals.set(key, total);
};
const lengths = (into: Map<string, number>, key: string, length: number): void => {
  into.set(key, (into.get(key) ?? 0) + length);
};

function drawn(path: string): { readonly meshes: Totals; readonly lines: Map<string, number>;
  readonly theirMeshes: Totals; readonly theirLines: Map<string, number> } {
  ours.show(model3d, path);
  theirs.show(theirHouse, theirHouse.node(path));
  const meshes: Totals = new Map();
  for (const each of ours.meshes()) {
    add(meshes, `${groupKey(each.group)} ${lookKey(each.look)}`, areaOf(each.mesh.geometry));
  }
  const theirMeshes: Totals = new Map();
  for (const mesh of theirs.meshes()) {
    if (!isRecord(mesh) || !isRecord(mesh.userData)) continue;
    const look = isRecord(mesh.userData.look) ? mesh.userData.look : {};
    add(theirMeshes, `${groupKey(mesh.userData)} ${lookKey(look)}`, areaOf(geometryOf(mesh)));
  }
  const lines = new Map<string, number>();
  /* the prototype's lines say their layer and floor only */
  for (const each of ours.lines()) {
    lengths(lines, `${textOf(each.group.layer)}|${textOf(each.group.floor)}`,
      lengthOf(each.lines.geometry));
  }
  const theirLines = new Map<string, number>();
  for (const each of theirs.lines()) {
    if (!isRecord(each) || !isRecord(each.userData)) continue;
    lengths(theirLines, `${textOf(each.userData.layer)}|${textOf(each.userData.floor)}`,
      lengthOf(geometryOf(each)));
  }
  return { meshes, lines, theirMeshes, theirLines };
}

/** the layers drawn in the library's own forms: not compared */
const OWN_FORMS: readonly string[] = ['downlights', 'pendants', 'hood'];
const compared = <Value>(totals: Map<string, Value>): Map<string, Value> =>
  new Map([...totals].filter(([key]) => !OWN_FORMS.includes(key.split('|')[0] ?? '')));

/** a front panel's faces as the prototype draws them: its bare edges (the module's: those
    the cut list does not lacquer, as cut) in its board's look */
function lacquered(totals: Map<string, { meshes: number; area: number }>):
  Map<string, { meshes: number; area: number }> {
  const out = new Map<string, { meshes: number; area: number }>();
  for (const [key, total] of totals) {
    const as = key.startsWith('frontPanels|') && key.endsWith(' bare') ? key.slice(0, -5) : key;
    const known = out.get(as);
    out.set(as, known ? { meshes: known.meshes, area: known.area + total.area } : total);
  }
  return out;
}

/** each key of either: the ours and the prototype's, where they differ (more than a hundredth) */
function differences<Value>(mine: Map<string, Value>, their: Map<string, Value>,
  same: (first: Value | undefined, second: Value | undefined) => boolean): readonly string[] {
  return [...new Set([...mine.keys(), ...their.keys()])].sort()
    .filter(key => !same(mine.get(key), their.get(key)))
    .map(key => `${key}: ${JSON.stringify(mine.get(key))} / ${JSON.stringify(their.get(key))}`);
}
const near = (first: number | undefined, second: number | undefined): boolean =>
  first !== undefined && second !== undefined && Math.abs(first - second) < 0.01;
const within = (first: number | undefined, second: number | undefined): boolean =>
  first !== undefined && second !== undefined && Math.abs(first - second) <= 0.06 * second;
const sameTotal = (first: { meshes: number; area: number } | undefined,
  second: { meshes: number; area: number } | undefined): boolean =>
  first !== undefined && second !== undefined && near(first.area, second.area);

/* the site as the page shows it (its root: the lawn, the surfaces, the house), two rooms */
for (const path of ['', 'house/ground/room_356', 'house/upper/bathroom_5']) {
  story(`${path || 'the site'}: what is drawn, by group and look; the edges, by group`, () => {
    const { meshes, lines, theirMeshes, theirLines } = drawn(path);
    show('groups and looks drawn', compared(lacquered(meshes)).size,
      compared(lacquered(theirMeshes)).size);
    show('their area (m²): each the prototype\'s',
      differences(compared(lacquered(meshes)), compared(lacquered(theirMeshes)), sameTotal), []);
    show('edges: each layer\'s and floor\'s length (m) the prototype\'s',
      differences(compared(lines), compared(theirLines), within), []);
    show('nothing left undrawn', ours.count().skipped, theirs.count().skipped);
  });
}

/* ================= THE KITCHEN'S MOVING PARTS ================= */

story('The kitchen\'s moving parts: each by its key, what it does', () => {
  ours.show(model3d, 'house/ground/room_356');
  theirs.show(theirHouse, theirHouse.node('house/ground/room_356'));
  /* the fridge's node: the prototype's fridge, the module's fridgeFreezer (room/cabinets) */
  const mine = ours.movers().map(each => {
    const does = 'direction' in each.mover ? `slides ${each.mover.distance}`
      : `turns ${each.mover.sign * each.mover.travel}`;
    return `${each.key.replace('/fridgeFreezer#', '/fridge#')}: ${does}`;
  }).sort();
  const their = theirs.movers().filter(isRecord).map(each => {
    const mover = isRecord(each.m) ? each.m : {};
    const travel = typeof mover.travel === 'number' ? mover.travel : NaN;
    const sign = typeof mover.sign === 'number' ? mover.sign : 1;
    return `${textOf(each.key)}: ${mover.slide ? `slides ${travel}` : `turns ${sign * travel}`}`;
  }).sort();
  show('as many', mine.length, their.length);
  show('each the prototype\'s', mine.filter(each => !their.includes(each)), []);
});

/* ================= WHAT COVERS EACH ROOM ================= */

story('What covers each room from above: the floors over it, the layers wholly over it', () => {
  const floors = ['ground', 'upper', 'attic'];
  const rooms: string[] = [];
  theirHouse.walk(node => { if (node.area !== undefined) rooms.push(theirHouse.path(node)); });
  for (const path of rooms) {
    show(path, [...views3d.coversOf(model3d, path, floors)].sort(),
      [...prototypeView.coversOf(theirHouse, path, floors)].sort());
  }
});
