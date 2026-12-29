// ts/test/room/assembly.record.ts: room/assembly against its record (assembly.record.json,
// made when it agreed with the prototype's proto/house/assembly.js), on every room with a scene,
// as the house assembles it (data/, its shell the house's): the fixtures (where each one's
// zero is, its turn, its size), the lamps (where their lights are on the plan), the casings
// (each piece: along x, its section's area and its box), the tiles (each surface: its point,
// its cuts; the counts; each face: its points, its normal, its look), the cabinets' groups
// (where, turned how), the issues, the metal.
// Run: npx tsx ts/test/room/assembly.record.ts > ts/test/room/assembly.record.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { LocalAxes, Geometry } from '../../api/core/geometry';
import type { TreeNode } from '../../api/core/hierarchy';
import type { Houses } from '../../api/house/assembly';
import type { Catalogs } from '../../api/library/catalog';
import type { ExtrudePart } from '../../api/library/shapes';
import type { Room, RoomNode } from '../../api/room/assembly';
import { story } from '../../show';
import { record } from '../record';

/** the modules as the browser runs them: js/, compiled from src/, seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { houses }: { readonly houses: Houses } = await import(new URL('house/assembly.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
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
const DATA = new URL('data/', ROOT);
const catalog = await catalogs.open(new URL('library/', DATA));
const model = await houses.read(new URL('house/model.json', DATA));
const house = houses.assemble(model, await houses.readRooms(model, new URL('room/', DATA)),
  catalog);

/* ================= WHAT IS RECORDED ================= */

const at = (list: readonly number[], i: number): number => list[i] ?? NaN;
const round = (value: number): number => Math.round(value * 10) / 10;
const point = (value: readonly number[]): number[] => value.map(round);

const axesOf = (node: TreeNode<RoomNode>): LocalAxes => ({ offset: node.offset, turn: node.turn });

/** a fixture: its zero, its turn, its size (its depth before its zero: negative) */
function fixtureOf(node: TreeNode<RoomNode>): unknown {
  const box = node.extent;
  return {
    offset: point(node.offset), turn: node.turn,
    size: box ? [box.x[1] - box.x[0], box.y[0] - box.y[1], box.h[1] - box.h[0]].map(round) : []
  };
}
/** places on the plan, each once */
const once = (places: readonly number[][]): unknown =>
  [...new Set(places.map(each => JSON.stringify(each)))];
/** a lamp: where its lights are on the plan */
function lampOf(node: TreeNode<RoomNode>): unknown {
  const data = node.data;
  if (data.kind !== 'fixture') return [];
  return once(data.shape.lights.map(light =>
    point(geometry.axes.place(axesOf(node), light.at).slice(0, 2))));
}
/** a polygon's area */
function area(points: readonly (readonly number[])[]): number {
  let twice = 0;
  points.forEach((first, i) => {
    const second = points[(i + 1) % points.length] ?? first;
    twice += at(first, 0) * at(second, 1) - at(second, 0) * at(first, 1);
  });
  return Math.abs(twice / 2);
}
/** a polygon's least box: its low and high y, its low and high h */
function bounds(points: readonly (readonly number[])[]): number[] {
  return [0, 1].flatMap(axis => {
    const values = points.map(each => at(each, axis));
    return [Math.min(...values), Math.max(...values)];
  }).map(round);
}

/** a casing: its zero, its size, each piece (along x, its section's area, its box), in order */
function casingOf(node: TreeNode<RoomNode>): unknown {
  const data = node.data;
  const parts: readonly ExtrudePart[] = data.kind === 'casing'
    ? data.parts.filter((part): part is ExtrudePart => part.form === 'extrude') : [];
  const box = node.extent;
  return {
    offset: point(node.offset), size: box ? [box.x[1], box.y[1], box.h[1]].map(round) : [],
    pieces: parts.map(part => ({
      x: [part.at[0], part.at[0] + part.length].map(round), area: round(area(part.outline)),
      bounds: bounds(part.outline)
    })).sort(byText)
  };
}
function byText(first: unknown, second: unknown): number {
  const a = JSON.stringify(first);
  const b = JSON.stringify(second);
  return a < b ? -1 : a > b ? 1 : 0;
}

/** a tiles node: each face, its points from its lowest, its normal, its look; in order */
function facesOf(node: TreeNode<RoomNode>): unknown {
  const data = node.data;
  if (data.kind !== 'tiles') return [];
  return data.faces.map(face => ({
    points: face.points.map(each => point(each)).sort(byText), normal: point(face.normal),
    size: point(face.look.size), joint: face.look.joint, shift: round(face.look.shift),
    along: face.look.lengthAlong, grout: face.look.grout, from: point(face.look.from)
  })).sort(byText);
}
/** what was laid: each surface's point and cuts, the count */
function laidOf(room: Room, where: string): unknown {
  const laid = room.laid.find(each => each.where === where);
  return laid && {
    count: laid.count,
    surfaces: laid.surfaces.map(surface => ({
      id: surface.id, name: surface.name, from: point(surface.from),
      cuts: point([surface.cuts.low[0], surface.cuts.high[0], surface.cuts.low[1],
        surface.cuts.high[1]])
    }))
  };
}
/* ================= EACH ROOM ================= */

for (const { id, room: ours } of house.rooms) {
  story(id, () => {
    const of = (kind: RoomNode['kind']): readonly TreeNode<RoomNode>[] =>
      ours.nodes.filter(node => node.data.kind === kind);
    const lamps = ours.nodes.filter(node => node.data.kind === 'fixture'
      && ['downlights', 'pendants'].includes(node.data.layer));
    const fixtures = of('fixture').filter(node => !lamps.includes(node));
    rec.check(`${id}: the fixtures`, fixtures.map(node => [node.id, fixtureOf(node)]));
    rec.check(`${id}: the lamps, on the plan`, lamps.map(node => [node.id, lampOf(node)]));
    rec.check(`${id}: the casings`, of('casing').map(node => [node.id, casingOf(node)]));
    rec.check(`${id}: the tiles' faces`, of('tiles').map(node => [node.id, facesOf(node)]));
    for (const where of ['floor', 'walls']) {
      rec.check(`${id}: the ${where} tiles laid`, laidOf(ours, where));
    }
    rec.check(`${id}: the groups: where, turned`, of('group').map(node =>
      [node.id, point(node.offset), node.turn]));
    rec.check(`${id}: the issues`, ours.issues.map(issue => issue.text));
    rec.check(`${id}: its metal`, ours.metal);
  });
}

await rec.done();
