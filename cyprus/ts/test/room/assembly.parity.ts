// ts/test/room/assembly.parity.ts: room/assembly against the prototype, on every room with a
// scene: the prototype's house (house/assembly.js) assembles its rooms from their
// room/<room>.scene.json; each room's shell is taken from it (what its house tells it: its
// floor, ceiling, slopes, walls, doorways), and the module assembles data/room/<room>.scene.json
// in it. Then, each put as the prototype has it: the fixtures (where each one's zero is, its
// turn, its size), the lamps (where their lights are on the plan), the casings (each piece:
// along x, its section's area and its box), the tiles (each surface: its point, its cuts; the
// counts; each face: its points, its normal, its look), the cabinets' groups (where, turned
// how), the problems. A lamp is drawn as the project draws it (library/shapes), not as the
// prototype: its zero (ours its box's corner, its anchor at its axis) and its lights' heights
// differ, so only where its lights are on the plan is compared. The prototype is only read.
// Run: npx tsx ts/test/room/assembly.parity.ts > ts/test/room/assembly.parity.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { Box, LocalAxes, Geometry, Rect, Turn } from '../../api/core/geometry';
import type { TreeNode } from '../../api/core/hierarchy';
import type { Catalogs } from '../../api/library/catalog';
import type { ExtrudePart } from '../../api/library/shapes';
import type { Room, RoomNode, Rooms, RoomShell } from '../../api/room/assembly';
import type { CabinetsModule } from '../../api/room/cabinets';
import type { RoomWall } from '../../api/room/tiles';
import { show, story } from '../../show';

/** a value of the prototype's: its fields, as it gives them */
type PrototypeRecord = { readonly [field: string]: unknown };

/** the modules as the browser runs them: js/, compiled from src/; JavaScript has no types, so
 *  they are seen through their contracts */
const JS = new URL('../../../js/', import.meta.url);
const { rooms }: { readonly rooms: Rooms } = await import(new URL('room/assembly.js', JS).href);
const { cabinets }: { readonly cabinets: CabinetsModule } =
  await import(new URL('room/cabinets.js', JS).href);
const { catalogs }: { readonly catalogs: Catalogs } =
  await import(new URL('library/catalog.js', JS).href);
const { geometry }: { readonly geometry: Geometry } =
  await import(new URL('core/geometry.js', JS).href);

/** what the prototype's modules give, as they give them */
interface PrototypeNode {
  readonly id: string;
  readonly type?: string;
  readonly offset?: readonly number[];
  readonly turn?: number;
  readonly size?: readonly number[];
  readonly parts?: readonly PrototypeRecord[];
  readonly lights?: readonly PrototypeRecord[];
  readonly children?: readonly PrototypeNode[];
  readonly [field: string]: unknown;
}
interface PrototypeHouse {
  assembleHouse(catalog: unknown): Promise<{
    readonly hierarchy: { walk(visit: (node: PrototypeNode) => void): void };
    readonly problems: readonly PrototypeRecord[];
    readonly laid: readonly PrototypeRecord[];
  }>;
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
const house = await prototypeHouse.assembleHouse(await prototypeLibrary.openCatalog());
const catalog = await catalogs.open(new URL('data/library/', ROOT));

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
const at = (list: readonly number[], i: number): number => list[i] ?? NaN;
const round = (value: number): number => Math.round(value * 10) / 10;
const point = (value: readonly number[]): number[] => value.map(round);
const rectOf = (four: readonly number[]): Rect =>
  ({ x: [at(four, 0), at(four, 1)], y: [at(four, 2), at(four, 3)] });
const boxOf = (six: readonly number[]): Box =>
  ({ x: [at(six, 0), at(six, 1)], y: [at(six, 2), at(six, 3)], h: [at(six, 4), at(six, 5)] });
const turnOf = (turn: number | undefined): Turn =>
  (turn === 1 ? 1 : turn === 2 ? 2 : turn === 3 ? 3 : 0);

/** the rooms with a scene, as the prototype's house has them */
const ROOMS: PrototypeNode[] = [];
house.hierarchy.walk(node => {
  if (Array.isArray(node.files) && node.files.includes('scene')) ROOMS.push(node);
});

/** what the house tells a room, from the prototype's room */
function shellOf(room: PrototypeNode): RoomShell {
  const size = numbers(room.size);
  const area = Array.isArray(room.area) ? room.area.map(numbers)
    : [[0, at(size, 0), 0, at(size, 1)]];
  const walls = records(room.walls).map((wall): RoomWall => ({
    along: wall.axis === 0 ? 'x' : 'y', at: Number(wall.at), inward: wall.inward === 1 ? 1 : -1,
    from: Number(wall.from), to: Number(wall.to),
    openings: records(wall.openings).map(opening =>
      ({ box: boxOf(numbers(opening.box)), kind: String(opening.type) }))
  }));
  return {
    id: room.id, floor: area.map(rectOf), ceilingHeight: Number(room.ceilingHeight),
    slopes: records(room.slopes).map(slope =>
      ({ height: Number(slope.a), rise: Number(slope.s) })),
    walls, doorways: (Array.isArray(room.doorways) ? room.doorways : []).map(numbers).map(rectOf)
  };
}

/* ================= WHAT IS COMPARED ================= */

const axesOf = (node: TreeNode<RoomNode>): LocalAxes => ({ offset: node.offset, turn: node.turn });

/** a fixture: its zero, its turn, its size (its depth before its zero: negative) */
function fixtureOf(node: TreeNode<RoomNode>): unknown {
  const box = node.extent;
  return {
    offset: point(node.offset), turn: node.turn,
    size: box ? [box.x[1] - box.x[0], box.y[0] - box.y[1], box.h[1] - box.h[0]].map(round) : []
  };
}
const theirFixture = (node: PrototypeNode): unknown =>
  ({ offset: point(numbers(node.offset)), turn: node.turn ?? 0, size: point(numbers(node.size)) });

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
const theirLamp = (node: PrototypeNode): unknown => {
  const offset = numbers(node.offset);
  return once(records(node.lights).map(light => {
    const spot = numbers(light.at);
    return point([at(offset, 0) + at(spot, 0), at(offset, 1) + at(spot, 1)]);
  }));
};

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
const theirCasing = (node: PrototypeNode): unknown => ({
  offset: point(numbers(node.offset)), size: point(numbers(node.size)),
  pieces: (node.parts ?? []).map(part => {
    const poly = Array.isArray(part.poly) ? part.poly.map(numbers) : [];
    return { x: point(numbers(part.x)), area: round(area(poly)), bounds: bounds(poly) };
  }).sort(byText)
});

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
const theirFaces = (node: PrototypeNode): unknown => (node.parts ?? []).map(part => {
  const tile = isRecord(part.tile) ? part.tile : {};
  return {
    points: (Array.isArray(part.points) ? part.points.map(numbers) : []).map(point).sort(byText),
    normal: point(numbers(part.n)), size: point(numbers(tile.size)), joint: tile.joint,
    shift: round(Number(tile.shift)), along: tile.along === 0 ? 'x' : 'y', grout: part.color,
    from: point(numbers(part.uvAt))
  };
}).sort(byText);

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
function theirLaid(id: string, where: string): unknown {
  const laid = house.laid.find(each => each.room === id && each.where === where);
  if (laid === undefined) return undefined;
  const count = isRecord(laid.count) ? laid.count : {};
  return {
    count: { area: count.area, tiles: count.tiles, whole: count.whole, cut: count.cut },
    surfaces: records(laid.surfaces).map(surface => {
      const cuts = isRecord(surface.cuts) ? surface.cuts : {};
      return {
        id: surface.id, name: surface.name, from: point(numbers(surface.offset)),
        cuts: point([Number(cuts.x0), Number(cuts.x1), Number(cuts.y0), Number(cuts.y1)])
      };
    })
  };
}

/* ================= EACH ROOM ================= */

const theirChildren = (room: PrototypeNode, type: string): readonly PrototypeNode[] =>
  (room.children ?? []).filter(child => child.type === type);

for (const room of ROOMS) {
  const scene = await rooms.read(new URL(`data/room/${room.id}.scene.json`, ROOT));
  const design = scene.cabinets?.length
    ? await cabinets.read(new URL(`data/room/${room.id}.cabinets.json`, ROOT)) : undefined;
  story(`${room.id}`, () => {
    const ours = rooms.assemble(shellOf(room), scene, design, catalog);
    const of = (kind: RoomNode['kind'], layer?: string): readonly TreeNode<RoomNode>[] =>
      ours.nodes.filter(node => node.data.kind === kind
        && (layer === undefined || ('layer' in node.data && node.data.layer === layer)));
    const lamps = ours.nodes.filter(node => node.data.kind === 'fixture'
      && ['downlights', 'pendants'].includes(node.data.layer));
    const fixtures = of('fixture').filter(node => !lamps.includes(node));
    for (const theirs of theirChildren(room, 'product')) {
      const mine = fixtures.find(node => node.id === theirs.id);
      show(`fixture ${theirs.id}`, mine && fixtureOf(mine), theirFixture(theirs));
    }
    show('the fixtures, by id', fixtures.map(node => node.id),
      theirChildren(room, 'product').map(node => node.id));
    for (const theirs of theirChildren(room, 'lamp')) {
      const mine = lamps.find(node => node.id === theirs.id);
      show(`lamp ${theirs.id}: on the plan`, mine && lampOf(mine), theirLamp(theirs));
    }
    show('the lamps, by id', lamps.map(node => node.id),
      theirChildren(room, 'lamp').map(node => node.id));
    const casings = of('casing');
    theirChildren(room, 'builtIn').forEach((theirs, i) => {
      const mine = casings[i];
      show(`casing ${mine?.id ?? '?'}`, mine && casingOf(mine), theirCasing(theirs));
    });
    show('the casings', casings.length, theirChildren(room, 'builtIn').length);
    for (const theirs of theirChildren(room, 'tiles')) {
      const mine = ours.nodes.find(node => node.id === theirs.id);
      show(`${theirs.id}: each face`, mine && facesOf(mine), theirFaces(theirs));
    }
    for (const where of ['floor', 'walls']) {
      show(`the ${where} tiles laid`, laidOf(ours, where), theirLaid(room.id, where));
    }
    for (const theirs of theirChildren(room, 'cabinetGroup')) {
      const mine = ours.nodes.find(node => node.id === theirs.id);
      show(`group ${theirs.id}: where, turned`, mine && [point(mine.offset), mine.turn],
        [point(numbers(theirs.offset)), turnOf(theirs.turn)]);
    }
    show('the problems', ours.problems.map(problem => problem.text),
      house.problems.filter(problem => problem.room === room.id).map(problem => problem.text));
    show('its metal', ours.metal, isRecord(room.settings) ? room.settings.metal : undefined);
  });
}
