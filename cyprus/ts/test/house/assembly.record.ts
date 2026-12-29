// ts/test/house/assembly.record.ts: house/assembly against its record (assembly.record.json,
// made when it agreed with the prototype's proto/house/assembly.js): the house (from
// data/house/model.json): every node of the house (its path, its box in the site), but what
// stands in a room; each room's shell (its ceiling, the roof's slopes over it, its walls and
// their openings, its doorways); what stands in each room (each node's path); the rooms with a
// scene, the issues; the menu's places; the checks, no solid in another: each room's own, the
// house's.
// Run: npx tsx ts/test/house/assembly.record.ts > ts/test/house/assembly.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box } from '../../api/core/geometry';
import type { Hierarchies } from '../../api/core/hierarchy';
import type { Houses } from '../../api/house/assembly';
import type { HouseShapes } from '../../api/house/shapes';
import type { Catalogs } from '../../api/library/catalog';
import type { Rooms } from '../../api/room/assembly';
import { story } from '../../show';
import { record } from '../record';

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
const rec = await record(import.meta.url);

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const ROOT = new URL('../../../', import.meta.url);
const catalog = await catalogs.open(new URL('data/library/', ROOT));
const model = await houses.read(new URL('data/house/model.json', ROOT));
const ours = houses.assemble(model, await houses.readRooms(model, new URL('data/room/', ROOT)),
  catalog);
const tree = hierarchy.create(ours.tree);

const round = (value: number): number => Math.round(value * 100) / 100;
const six = (box: Box | undefined): string =>
  (box ? [...box.x, ...box.y, ...box.h].map(round).join() : '');
const roomPaths = new Set(tree.nodes().filter(node => node.data.kind === 'room')
  .map(node => node.path));
/** whether a node stands in a room (under it) */
const inRoom = (node: ReturnType<typeof tree.nodes>[number]): boolean =>
  tree.chain(node).slice(0, -1).some(each => roomPaths.has(each.path));

story('Every node of the house: its path, its box in the site', () => {
  rec.check('each node, its box', Object.fromEntries(tree.nodes().filter(node =>
    node !== tree.root && !inRoom(node)).map(node => [`site/${node.path}`,
    six(tree.box(node))])));
});

for (const node of tree.nodes()) {
  const data = node.data;
  if (data.kind !== 'room') continue;
  story(`${node.id}: its shell`, () => {
    const { shell } = data;
    rec.check(`${node.id}: its ceiling`, round(shell.ceilingHeight));
    rec.check(`${node.id}: the roof's slopes over it`, shell.slopes.map(slope =>
      [round(slope.height), round(slope.rise)]));
    rec.check(`${node.id}: its walls, each with its openings`, shell.walls.map(wall => ({
      along: wall.along, at: round(wall.at), inward: wall.inward, from: round(wall.from),
      to: round(wall.to),
      openings: wall.openings.map(opening => `${opening.kind} ${six(opening.box)}`)
    })));
    rec.check(`${node.id}: its doorways`, shell.doorways.map(rect =>
      [...rect.x, ...rect.y].map(round)));
  });
}

story('What stands in each room: its nodes', () => {
  rec.check('the nodes in the rooms', tree.nodes().filter(inRoom).map(node =>
    `site/${node.path}`).sort());
  rec.check('the rooms with a scene', ours.rooms.map(room => room.id).sort());
  rec.check('the issues', ours.issues.map(issue => `${issue.room}: ${issue.text}`));
});

story('The menu\'s places: each floor, its rooms', () => {
  rec.check('the places', houses.places(model).map(floor => ({
    id: floor.id, name: floor.name, rooms: floor.rooms.map(room => room.id) })));
});

story('The checks: no solid in another, each overlap', () => {
  for (const { id, room } of ours.rooms) {
    rec.check(`${id}: the room's own`, rooms.check(room).items);
  }
  rec.check('the house\'s', houseShapes.check(ours, houseShapes.shapes(model)).items);
});

await rec.done();
