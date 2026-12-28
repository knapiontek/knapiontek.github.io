// ts/src/room/assembly.ts: room/assembly, implemented. Its contract: api/room/assembly.d.ts.
//
// In sections: the scene file read and written; the fixtures and the lamps (each a product, its
// shape asked of its kind by what the scene gives it, placed by its anchor); the casings (a box
// less its niches, under the roof's slopes); the tiles (room/tiles lays them, here they are
// counted and drawn as faces); the cabinets (room/cabinets assembles them, here each group is
// placed); the room assembled from them, in that order.

import type { Box, Frame, Range, Rect, Slope, Turn, Vec2, Vec3 } from '../../api/core/geometry.js';
import type { Check, TreeNode } from '../../api/core/hierarchy.js';
import type { Fields, Schema } from '../../api/core/json.js';
import type { Catalog } from '../../api/library/catalog.js';
import type { ExtrudePart, Part, Shape, Size } from '../../api/library/shapes.js';
import type {
  CasingNode, Facing, FixtureNode, GroupPlacement, TileSurface, TileLaying, RoomSolid, Room,
  RoomNode, RoomShell, Rooms, SceneCasing, SceneFile, SceneFixture, SceneLamp, SceneTiles,
  SurfaceStart, TileFace, Tiling, TilesNode
} from '../../api/room/assembly.js';
import type { BoardPart, Cabinets, CabinetsFile, Problem } from '../../api/room/cabinets.js';
import type { Casing, Surface, TileCount, TileRoom } from '../../api/room/tiles.js';
import { geometry } from '../core/geometry.js';
import * as v from 'valibot';
import { json } from '../core/json.js';
import { shapes } from '../library/shapes.js';
import { cabinets } from './cabinets.js';
import { tiles } from './tiles.js';

/* ================= THE SCENE FILE ================= */

const FORMAT = 'scene';
const VERSION = 3;

/** the way a thing faces: its turn */
const TURN: { readonly [facing in Facing]: Turn } = { S: 0, E: 1, N: 2, W: 3 };

const number = v.number();
const text = v.string();
const { vec2 } = json;
const { vec3 } = json;
const { range } = json;
const optional = v.exactOptional;
const FACING: Schema<Facing> = v.picklist(['S', 'E', 'N', 'W']);
const BOX = v.strictObject({ x: range, y: range, h: range } satisfies Fields<Box>);
const SIZE = v.strictObject({
  width: optional(number), depth: optional(number), height: optional(number)
} satisfies Fields<Partial<Size>>);
const OPTIONS = optional(v.record(v.string(), text));

/** a list whose items' ids are each once */
function identified<T>(item: Schema<T>,
  idOf: (item: T) => string | number): Schema<readonly T[]> {
  return v.pipe(
    v.array(item), v.check(items => new Set(items.map(idOf)).size === items.length, 'each id once')
  );
}

const TILING = v.strictObject({
  product: text, options: OPTIONS, size: optional(vec2), lengthAlong: v.picklist(['x', 'y']),
  pattern: v.picklist(['grid', 'half', 'third', 'quarter']),
  joint: optional(v.pipe(number, v.check(joint => joint > 0, 'mm over 0'))),
  starts: identified(v.strictObject({ surface: text, from: vec2 } satisfies Fields<SurfaceStart>),
    start => start.surface),
  grout: v.pipe(text, v.check(grout => /^#[0-9a-f]{6}$/i.test(grout), 'a colour #rrggbb'))
} satisfies Fields<Tiling>);
const TILES = v.strictObject({
  floor: optional(TILING), walls: optional(TILING)
} satisfies Fields<SceneTiles>);
const PLACEMENT = v.strictObject({
  group: number, offset: vec2, front: FACING
} satisfies Fields<GroupPlacement>);
const FIXTURE = v.strictObject({
  id: text, product: text, options: OPTIONS, offset: vec3, front: FACING, layer: text,
  size: optional(SIZE), inFloor: optional(v.boolean()),
  hand: optional(v.picklist(['left', 'right']))
} satisfies Fields<SceneFixture>);
const CASING = v.strictObject({
  id: text, name: text, box: BOX, niches: v.array(BOX), material: text
} satisfies Fields<SceneCasing>);
const LAMP = v.strictObject({
  id: text, product: text, options: OPTIONS, offset: vec2, shadeHeight: optional(number)
} satisfies Fields<SceneLamp>);
const SCENE_FILE = v.strictObject({
  metal: optional(text), tiles: optional(TILES),
  cabinets: optional(identified(PLACEMENT, placement => placement.group)),
  fixtures: optional(identified(FIXTURE, fixture => fixture.id)),
  casings: optional(identified(CASING, casing => casing.id)),
  lamps: optional(identified(LAMP, lamp => lamp.id))
} satisfies Fields<SceneFile>);

async function read(url: URL): Promise<SceneFile> {
  const name = url.pathname.split('/').pop() ?? '';
  return json.read(url, FORMAT, VERSION, `room: ${name}`, SCENE_FILE);
}

function stringify(scene: SceneFile): string {
  return json.stringify(FORMAT, VERSION, scene);
}

/* ================= FIXTURES AND LAMPS ================= */

/** what a scene's fault throws: where in the file it is, what is wrong */
function inScene<Value>(where: string, make: () => Value): Value {
  try {
    return make();
  } catch (fault) {
    throw new Error(`${where}: ${fault instanceof Error ? fault.message : String(fault)}`);
  }
}

/** a product's own box, from its zero: its left, its back, its bottom */
const ownBox = (size: Size): Box =>
  ({ x: [0, size.width], y: [-size.depth, 0], h: [0, size.height] });

/** a product as a node: its frame (its anchor at the scene's point), its box, its look */
function productNode(id: string, frame: Frame, data: FixtureNode): TreeNode<RoomNode> {
  return { id, offset: frame.offset, turn: frame.turn, extent: ownBox(data.shape.size), data };
}

/** a fixture's shape, by what the scene gives it: a hand, a glass door's; else a fixture's in its
    size */
function fixtureShape(fixture: SceneFixture, catalog: Catalog): FixtureNode {
  const product = catalog.product(fixture.product, fixture.options);
  if (fixture.hand !== undefined && fixture.size !== undefined) {
    throw new Error('size: a glass door is its maker\'s size');
  }
  const shape: Shape = fixture.hand === undefined ? product.kind('fixture').shape(fixture.size)
    : product.kind('glassDoor').shape(fixture.hand);
  return { kind: 'fixture', name: product.name, layer: fixture.layer, product, shape };
}

/** a lamp's shape, by what the scene gives it: a shade's height, a pendant's; else a downlight's,
    under the ceiling */
function lampShape(lamp: SceneLamp, catalog: Catalog, ceilingHeight: number): FixtureNode {
  const product = catalog.product(lamp.product, lamp.options);
  if (lamp.shadeHeight === undefined) {
    const shape = product.kind('downlight').shape(ceilingHeight);
    return { kind: 'fixture', name: product.name, layer: 'downlights', product, shape };
  }
  const shape = product.kind('pendant').shape(ceilingHeight, lamp.shadeHeight);
  return { kind: 'fixture', name: product.name, layer: 'pendants', product, shape };
}

/* ================= CASINGS ================= */

/** less than this is nothing */
const LEAST = 1;

/** a casing's parts, in its axes (its zero its box's low corner): its box less its niches, under
    the roof's slopes (constant along x: each piece a section in y, h pushed along x) */
function casingParts(casing: SceneCasing, slopes: readonly Slope[]): readonly ExtrudePart[] {
  const { box, niches } = casing;
  const zero: Vec3 = [box.x[0], box.y[0], box.h[0]];
  /* a slope h = height + rise · y; in the casing's y, h: h − rise·y ≤ height + rise·y0 − h0 */
  const under = slopes.map(slope => {
    const length = Math.hypot(slope.rise, 1);
    const normal: Vec2 = [-slope.rise / length, 1 / length];
    return { normal, offset: (slope.height + slope.rise * zero[1] - zero[2]) / length };
  });
  const local = (y: Range, h: Range): Rect =>
    ({ x: [y[0] - zero[1], y[1] - zero[1]], y: [h[0] - zero[2], h[1] - zero[2]] });
  const xs = [...new Set([box.x[0], box.x[1], ...niches.flatMap(niche => niche.x)])]
    .filter(x => x >= box.x[0] && x <= box.x[1]).sort((first, second) => first - second);
  const parts: ExtrudePart[] = [];
  xs.slice(1).forEach((to, i) => {
    const from = xs[i] ?? to;
    if (to - from < LEAST) return;
    const holes = niches.filter(niche => niche.x[0] < to && niche.x[1] > from)
      .map(niche => local(niche.y, niche.h));
    for (const rect of geometry.rect.minus([local(box.y, box.h)], holes)) {
      const region = geometry.region.clip(geometry.region.ofRect(rect), under);
      for (const outline of geometry.region.polygons(region)) {
        parts.push({
          form: 'extrude', outline, at: [from - zero[0], 0, 0], axis: [1, 0, 0],
          length: to - from, material: casing.material, ends: casing.material
        });
      }
    }
  });
  return parts;
}

function casingNode(casing: SceneCasing, slopes: readonly Slope[]): TreeNode<RoomNode> {
  const { box } = casing;
  const data: CasingNode = {
    kind: 'casing', name: casing.name, layer: 'casings', parts: casingParts(casing, slopes)
  };
  return {
    id: casing.id, offset: [box.x[0], box.y[0], box.h[0]], turn: 0, data,
    extent: {
      x: [0, box.x[1] - box.x[0]], y: [0, box.y[1] - box.y[0]], h: [0, box.h[1] - box.h[0]]
    }
  };
}

/* ================= TILES ================= */

/** the way a surface faces, as a direction in the room */
function normalOf(surface: Surface): Vec3 {
  if (surface.facesAlong === 'x') return [surface.facing, 0, 0];
  if (surface.facesAlong === 'y') return [0, surface.facing, 0];
  return [0, 0, surface.facing];
}

/** the counts of surfaces together, the area to 0.01 */
function total(counts: readonly TileCount[]): TileCount {
  const sum = (pick: (count: TileCount) => number): number =>
    counts.reduce((all, count) => all + pick(count), 0);
  return {
    area: Math.round(sum(count => count.area) * 100) / 100, tiles: sum(count => count.tiles),
    whole: sum(count => count.whole), cut: sum(count => count.cut)
  };
}

/** a tiling's surfaces, each with its point: every surface of it given one, none other */
function startsOf(tiling: Tiling, mine: readonly Surface[]):
  readonly { readonly surface: Surface; readonly from: Vec2 }[] {
  const missing = mine.filter(surface =>
    !tiling.starts.some(start => start.surface === surface.id));
  const unknown = tiling.starts.filter(start =>
    !mine.some(surface => surface.id === start.surface));
  if (missing.length || unknown.length) {
    throw new Error([...missing.map(surface => `${surface.id}: no point`),
      ...unknown.map(start => `${start.surface}: no such surface`)].join('; '));
  }
  return mine.map(surface => {
    const start = tiling.starts.find(each => each.surface === surface.id);
    if (start === undefined) throw new Error(`${surface.id}: no point`);
    return { surface, from: start.from };
  });
}

/** a room's tiles on the floor or the walls laid: what was laid, its node */
function laidTiles(where: 'floor' | 'walls', tiling: Tiling, surfaces: readonly Surface[],
  catalog: Catalog): { readonly laid: TileLaying; readonly node: TreeNode<RoomNode> } {
  const own = catalog.product(tiling.product, tiling.options).kind('tile').module(tiling.size);
  const module = { ...own, joint: tiling.joint ?? own.joint };
  const laying = { lengthAlong: tiling.lengthAlong, pattern: tiling.pattern };
  const size: Vec2 = tiling.lengthAlong === 'x' ? [module.length, module.width]
    : [module.width, module.length];
  const counts: TileCount[] = [];
  const laidSurfaces: TileSurface[] = [];
  const faces: TileFace[] = [];
  for (const { surface, from } of startsOf(tiling, surfaces.filter(s => s.tiling === where))) {
    const { pieces, count } = tiles.lay(surface, module, { ...laying, from });
    counts.push(count);
    laidSurfaces.push({ id: surface.id, name: surface.name, from, cuts: tiles.edgeCuts(pieces) });
    const look = {
      product: tiling.product, size, joint: module.joint, shift: tiles.rowShift(tiling.pattern),
      lengthAlong: tiling.lengthAlong, grout: tiling.grout, from: tiles.pointOf(surface, from)
    };
    for (const outline of tiles.outlines(surface)) {
      faces.push({
        points: outline.map(point => tiles.pointOf(surface, point)), normal: normalOf(surface),
        look
      });
    }
  }
  const data: TilesNode = where === 'floor'
    ? { kind: 'tiles', name: 'Floor tiles', layer: 'floorTiles', faces }
    : { kind: 'tiles', name: 'Wall tiles', layer: 'wallTiles', faces };
  return {
    laid: { where, tiling, count: total(counts), surfaces: laidSurfaces },
    node: { id: data.layer, offset: [0, 0, 0], turn: 0, data }
  };
}

/* ================= CABINETS ================= */

/** the design's groups placed as the scene places them; a group the scene does not place is
    not drawn */
function placedGroups(assembled: Cabinets, placements: readonly GroupPlacement[]):
  readonly TreeNode<RoomNode>[] {
  return placements.map(placement => {
    const group = assembled.model.find(node => node.id === `g${placement.group}`);
    if (group === undefined) throw new Error(`group ${placement.group}: the design has none`);
    return {
      ...group, offset: [placement.offset[0], placement.offset[1], 0],
      turn: TURN[placement.front]
    };
  });
}

/* ================= THE ROOM ================= */

const TILED: readonly ('floor' | 'walls')[] = ['floor', 'walls'];

function assemble(shell: RoomShell, scene: SceneFile, design: CabinetsFile | undefined,
  catalog: Catalog): Room {
  const file = `room: ${shell.id}.scene.json`;
  const nodes: TreeNode<RoomNode>[] = [];

  /* fixtures; one set into the floor: its box in the room, the floor's tiles end round it */
  const setInFloor: Box[] = [];
  for (const fixture of scene.fixtures ?? []) {
    const data = inScene(`${file}: fixtures.${fixture.id}`, () => fixtureShape(fixture, catalog));
    const frame = geometry.frame.anchorAt(fixture.offset, data.shape.anchor, TURN[fixture.front]);
    const node = productNode(fixture.id, frame, data);
    if (fixture.inFloor) setInFloor.push(geometry.frame.placeBox(frame, ownBox(data.shape.size)));
    nodes.push(node);
  }

  /* tiles, round what is built and what is set into the floor */
  const casings = scene.casings ?? [];
  const tiledRoom: TileRoom = {
    floor: shell.floor, ceilingHeight: shell.ceilingHeight, slopes: shell.slopes,
    walls: shell.walls, doorways: shell.doorways, setInFloor,
    casings: casings.map((casing): Casing => ({ box: casing.box, niches: casing.niches }))
  };
  const surfaces = tiles.surfaces(tiledRoom);
  const laid: TileLaying[] = [];
  for (const where of TILED) {
    const tiling = scene.tiles?.[where];
    if (tiling === undefined) continue;
    const made = inScene(`${file}: tiles.${where}`,
      () => laidTiles(where, tiling, surfaces, catalog));
    laid.push(made.laid);
    nodes.push(made.node);
  }

  /* what the owner builds; the lamps, under the ceiling */
  nodes.push(...casings.map(casing => casingNode(casing, shell.slopes)));
  for (const lamp of scene.lamps ?? []) {
    const data = inScene(`${file}: lamps.${lamp.id}`,
      () => lampShape(lamp, catalog, shell.ceilingHeight));
    const point: Vec3 = [lamp.offset[0], lamp.offset[1], 0];
    nodes.push(productNode(lamp.id, geometry.frame.anchorAt(point, data.shape.anchor, 0), data));
  }

  /* the cabinets, assembled once, each group the scene places */
  const placements = scene.cabinets ?? [];
  if (design === undefined && placements.length) throw new Error(`${file}: cabinets: no design`);
  const assembled = design && cabinets.assemble(design, catalog, shell.ceilingHeight);
  if (assembled) {
    nodes.push(...inScene(`${file}: cabinets`, () => placedGroups(assembled, placements)));
  }
  const problems: readonly Problem[] = assembled?.problems ?? [];

  return {
    nodes,
    ...(scene.metal === undefined ? {} : { metal: scene.metal }),
    ...(assembled === undefined ? {} : { cabinets: assembled }),
    laid, problems
  };
}

/* ================= ITS CHECK: NO SOLID IN ANOTHER ================= */

/** a node's parts: its own (boards, a casing's), its shape's (a product's) */
function partsOf(data: RoomNode): readonly (BoardPart | Part)[] {
  if (data.kind === 'tiles') return [];
  if (data.kind === 'casing') return data.parts;
  if (data.kind === 'fixture') return data.shape.parts;
  return [...data.parts, ...data.shape?.parts ?? []];
}

/** what stands in a room, each node's solids where the room is */
function solids(room: Room, frame: Frame, path: string): readonly RoomSolid[] {
  const found: RoomSolid[] = [];
  const walk = (node: TreeNode<RoomNode>, parent: Frame, above: string, layer: string): void => {
    const own = geometry.frame.compose(parent, { offset: node.offset, turn: node.turn });
    const at = above ? `${above}/${node.id}` : node.id;
    const { data } = node;
    const its = ('layer' in data ? data.layer : undefined) ?? layer;
    const product = data.kind === 'fixture' || 'product' in data && data.product ? at : undefined;
    for (const part of partsOf(data)) {
      const solid = part.form === 'board' ? geometry.solid.of(part.box) : shapes.solid(part);
      if (solid === undefined || geometry.solid.isEmpty(solid)) continue;
      const placedLayer = part.layer ?? its;
      found.push({ what: `${at} ${placedLayer}`, layer: placedLayer,
        solid: geometry.solid.place(own, solid), ...(product ? { product } : {}) });
    }
    for (const child of node.children ?? []) walk(child, own, at, its);
  };
  for (const node of room.nodes) walk(node, frame, path, '');
  return found;
}

const AXES: readonly ('x' | 'y' | 'h')[] = ['x', 'y', 'h'];

/** what a casing hides: no meeting of its */
const HIDDEN: readonly string[] = ['wcFrame', 'riser'];
const hides = (first: RoomSolid, second: RoomSolid): boolean =>
  first.layer === 'casings' && HIDDEN.includes(second.layer);

function meetings<Placement extends RoomSolid>(found: readonly Placement[],
  keep: (first: Placement, second: Placement) => boolean): readonly string[] {
  const boxes = found.map(each => geometry.solid.bounds(each.solid));
  const items = new Set<string>();
  found.forEach((first, i) => {
    const a = boxes[i];
    for (let j = i + 1; j < found.length; j++) {
      const second = found[j];
      const b = boxes[j];
      if (second === undefined || a === undefined || b === undefined) continue;
      if (first.product !== undefined && first.product === second.product) continue;
      if (hides(first, second) || hides(second, first) || !keep(first, second)) continue;
      const apart = AXES.some(axis =>
        Math.min(a[axis][1], b[axis][1]) - Math.max(a[axis][0], b[axis][0]) < 1);
      if (apart) continue;
      if (!geometry.solid.isEmpty(geometry.solid.intersect(first.solid, second.solid))) {
        items.add(`${first.what} × ${second.what}`);
      }
    }
  });
  return [...items];
}

const AT_ROOM: Frame = { offset: [0, 0, 0], turn: 0 };

function check(room: Room): Check {
  const found = solids(room, AT_ROOM, '');
  return { name: 'Room: no solid in another', about: `Every solid in the room (${found.length})`
    + ' against every other: each meeting of 1 mm or more each way listed, the accepted ones too'
    + ' (two plinths crossing in a corner, a loose shelf at a hinge post). Checked: what is a box'
    + ' or an extrusion (boards, fronts, worktops, casings, the bodies of appliances and'
    + ' fixtures). Not checked: what is round or bent (pipes, legs, hinge cups, taps, lamps, a'
    + ' basin\'s bowl), seen in the 3D view; the tiles (they have no thickness); nor the parts of'
    + ' one product, nor what a casing hides (the WC\'s frame, the riser).',
  items: meetings(found, () => true) };
}

export const rooms: Rooms = { read, stringify, assemble, solids, meetings, check };
