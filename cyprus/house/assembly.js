// @ts-check
// house/assembly.js: the site and its house from their model (model.json, next to this file) as a hierarchy (core/hierarchy.js):
// the site at the root, the house on it, its assemblies and floors, their elements, the openings in their walls, the rooms as
// places, what stands in them (room/assembly.js); what it tells a room of itself (roomFacts: its ceiling, its openings). A node without its own layer or floor takes its type's (geometry.types): the model names them once, per type. What is
// drawn of the house: house/shapes.js; of the site: its lawn round the house and its surfaces.

import { createHierarchy } from '../core/hierarchy.js';
import { readFormat } from '../core/tools.js';
import { houseShapes } from './shapes.js';
import { assembleRoom } from '../room/assembly.js';

/** @typedef {import('../core/hierarchy.js').HierarchyNode} HierarchyNode */
/** @typedef {import('../types.js').Part} Part */
/** @typedef {HierarchyNode & { children?: HouseNode[], parts?: Part[], movers?: import('../types.js').Mover[], [field: string]: any }} HouseNode  a node of model.json: the hierarchy's fields and its own (house/project.md); parts: what is drawn of it, in its own axes; movers: its moving parts */
/** @typedef {{ name: string, layer?: string, floor?: string, [field: string]: any }} HouseType  a type of model.json (geometry.types) */

const VERSION = 1;   // of model.json's format, house

/**
 * The hierarchy of the site and its house, from model.json, and what stands in its rooms (room/assembly.js), with the problems
 * of their cabinets. The house is the node house; its geometry (types, frames, finishes) stays on it; its axes are
 * doc/archon.md's: x East, y North, h up (right-handed), zero at its front-right (South-West) corner at ±0.00. drafts: a room's
 * files in place of the repo's: its cabinets, its scene (room/assembly.js).
 * @param {import('../types.js').Catalog} catalog @param {Record<string, { cabinets?: import('../types.js').CabinetsFile, scene?: import('../types.js').SceneFile }>} [drafts]
 * @returns {Promise<{ hierarchy: ReturnType<typeof createHierarchy<HouseNode>>, problems: import('../types.js').RoomProblem[], laid: import('../types.js').Laid[], rooms: Record<string, import('../types.js').AssembledRoom> }>}  laid: the rooms' tiles, counted; rooms: each as assembled (its files, its cabinets built)
 */
export async function assembleHouse(catalog, drafts = {}) {
  /* the tree as built: nodes of its own, made from the model's (the model as read stays as it is: frozen) */
  const { format, version, ...root } = structuredClone(await readFormat(new URL('model.json', import.meta.url), 'house', VERSION, 'house: model.json'));
  const house = /** @type {HouseNode} */ (root.children.find((/** @type {HouseNode} */ n) => n.id === 'house'));
  /** @type {Record<string, HouseType>} */
  const types = house.geometry.types;
  /** its own layer and floor, or its type's @param {HouseNode} n */
  (function typed(n) {
    const t = types[n.type];
    if (n.layer === undefined && t?.layer !== undefined) n.layer = t.layer;
    if (n.floor === undefined && t?.floor !== undefined) n.floor = t.floor;
    (n.children || []).forEach(typed);
  })(house);
  const built = createHierarchy(/** @type {HouseNode} */ (root));
  houseShapes(built, house);
  root.parts = siteParts(built, root, house);
  built.walk(n => { if (/** @type {HouseNode} */ (n).area) Object.assign(n, roomFacts(built, house, /** @type {HouseNode} */ (n))); });
  /* each room with a scene: its node handed to it, what stands in it added under it there */
  /** @type {HouseNode[]} */
  const withScene = [];
  built.walk(n => { if (Array.isArray(n.files) && n.files.includes('scene')) withScene.push(n); });
  /** @type {import('../types.js').RoomProblem[]} */
  const problems = [];
  /** @type {import('../types.js').Laid[]} */
  const laid = [];
  /** @type {Record<string, import('../types.js').AssembledRoom>} */
  const rooms = {};
  for (const room of withScene) {
    const R = await assembleRoom(room, catalog, drafts[room.id]);
    problems.push(...R.problems); laid.push(...R.laid); rooms[room.id] = R.assembled;
  }
  const hierarchy = createHierarchy(/** @type {HouseNode} */ (root));   // the whole tree, the rooms' things in it
  return { hierarchy, problems, laid, rooms };
}

/** @type {string[]} the openings a room has in its walls: a door, a gate, a window */
const OPENINGS = ['door', 'glassDoor', 'gate', 'entrance', 'window'];

/**
 * What the house tells a room of itself, in the room's axes: its ceilingHeight (the lowest slab or ceiling of the house over its
 * footprint, from its floor; none: the room's height), its slopes (the roof's underside over it, each h = a + s · y) and its
 * openings (each a box through its wall, within 600 of its footprint).
 * @param {ReturnType<typeof createHierarchy<HouseNode>>} H @param {HouseNode} house @param {HouseNode} room @returns {{ ceilingHeight: number, slopes: import('../core/geometry.js').Slope[], openings: number[][] }}
 */
function roomFacts(H, house, room) {
  const r = H.box(room), zero = H.place(room), near = (/** @type {number[]} */ b, /** @type {number} */ m) => b[0] < r[1] + m && b[1] > r[0] - m && b[2] < r[3] + m && b[3] > r[2] - m;
  let low = r[5];
  /** @type {number[][]} */
  const openings = [];
  H.walk(n => {
    if ((n.type === 'slab' || n.type === 'ceiling')) { const b = H.box(n); if (near(b, 0) && b[4] > r[4] + 100) low = Math.min(low, b[4]); }
    if (OPENINGS.includes(n.type)) { const b = H.box(n); if (near(b, 600) && b[4] < r[5] && b[5] > r[4]) openings.push(b.map((v, i) => v - zero[i >> 1])); }
  });
  /* the roof's underside, its two slopes up from the eaves to the ridge: in the house's axes h = eave + tan · y, and from the other eave */
  const roof = /** @type {HouseNode | null} */ (H.node('house/roof')), /** @type {import('../core/geometry.js').Slope[]} */ slopes = [];
  if (roof?.pitch) {
    const tan = Math.tan(roof.pitch * Math.PI / 180), h = H.place(house), dy = r[2] - h[1], dh = r[4] - h[2];
    slopes.push({ a: roof.eave - dh + tan * dy, s: tan }, { a: roof.eave - dh + tan * (roof.width - dy), s: -tan });
  }
  return { ceilingHeight: low - r[4], slopes, openings };
}

/**
 * The site's parts, in its axes: the lawn round the house's footprint (the box round its elements), the surfaces on the lawn.
 * @param {ReturnType<typeof createHierarchy<HouseNode>>} H @param {HouseNode} site @param {HouseNode} house @returns {Part[]}
 */
function siteParts(H, site, house) {
  const L = site.lawn;
  /** @type {number[][]} */
  const boxes = [];
  H.walk(n => { if (n.parts && n !== site && H.chain(n).includes(house)) boxes.push(H.box(n)); });
  const foot = [Math.min(...boxes.map(b => b[0])), Math.max(...boxes.map(b => b[1])), Math.min(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))];
  const [x0, x1, y0, y1] = L.rect, h0 = L.h - L.depth, h1 = L.h;
  /** @type {number[][]} the lawn: the four strips round the footprint */
  const lawn = L.aroundBuilding ? [[x0, x1, y0, foot[2]], [x0, x1, foot[3], y1], [x0, foot[0], foot[2], foot[3]], [foot[1], x1, foot[2], foot[3]]] : [[x0, x1, y0, y1]];
  return [
    ...lawn.filter(r => r[0] < r[1] && r[2] < r[3]).map(r => /** @type {Part} */ ({ form: 'box', box: [...r, h0, h1], material: L.material, edges: false })),
    ...site.surfaces.map((/** @type {{ rect: number[], h: number, material: string }} */ s) => /** @type {Part} */ ({ form: 'box', box: [...s.rect, h1, s.h], material: s.material, edges: false }))];
}

/**
 * The menu's places: each floor and its rooms, as the model has them (a floor's nodes with a floor area).
 * @param {{ node: (path: string) => any }} H @returns {{ id: string, name: string, rooms: { id: string, number?: number, name: string, files: string[] }[] }[]}
 */
export function placesOf(H) {
  return (H.node('house').children || []).filter((/** @type {any} */ n) => n.type === 'floor').map((/** @type {any} */ F) => ({
    id: F.id, name: F.name || F.id,
    rooms: (F.children || []).filter((/** @type {any} */ n) => n.area).map((/** @type {any} */ r) => ({ id: r.id, number: r.number, name: r.name || r.id, files: r.files || [] }))
  }));
}
