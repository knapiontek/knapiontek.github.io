// ts/src/house/assembly.ts: house/assembly, implemented. Its contract: api/house/assembly.d.ts.
//
// In sections: the model file read and checked; the model placed (each node's box in the
// house); what the house tells a room (its shell); the tree; the rooms' files; the house
// assembled; the menu's places.

import type { Box, Rect, Slope, Vec3 } from '../../api/core/geometry.js';
import type { NodeIn } from '../../api/core/hierarchy.js';
import type { Schema } from '../../api/core/json.js';
import type {
  AssembledRoom, Element, ElementType, Elements, Finish, Flight, Floor, FloorPlaces, Frames,
  Glazed, House, HouseLine, HouseModel, HouseNode, Houses, InnerDoor, Lawn, Leaf, LeafLook,
  ModelFile, ModelNode, OpenRange, Opening, OuterDoor, Roof, RoofWindow, RoomFiles,
  RoomFilesById, RoomPlace, RoomProblem, Side, SiteSurface, Stair, Void
} from '../../api/house/assembly.js';
import type { Catalog } from '../../api/library/catalog.js';
import type { RoomNode, RoomShell } from '../../api/room/assembly.js';
import type { RoomWall } from '../../api/room/tiles.js';
import { json } from '../core/json.js';
import { rooms as roomAssembly } from '../room/assembly.js';
import { cabinets } from '../room/cabinets.js';
import { houseShapes } from './shapes.js';

/* ================= THE MODEL FILE ================= */

const FORMAT = 'house';
const VERSION = 2;

const { number, text, flag, vec2, vec3, range, optional } = json;
const texts = json.list(text);
const FACING = json.oneOf(['S', 'E', 'N', 'W']);
const SIDE: Schema<Side> = json.oneOf(['S', 'E', 'N', 'W', 'down']);
const RECT: Schema<Rect> = json.object({ x: range, y: range });
const RECTS = json.list(RECT);
/** up the roof's pitch toward +y (1) or −y (−1) */
const PITCH: Schema<1 | -1> = {
  check: (value, at) =>
    (json.ruled(number, n => n === 1 || n === -1, 'one of 1, -1').check(value, at) > 0 ? 1 : -1)
};
const LINE: Schema<HouseLine> = json.object({ h: number, y: number, pitch: PITCH });
const LINES = optional(json.list(LINE));
const OPEN_RANGE: Schema<OpenRange> = json.object({ from: optional(number), to: optional(number) });

/** what every node has */
const NODE = { id: text, name: optional(text), offset: vec3, size: vec3 };
const BOX_NODE: Schema<ModelNode> = json.object(NODE);

const ELEMENT_TYPE: Schema<ElementType> = json.object({
  name: text, material: text, cap: text, thickness: optional(number), layer: text,
  floor: optional(text), opened: optional(flag), host: optional(flag), ceiling: optional(flag),
  facade: optional(json.object({ raw: text }))
});
const GLAZED: Schema<Glazed> = json.object({
  ...NODE, kind: json.oneOf(['window', 'glassDoor']), label: optional(text), outer: FACING,
  cols: optional(number), transoms: optional(json.list(number)), below: LINES
});
const LEAF: Schema<Leaf> = json.object({ ...NODE, handle: optional(number) });
const OUTER_DOOR: Schema<OuterDoor> = json.object({
  ...NODE, kind: json.oneOf(['gate', 'entrance']), label: text, outer: FACING,
  leaves: json.list(LEAF), windows: optional(json.list(GLAZED))
});
const INNER_DOOR: Schema<InnerDoor> = json.object({
  ...NODE, kind: json.oneOf(['door']), label: text, hinge: FACING, opens: FACING,
  flush: FACING, product: text, extras: optional(texts)
});
/** an opening, by its kind */
const OPENING: Schema<Opening> = {
  check(value, at) {
    const kind = typeof value === 'object' && value !== null && 'kind' in value
      ? value.kind : undefined;
    if (kind === 'window' || kind === 'glassDoor') return GLAZED.check(value, at);
    if (kind === 'gate' || kind === 'entrance') return OUTER_DOOR.check(value, at);
    if (kind === 'door') return INNER_DOOR.check(value, at);
    throw new Error(`${at}.kind: one of window, glassDoor, gate, entrance, door; is ${
      JSON.stringify(kind)}`);
  }
};
const ELEMENT: Schema<Element> = json.object({
  ...NODE, type: text, floor: optional(text), top: optional(json.oneOf(['roof'])),
  section: optional(json.list(vec2)), below: LINES, cuts: optional(texts), outer: optional(SIDE),
  openings: optional(json.list(OPENING))
});
const ELEMENTS: Schema<Elements> = json.object({ ...NODE, elements: json.list(ELEMENT) });
const ROOM_PLACE: Schema<RoomPlace> = json.object({
  ...NODE, use: text, number, drawnArea: number, area: optional(RECTS),
  files: json.list(json.oneOf(['cabinets', 'docs', 'scene']))
});
const FLOOR: Schema<Floor> = json.object({
  ...NODE, level: text, inside: RECTS, elements: json.list(ELEMENT), rooms: json.list(ROOM_PLACE)
});
const ROOF_WINDOW: Schema<RoofWindow> = json.object({ ...NODE, label: text, place: text });
const ROOF: Schema<Roof> = json.object({
  ...NODE, pitch: number, eave: number, width: number, thickness: number, x: range,
  faces: json.object({ top: text, bottom: text, ends: text, eaves: text, reveals: text }),
  cap: text, cuts: texts, layer: text, floor: text,
  windowFrame: json.object({
    width: number, frame: range, glass: range, material: text, glazing: text, layer: text
  }),
  elements: json.list(ELEMENT), windows: json.list(ROOF_WINDOW)
});
const FLIGHT: Schema<Flight> = json.object({ x: vec2, y: vec2, first: number, count: number });
const VOID: Schema<Void> = json.object({ ...NODE, boxes: json.list(BOX_NODE) });
const STAIR: Schema<Stair> = json.object({
  ...NODE, risers: number, tread: number, material: text, layer: text,
  flights: json.list(FLIGHT), voids: json.list(VOID)
});
const FINISH: Schema<Finish> = json.object({
  elements: optional(texts), side: optional(SIDE), x: optional(OPEN_RANGE),
  y: optional(OPEN_RANGE), h: optional(OPEN_RANGE), below: LINES, material: text
});
const LEAF_LOOK: Schema<LeafLook> = json.object({
  material: text, depth: range, grooves: number, groove: text, grooveDepth: range,
  grooveHeight: number,
  handle: optional(json.object({
    length: number, width: number, depth: range, centre: number, material: text
  }))
});
const FRAMES: Schema<Frames> = json.object({
  width: number, depth: number, bar: number, glassDepth: number, material: text, glass: text,
  innerDoor: json.object({
    frame: number, stop: number, gap: number, bottom: number, depth: number, angle: number,
    material: text, frameMaterial: text,
    handle: json.object({
      height: number, inset: number, rosette: number, rosetteDepth: number, offset: number,
      lever: number, width: number, material: text
    })
  }),
  leaves: json.object({ gate: LEAF_LOOK, entrance: LEAF_LOOK })
});
const HOUSE_MODEL: Schema<HouseModel> = json.object({
  ...NODE, source: text, notes: texts, split: number, types: json.mapOf(ELEMENT_TYPE),
  frames: FRAMES, finishes: json.list(FINISH), foundation: ELEMENTS, floors: json.list(FLOOR),
  facade: ELEMENTS, roof: ROOF, stair: STAIR
});
const LAWN: Schema<Lawn> = json.object({
  rect: RECT, h: number, depth: number, material: text, aroundHouse: optional(flag)
});
const SURFACE: Schema<SiteSurface> =
  json.object({ name: text, rect: RECT, h: number, material: text });
const MODEL_FILE: Schema<ModelFile> = json.object({
  ...NODE, lawn: LAWN, surfaces: json.list(SURFACE), layer: text, floor: text,
  house: HOUSE_MODEL
});

/** every element of the house: its foundation's, its floors', its facade's, under its roof */
const elementsOf = (house: HouseModel): readonly Element[] => [
  ...house.foundation.elements, ...house.floors.flatMap(floor => floor.elements),
  ...house.facade.elements, ...house.roof.elements
];

/** the faults of a model the schema does not see: an id twice, a type or a cut naming nothing,
    an opening in an element that hosts none */
function faultsOf(model: ModelFile): readonly string[] {
  const { house } = model;
  const ids: string[] = [];
  const add = (node: ModelNode): void => { ids.push(node.id); };
  const addOpening = (opening: Opening): void => {
    add(opening);
    if (opening.kind === 'gate' || opening.kind === 'entrance') {
      opening.leaves.forEach(add);
      (opening.windows ?? []).forEach(add);
    }
  };
  [model, house, house.foundation, ...house.floors, house.facade, house.roof, house.stair]
    .forEach(add);
  for (const element of elementsOf(house)) {
    add(element);
    (element.openings ?? []).forEach(addOpening);
  }
  house.floors.forEach(floor => floor.rooms.forEach(add));
  house.roof.windows.forEach(add);
  house.stair.voids.forEach(each => { add(each); each.boxes.forEach(add); });
  const twice = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  const cuttable = new Set([...elementsOf(house).map(element => element.id),
    ...house.stair.voids.map(each => each.id)]);
  const elements = elementsOf(house);
  return [
    ...twice.map(id => `${id}: an id twice`),
    ...elements.filter(element => house.types[element.type] === undefined)
      .map(element => `${element.id}: type ${element.type}: not named`),
    ...[...elements, house.roof].flatMap(each => (each.cuts ?? [])
      .filter(cut => !cuttable.has(cut)).map(cut => `${each.id}: cut ${cut}: names nothing`)),
    ...elements.filter(element => element.openings?.length && !house.types[element.type]?.host)
      .map(element => `${element.id}: openings in an element that hosts none`)
  ];
}

async function read(url: URL): Promise<ModelFile> {
  const name = url.pathname.split('/').pop() ?? '';
  const model = await json.read(url, FORMAT, VERSION, `house: ${name}`, MODEL_FILE);
  const faults = faultsOf(model);
  if (faults.length) throw new Error(`house: ${name}: ${faults.join('; ')}`);
  return model;
}

/* ================= THE MODEL PLACED ================= */

/** a box from a zero, so big */
const boxAt = (zero: Vec3, size: Vec3): Box =>
  ({ x: [zero[0], zero[0] + size[0]], y: [zero[1], zero[1] + size[1]],
    h: [zero[2], zero[2] + size[2]] });
const plus = (zero: Vec3, offset: Vec3): Vec3 =>
  [zero[0] + offset[0], zero[1] + offset[1], zero[2] + offset[2]];
/** a node's own box, from its zero */
const extentOf = (node: ModelNode): Box => boxAt([0, 0, 0], node.size);

/** an element in the house: its zero, its box, its type */
interface PlacedElement {
  readonly element: Element;
  readonly type: ElementType;
  readonly box: Box;
}

/** a room in the house: its zero, its box */
interface PlacedRoom {
  readonly place: RoomPlace;
  readonly zero: Vec3;
  readonly box: Box;
}

/** every element and room with its box in the house's axes */
function placed(house: HouseModel): {
  readonly elements: readonly PlacedElement[]; readonly rooms: readonly PlacedRoom[];
} {
  const elements: PlacedElement[] = [];
  const rooms: PlacedRoom[] = [];
  const typeOf = (element: Element): ElementType => {
    const type = house.types[element.type];
    if (type === undefined) throw new Error(`house: ${element.id}: type ${element.type}`);
    return type;
  };
  const group = (zero: Vec3, list: readonly Element[]): void => {
    for (const element of list) {
      elements.push({ element, type: typeOf(element),
        box: boxAt(plus(zero, element.offset), element.size) });
    }
  };
  group(house.foundation.offset, house.foundation.elements);
  for (const floor of house.floors) {
    group(floor.offset, floor.elements);
    for (const place of floor.rooms) {
      const zero = plus(floor.offset, place.offset);
      rooms.push({ place, zero, box: boxAt(zero, place.size) });
    }
  }
  group(house.facade.offset, house.facade.elements);
  group(house.roof.offset, house.roof.elements);
  return { elements, rooms };
}

/* ================= WHAT THE HOUSE TELLS A ROOM ================= */

/** less than this is nothing */
const MM = 1;

/** a side of a room's footprint: along x (at a y) or along y (at an x), the way in, its run */
interface FootprintSide {
  readonly along: 'x' | 'y';
  readonly at: number;
  readonly inward: 1 | -1;
  readonly from: number;
  readonly to: number;
}

/** the sides of a footprint of rects: each rect's sides, less where another rect lies beyond
    one, touching it (no wall there) */
function sidesOf(rects: readonly Rect[]): readonly FootprintSide[] {
  const sides: FootprintSide[] = [];
  for (const rect of rects) {
    const four: readonly FootprintSide[] = [
      { along: 'x', at: rect.y[0], inward: 1, from: rect.x[0], to: rect.x[1] },
      { along: 'x', at: rect.y[1], inward: -1, from: rect.x[0], to: rect.x[1] },
      { along: 'y', at: rect.x[0], inward: 1, from: rect.y[0], to: rect.y[1] },
      { along: 'y', at: rect.x[1], inward: -1, from: rect.y[0], to: rect.y[1] }
    ];
    for (const side of four) {
      let runs: (readonly [number, number])[] = [[side.from, side.to]];
      for (const other of rects) {
        if (other === rect) continue;
        const run = side.along === 'x' ? other.x : other.y;
        const across = side.along === 'x' ? other.y : other.x;
        const beyond = side.inward > 0 ? across[1] : across[0];
        if (Math.abs(beyond - side.at) > MM) continue;
        runs = runs.flatMap(([a, b]): (readonly [number, number])[] =>
          [[a, Math.min(b, run[0])], [Math.max(a, run[1]), b]])
          .filter(([c, d]) => d - c > MM);
      }
      for (const [from, to] of runs) sides.push({ ...side, from, to });
    }
  }
  return sides;
}

/** a box moved by −zero: into a room's axes */
const inAxes = (box: Box, zero: Vec3): Box => ({
  x: [box.x[0] - zero[0], box.x[1] - zero[0]], y: [box.y[0] - zero[1], box.y[1] - zero[1]],
  h: [box.h[0] - zero[2], box.h[1] - zero[2]]
});

/** a wall's opening, in a room's axes: its box, its kind, its door line (none: not a passage) */
interface RoomOpening {
  readonly box: Box;
  readonly kind: string;
  readonly doorLine?: number;
}

/** the axis a wall runs along: its longer */
const runsAlong = (box: Box): 'x' | 'y' => (box.x[1] - box.x[0] >= box.y[1] - box.y[0] ? 'x' : 'y');

/** a room's shell, in its axes: its ceiling (the lowest slab over its footprint, over its floor;
    none: its own height), the roof's slopes over it, its walls (its footprint's sides, each with
    the openings of the host walls whose face is on it), its doorways (its part of each passage
    on its sides, from its side's line to the door's line) */
function shellOf(room: PlacedRoom, elements: readonly PlacedElement[], house: HouseModel):
  RoomShell {
  const r = room.box;
  const near = (box: Box): boolean =>
    box.x[0] < r.x[1] && box.x[1] > r.x[0] && box.y[0] < r.y[1] && box.y[1] > r.y[0];
  let low = r.h[1];
  const hosts: { readonly box: Box; readonly openings: readonly RoomOpening[] }[] = [];
  const openingsZero = (element: PlacedElement): Vec3 =>
    [element.box.x[0], element.box.y[0], element.box.h[0]];
  for (const each of elements) {
    const box = each.box;
    if (each.type.ceiling && near(box) && box.h[0] > r.h[0]) low = Math.min(low, box.h[0]);
    if (!each.type.host || !(box.h[0] < r.h[1] && box.h[1] > r.h[0])) continue;
    const across = runsAlong(box) === 'x' ? 1 : 0;
    hosts.push({
      box: inAxes(box, room.zero),
      openings: (each.element.openings ?? []).map(opening => {
        const own = boxAt(plus(openingsZero(each), opening.offset), opening.size);
        const line = houseShapes.doorLine(opening, own, box, house.frames);
        return {
          box: inAxes(own, room.zero), kind: opening.kind,
          ...(line === undefined ? {} : { doorLine: line - room.zero[across] })
        };
      })
    });
  }
  const footprint = room.place.area ?? [{ x: [0, r.x[1] - r.x[0]], y: [0, r.y[1] - r.y[0]] }];
  const doorways: Rect[] = [];
  const walls = sidesOf(footprint).map((side): RoomWall => {
    const on = hosts.flatMap(host => {
      const face = side.along === 'x' ? (side.inward > 0 ? host.box.y[1] : host.box.y[0])
        : (side.inward > 0 ? host.box.x[1] : host.box.x[0]);
      if (runsAlong(host.box) !== side.along || Math.abs(face - side.at) >= MM) return [];
      return host.openings.filter(opening => {
        const run = side.along === 'x' ? opening.box.x : opening.box.y;
        return run[0] < side.to && run[1] > side.from;
      });
    });
    for (const opening of on) {
      if (opening.doorLine === undefined) continue;
      const run = side.along === 'x' ? opening.box.x : opening.box.y;
      const u0 = Math.max(run[0], side.from);
      const u1 = Math.min(run[1], side.to);
      const c0 = Math.min(side.at, opening.doorLine);
      const c1 = Math.max(side.at, opening.doorLine);
      if (u1 - u0 >= MM && c1 - c0 >= MM) {
        doorways.push(side.along === 'x' ? { x: [u0, u1], y: [c0, c1] }
          : { x: [c0, c1], y: [u0, u1] });
      }
    }
    return { ...side, openings: on.map(opening => ({ box: opening.box, kind: opening.kind })) };
  });
  /* the roof's underside: up from either eave, h = eave + tan · y in the house's axes */
  const { roof } = house;
  const tan = Math.tan(roof.pitch * Math.PI / 180);
  const dy = r.y[0];
  const dh = r.h[0];
  const slopes: Slope[] = [
    { height: roof.eave - dh + tan * dy, rise: tan },
    { height: roof.eave - dh + tan * (roof.width - dy), rise: -tan }
  ];
  return {
    id: room.place.id, floor: footprint, ceilingHeight: low - r.h[0], slopes, walls, doorways
  };
}

/* ================= THE TREE ================= */

/** an opening's layer, by its kind */
const OPENING_LAYER: { readonly [kind in Opening['kind']]: string } = {
  window: 'windows', glassDoor: 'outerDoors', gate: 'outerDoors', entrance: 'outerDoors',
  door: 'innerDoors'
};

type TreeNode = NodeIn<HouseNode | RoomNode>;

/** a node of the model in the tree: its id, offset, box; its data, its children */
function nodeOf(node: ModelNode, data: HouseNode, children: readonly TreeNode[] = []):
  TreeNode {
  return {
    id: node.id, offset: node.offset, turn: 0, extent: extentOf(node), data,
    ...(children.length ? { children } : {})
  };
}

function openingNode(opening: Opening): TreeNode {
  const layer = OPENING_LAYER[opening.kind];
  const name = opening.name ?? opening.id;
  const children = opening.kind === 'gate' || opening.kind === 'entrance'
    ? [...opening.leaves.map(leaf => nodeOf(leaf, { kind: 'leaf', name: leaf.name ?? leaf.id,
      layer })), ...(opening.windows ?? []).map(openingNode)] : [];
  return nodeOf(opening, { kind: 'opening', name, opening, layer }, children);
}

function elementNode(element: Element, types: HouseModel['types']): TreeNode {
  const type = types[element.type];
  if (type === undefined) throw new Error(`house: ${element.id}: type ${element.type}`);
  return nodeOf(element, {
    kind: 'element', name: element.name ?? type.name, element, type, layer: type.layer
  }, (element.openings ?? []).map(openingNode));
}

/* ================= THE ROOMS' FILES ================= */

async function readRooms(model: ModelFile, folder: URL): Promise<RoomFilesById> {
  const places = model.house.floors.flatMap(floor => floor.rooms)
    .filter(place => place.files.includes('scene'));
  type Entry = readonly [string, RoomFiles];
  const files = await Promise.all(places.map(async (place): Promise<Entry> => {
    const scene = await roomAssembly.read(new URL(`${place.id}.scene.json`, folder));
    if (!place.files.includes('cabinets')) return [place.id, { scene }];
    const design = await cabinets.read(new URL(`${place.id}.cabinets.json`, folder));
    return [place.id, { scene, cabinets: design }];
  }));
  return Object.fromEntries(files);
}

/* ================= THE HOUSE ASSEMBLED ================= */

function assemble(model: ModelFile, files: RoomFilesById, catalog: Catalog): House {
  const { house } = model;
  /* each inner door's product: the library's */
  for (const element of elementsOf(house)) {
    for (const opening of element.openings ?? []) {
      if (opening.kind !== 'door') continue;
      try {
        catalog.product(opening.product);
      } catch (fault) {
        throw new Error(`house: ${opening.id}: ${fault instanceof Error ? fault.message : fault}`);
      }
    }
  }
  const { elements, rooms: placedRooms } = placed(house);
  const assembled: AssembledRoom[] = [];
  const problems: RoomProblem[] = [];
  const roomNode = (place: RoomPlace): TreeNode => {
    const where = placedRooms.find(each => each.place === place);
    if (where === undefined) throw new Error(`house: ${place.id}: not placed`);
    const shell = shellOf(where, elements, house);
    const data: HouseNode = { kind: 'room', name: place.name ?? place.id, place, shell };
    const own = files[place.id];
    if (!place.files.includes('scene') || own === undefined) return nodeOf(place, data);
    const room = roomAssembly.assemble(shell, own.scene, own.cabinets, catalog);
    assembled.push({ id: place.id, room });
    problems.push(...room.problems.map(problem => ({ ...problem, room: place.id })));
    return nodeOf(place, data, room.nodes);
  };
  const elementsGroup = (group: Elements): TreeNode =>
    nodeOf(group, { kind: 'group', name: group.name ?? group.id },
      group.elements.map(element => elementNode(element, house.types)));
  const { roof, stair } = house;
  const houseNode = nodeOf(house, { kind: 'house', name: house.name ?? house.id }, [
    elementsGroup(house.foundation),
    ...house.floors.map(floor => nodeOf(floor,
      { kind: 'floor', name: floor.name ?? floor.id, level: floor.level }, [
        ...floor.elements.map(element => elementNode(element, house.types)),
        ...floor.rooms.map(roomNode)
      ])),
    elementsGroup(house.facade),
    nodeOf(roof, { kind: 'roof', name: roof.name ?? roof.id, layer: roof.layer }, [
      ...roof.elements.map(element => elementNode(element, house.types)),
      ...roof.windows.map(window => nodeOf(window, {
        kind: 'roofWindow', name: window.name ?? window.id, window,
        layer: roof.windowFrame.layer
      }))
    ]),
    nodeOf(stair, { kind: 'stair', name: stair.name ?? stair.id, layer: stair.layer },
      stair.voids.map(each => nodeOf(each, { kind: 'void', name: each.name ?? each.id },
        each.boxes.map(box => nodeOf(box, { kind: 'void', name: box.name ?? box.id })))))
  ]);
  const tree = nodeOf(model, {
    kind: 'site', name: model.name ?? model.id, layer: model.layer, floor: model.floor
  }, [houseNode]);
  return { tree, rooms: assembled, problems };
}

/* ================= THE MENU'S PLACES ================= */

function places(model: ModelFile): readonly FloorPlaces[] {
  return model.house.floors.map(floor =>
    ({ id: floor.id, name: floor.name ?? floor.id, rooms: floor.rooms }));
}

export const houses: Houses = { read, readRooms, assemble, places };
