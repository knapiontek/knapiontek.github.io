// ts/test/house/assembly.parity.ts: house/assembly against the prototype: the prototype's house
// (proto/house/assembly.js, from its model.json) and the module's (from data/house/model.json,
// the same house in its version 2). Compared: every node of the house (its path, its box in the
// site), but what stands in a room (room/assembly's own parity); each room's shell (its ceiling,
// the roof's slopes over it, its walls and their openings, its doorways: the prototype's
// roomFacts); the rooms assembled (each node under a room: its path; what stands in a room as
// room/assembly's parity has it, in the same shells) and the problems; the menu's places; the
// checks, no solid in another: each room's own (room/assembly), the house's, each meeting. The
// prototype is only read.
// Run: npx tsx ts/test/house/assembly.parity.ts > ts/test/house/assembly.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box } from '../../api/core/geometry';
import type { Hierarchies, Node } from '../../api/core/hierarchy';
import type { Houses, HouseNode } from '../../api/house/assembly';
import type { HouseShapes } from '../../api/house/shapes';
import type { Catalogs } from '../../api/library/catalog';
import type { RoomNode, Rooms } from '../../api/room/assembly';
import { show, story } from '../../show';

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { houseShapes }: { readonly houseShapes: HouseShapes } =
  await import(new URL('house/shapes.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { rooms }: { readonly rooms: Rooms } = await import(new URL('room/assembly.js', JS).href);
const { hierarchy }: { readonly hierarchy: Hierarchies } =
  await import(new URL('core/hierarchy.js', JS).href);

/** what the prototype's modules give, as they give them */
interface PrototypeNode {
  readonly id: string;
  readonly type?: string;
  readonly children?: readonly PrototypeNode[];
  readonly [field: string]: unknown;
}
interface PrototypeHierarchy {
  readonly root: PrototypeNode;
  node(path: string): PrototypeNode | undefined;
  walk(visit: (node: PrototypeNode) => void): void;
  box(node: PrototypeNode): readonly number[];
  chain(node: PrototypeNode): readonly PrototypeNode[];
}
interface PrototypeHouse {
  assembleHouse(catalog: unknown): Promise<{
    readonly hierarchy: PrototypeHierarchy;
    readonly problems: readonly PrototypeRecord[];
  }>;
  placesOf(hierarchy: unknown): readonly PrototypeRecord[];
  houseChecks(hierarchy: unknown, site: unknown, catalog: unknown): readonly PrototypeRecord[];
}
interface PrototypeRoom {
  roomChecks(hierarchy: unknown, room: unknown, catalog: unknown): readonly PrototypeRecord[];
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
const prototypeRoom: PrototypeRoom = await import(new URL('room/assembly.js', PROTO).href);
const theirCatalog = await prototypeLibrary.openCatalog();
const theirs = await prototypeHouse.assembleHouse(theirCatalog);
const catalog = await catalogs.open(new URL('data/library/', ROOT));
const model = await houses.read(new URL('data/house/model.json', ROOT));
const ours = houses.assemble(model, await houses.readRooms(model, new URL('data/room/', ROOT)),
  catalog);
const tree = hierarchy.create(ours.tree);
/** each room's floor, by its id */
const places = new Map(houses.places(model).flatMap(floor =>
  floor.rooms.map(room => [room.id, floor.id])));

/* ================= THE PROTOTYPE'S VALUES ================= */

function isRecord(value: unknown): value is PrototypeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function numbers(value: unknown): readonly number[] {
  return Array.isArray(value) ? value.map(item => (typeof item === 'number' ? item : NaN)) : [];
}
function records(value: unknown): readonly PrototypeRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}
const round = (value: number): number => Math.round(value * 100) / 100;
const six = (box: Box | undefined): string =>
  (box ? [...box.x, ...box.y, ...box.h].map(round).join() : '');

/* ================= THE NODES OF THE HOUSE ================= */

type Ours = Node<HouseNode | RoomNode>;
const pathOf = (node: Ours): string => node.path;
/** the rooms: the nodes with an area */
const inRoom = (chain: readonly PrototypeNode[]): boolean =>
  chain.slice(0, -1).some(each => each.area !== undefined);

const theirNodes = new Map<string, string>();
const theirRooms = new Map<string, PrototypeNode>();
theirs.hierarchy.walk(node => {
  const chain = theirs.hierarchy.chain(node);
  if (node.area !== undefined) theirRooms.set(node.id, node);
  if (inRoom(chain)) return;
  theirNodes.set(chain.map(each => each.id).join('/'), numbers(theirs.hierarchy.box(node))
    .map(round).join());
});
const ourNodes = new Map<string, string>();
const roomPaths = new Set(tree.nodes().filter(node => node.data.kind === 'room').map(pathOf));
for (const node of tree.nodes()) {
  const chain = tree.chain(node);
  if (node === tree.root || chain.slice(0, -1).some(each => roomPaths.has(each.path))) continue;
  ourNodes.set(`site${node.path ? `/${node.path}` : ''}`, six(tree.box(node)));
}

story('Every node of the house: its path, its box in the site', () => {
  const paths = [...new Set([...theirNodes.keys(), ...ourNodes.keys()])];
  show('the same nodes', paths.filter(path => !theirNodes.has(path) || !ourNodes.has(path)), []);
  show('each box as the prototype\'s', paths.filter(path =>
    theirNodes.get(path) !== ourNodes.get(path))
    .map(path => `${path}: ${ourNodes.get(path)} vs ${theirNodes.get(path)}`), []);
  show('nodes compared', ourNodes.size, theirNodes.size);
});

/* ================= EACH ROOM'S SHELL ================= */

for (const node of tree.nodes()) {
  const data = node.data;
  if (data.kind !== 'room') continue;
  const their = theirRooms.get(node.id);
  story(`${node.id}: its shell as the prototype's roomFacts`, () => {
    const { shell } = data;
    show('its ceiling', round(shell.ceilingHeight), round(Number(their?.ceilingHeight)));
    show('the roof\'s slopes over it', shell.slopes.map(slope =>
      [round(slope.height), round(slope.rise)]), records(their?.slopes).map(slope =>
      [round(Number(slope.a)), round(Number(slope.s))]));
    show('its walls, each with its openings', shell.walls.map(wall => ({
      along: wall.along, at: round(wall.at), inward: wall.inward, from: round(wall.from),
      to: round(wall.to),
      openings: wall.openings.map(opening => `${opening.kind} ${six(opening.box)}`)
    })), records(their?.walls).map(wall => ({
      along: wall.axis === 0 ? 'x' : 'y', at: round(Number(wall.at)), inward: wall.inward,
      from: round(Number(wall.from)), to: round(Number(wall.to)),
      openings: records(wall.openings).map(opening => {
        const box = numbers(opening.box).map(round);
        return `${String(opening.type)} ${box.join()}`;
      })
    })));
    show('its doorways', shell.doorways.map(rect => [...rect.x, ...rect.y].map(round)),
      (Array.isArray(their?.doorways) ? their.doorways : []).map(numbers)
        .map(rect => rect.map(round)));
  });
}

/* ================= THE ROOMS ASSEMBLED ================= */

story('What stands in each room: its nodes, as the prototype\'s', () => {
  /* the ids renamed on purpose: the fridge-freezer's node, a casing (the prototype's built-in) */
  const RENAMED: { readonly [theirs: string]: string } = {
    fridge: 'fridgeFreezer', builtIn1: 'casing1'
  };
  const theirsIn = new Set<string>();
  theirs.hierarchy.walk(node => {
    const chain = theirs.hierarchy.chain(node);
    if (inRoom(chain)) theirsIn.add(chain.map(each => RENAMED[each.id] ?? each.id).join('/'));
  });
  const oursIn = new Set<string>();
  for (const node of tree.nodes()) {
    if (tree.chain(node).slice(0, -1).some(each => roomPaths.has(each.path))) {
      oursIn.add(`site/${node.path}`);
    }
  }
  const paths = [...new Set([...theirsIn, ...oursIn])];
  show('the same nodes', paths.filter(path => !theirsIn.has(path) || !oursIn.has(path)), []);
  show('nodes compared', oursIn.size, theirsIn.size);
  show('the rooms with a scene', ours.rooms.map(room => room.id).sort(),
    [...theirRooms.values()].filter(room => Array.isArray(room.files)
      && room.files.includes('scene')).map(room => room.id).sort());
  show('the problems', ours.problems.map(problem => `${problem.room}: ${problem.text}`),
    theirs.problems.map(problem => `${String(problem.room)}: ${String(problem.text)}`));
});

story('The menu\'s places: each floor, its rooms', () => {
  show('as the prototype\'s', houses.places(model).map(floor => ({
    id: floor.id, name: floor.name, rooms: floor.rooms.map(room => room.id)
  })), prototypeHouse.placesOf(theirs.hierarchy).map(floor => ({
    id: floor.id, name: floor.name, rooms: records(floor.rooms).map(room => room.id)
  })));
});

story('The checks: no solid in another, each meeting as the prototype\'s', () => {
  const items = (checks: readonly PrototypeRecord[]): readonly string[] => {
    const found = checks[0]?.items;
    return Array.isArray(found) ? found.map(String) : [];
  };
  for (const { id, room } of ours.rooms) {
    const place = places.get(id);
    const node = place && theirs.hierarchy.node(`house/${place}/${id}`);
    show(`${id}: the room's own`, rooms.check(room).items,
      node ? items(prototypeRoom.roomChecks(theirs.hierarchy, node, theirCatalog)) : ['none']);
  }
  show('the house\'s', houseShapes.check(ours, houseShapes.shapes(model.house)).items,
    items(prototypeHouse.houseChecks(theirs.hierarchy, theirs.hierarchy.root, theirCatalog)));
});
