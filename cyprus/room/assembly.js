// @ts-check
// room/assembly.js: what stands in the rooms, from their scenes (room/<room>.scene.json, format scene): a room's scene places
// its things and nothing else: each group of its cabinets (room/<room>.cabinets.json, built by room/cabinets.js, which knows no
// room) and each fixture (a product of the library: a WC, a mirror, a shower) by its zero, at the wall, at its left end as one
// sees its front, and the way it faces; what the owner builds (a casing: a box less its cuts); its lamps (a downlight in the
// ceiling, a pendant over a table), lit at night; the room's one metal; and its tiles, the floor's and the walls' (each its
// product, size, depth, the way it runs, pattern, the point it is laid from in every direction and the grout's colour: kept
// on the room's node, as tiles). A room with no scene has none of these. The ceiling: the lowest slab or ceiling of the
// house over the room. A room has a scene when its node lists
// it in files. Adds them under the room's node: the hierarchy grows from the house down. What reaches the ceiling (a hood's
// chimney) is made as tall as the room over it.
// @diagram room/: what stands in the rooms: scenes, cabinets, tiles
// @diagram room/*.scene.json: where things stand: cabinet groups, fixtures, built-ins, lamps, the room's metal, its tiles. No scene: an empty room
// @diagram makes: tiles, lamp, builtIn, product

import { cabinetsOf, readCabinets } from './cabinets.js';
import { PATTERNS, SHIFT, edgeCuts, layTiles, pointOf, tiledSurfaces } from './tiles.js';
import { bodyOf, formatsOf, shapeOf, shapeOfNode, tileOf } from '../library/shapes.js';
import { MM, area2, boxesMinus, hRange, lineUnder, prism, prismIntersect, solidOf, under, zeroAt } from '../core/geometry.js';
import { createHierarchy } from '../core/hierarchy.js';
import { jsonText, readFormat } from '../core/tools.js';

/** @typedef {import('../types.js').Catalog} Catalog */
/** @typedef {import('../core/hierarchy.js').HierarchyNode} HierarchyNode */
/** @typedef {ReturnType<typeof import('../core/hierarchy.js').createHierarchy<HierarchyNode & Record<string, any>>>} Hierarchy */
/** @typedef {import('../types.js').RoomProblem} RoomProblem */
/** @typedef {import('../types.js').SceneFile} SceneFile */
/** @typedef {import('../types.js').CabinetsFile} CabinetsFile */

const VERSION = 1;   // of the format scene
/** @typedef {import('./tiles.js').Surface} Surface */

/**
 * A room's tiles, as its scene lays them over its surfaces (room/tiles.js: the floor, the walls, the faces of what is built
 * before them): on each one layer, from what it lies on to the tiles' face, as the walls' blocks and the facade's EPS are
 * (core/surfaces: nothing in one plane twice); its look the tiles' (its part's product and tile: their size, joint, the rows'
 * shift, from the point they are laid from; the grout its colour). The single tiles only counted here. Two nodes under the room:
 * floorTiles (layer floorTiles), wallTiles (wallTiles: the casings' too); what was laid, counted, beside them (Laid).
 * @param {Hierarchy} H @param {HierarchyNode & Record<string, any>} room @param {NonNullable<SceneFile['tiles']>} tiles  the scene's @param {import('./tiles.js').BuiltIn[]} built
 * @param {number[][]} inFloor  what is set into the floor, its box in the room's axes: the floor's tiles end round it @param {Catalog} catalog
 * @returns {Laid[]}
 */
function roomTiles(H, room, tiles, built, inFloor, catalog) {
  const size = /** @type {number[]} */ (room.size), rects = room.area || [[0, size[0], 0, size[1]]], C = room.ceilingHeight;
  const tile = /** @type {Record<string, any>} */ ({}), /** @type {Laid[]} */ laid = [];
  for (const k of /** @type {('floor' | 'walls')[]} */ (['floor', 'walls'])) if (tiles[k]) {
    const t = /** @type {any} */ (tiles[k]), own = /** @type {any} */ (tileOf(catalog.product(t.product), t.size));
    tile[k] = { ...own, joint: t.joint ?? own.joint };   // its joint: the scene's, or the product's
  }
  const surfaces = tiledSurfaces({ rects, height: C, slopes: room.slopes || [], walls: room.walls, doorways: room.doorways || [], built, inFloor }, !!tiles.floor, !!tiles.walls);
  for (const k of /** @type {('floor' | 'walls')[]} */ (['floor', 'walls'])) {
    const t = tiles[k], T = tile[k];
    if (!t) continue;
    const [U, V] = t.dir === 'x' ? [T.len, T.wid] : [T.wid, T.len], parts = /** @type {any[]} */ ([]);
    /* the tiles' look: their photo a tile at its size, the joints between in the grout's colour, a row shifted along the length */
    const look = { product: t.product, tile: { size: [U, V], joint: T.joint, shift: SHIFT[t.pattern] || 0, along: t.dir === 'x' ? 0 : 1 }, color: t.grout };
    const total = { area: 0, tiles: 0, whole: 0, cut: 0 }, /** @type {import('../types.js').LaidSurface[]} */ laidSurfaces = [], mine = surfaces.filter(x => x.layout === k);
    /* every surface its own point; none missing, none of a surface the room has not */
    const missing = mine.filter(s => !t.offset[s.id]).map(s => s.id), unknown = Object.keys(t.offset).filter(id => !mine.some(s => s.id === id));
    if (missing.length || unknown.length) throw new Error(`room: ${room.id}.scene.json: tiles.${k}.offset: ${[...missing.map(id => id + ': no point [x, y]'), ...unknown.map(id => id + ': no such surface')].join('; ')}`);
    for (const s of mine) {
      const offset = t.offset[s.id];
      const { count, pieces } = layTiles(s.rects, T, { dir: t.dir, pattern: t.pattern, offset, under: s.lines });
      laidSurfaces.push({ id: s.id, name: s.name, offset, cuts: edgeCuts(pieces) });
      for (const c of /** @type {(keyof typeof total)[]} */ (Object.keys(total))) total[c] += count[c];
      /* the tiles have no thickness: where they lie, a texture on what they cover (as a facade on its EPS, app/view3d.js); its zero where they are laid from */
      for (const r of s.rects) { const poly = under(r, s.lines); if (poly) parts.push({ form: 'face', points: poly.map(q => pointOf(s, q)), n: s.n, ...look, uvAt: pointOf(s, offset) }); }
    }
    total.area = Math.round(total.area * 100) / 100;
    const id = k === 'floor' ? 'floorTiles' : 'wallTiles';
    H.add(room, { id, name: k === 'floor' ? 'Floor tiles' : 'Wall tiles', type: 'tiles', layer: id, offset: [0, 0, 0], parts });   // no size: its faces give its box
    laid.push({ room: room.id, where: k, tiles: t, count: total, surfaces: laidSurfaces });
  }
  return laid;
}
/** @typedef {import('../types.js').Laid} Laid */
/** @type {Record<string, number>} the way a group's fronts face: its turn (its y, toward the wall, the other way) */
const FRONT = { S: 0, E: 1, N: 2, W: 3 };
/**
 * A scene file as its text, as the repo writes it: a field a line; tiles, cabinets, fixtures and lamps an entry a line, builtIns
 * an item a line.
 * @param {SceneFile} scene @returns {string}
 */
export const sceneText = scene => jsonText(scene, (k, v) => Array.isArray(v)
  || (v && typeof v === 'object' && Object.values(v).every(x => x && typeof x === 'object' && !Array.isArray(x))));

/**
 * What is wrong in a scene, one list (none: it is read as it is): its fixtures (a product of the library as chosen, facing
 * N, E, S or W), its tiles, its lamps (a downlight or a pendant at [x, y]), its cabinet groups (facing N, E, S or W at
 * [x, y, h]).
 * @param {any} scene @param {Catalog} catalog @returns {string[]}
 */
export function sceneFaults(scene, catalog) {
  const faults = [];
  for (const [id, f] of Object.entries(scene.fixtures || {})) {
    try { catalog.product(f.product, f.chosen); } catch { faults.push(`fixture ${id}: no product ${f.product}${f.chosen ? ' ' + JSON.stringify(f.chosen) : ''} in the library`); }
    if (!(f.front in FRONT)) faults.push(`fixture ${id}: front N, E, S or W`);
  }
  if (scene.tiles !== undefined) faults.push(...tilesFaults(scene.tiles, catalog));
  for (const [id, l] of Object.entries(scene.lamps || {})) if (!['downlight', 'pendant'].includes(l.kind) || !(Array.isArray(l.at) && l.at.length === 2)) faults.push(`lamp ${id}: kind downlight or pendant, at [x, y]`);
  for (const [n, at] of Object.entries(scene.cabinets || {})) if (!(at.front in FRONT) || !(Array.isArray(at.offset) && at.offset.length === 3 && at.offset.every(Number.isFinite))) faults.push(`cabinets ${n}: front N, E, S or W and an offset [x, y, h]`);
  return faults;
}
/**
 * A room's tiles from its scene: the floor's, the walls'. Each: a product of the tiles, its size (one of its formats; none:
 * its own), dir (x or y: the tiles' length along x, or along the wall; on a wall along y, along y), its
 * pattern, its joint's width (none: the product's), each surface's point it is laid from ({ id: [x, y] }, room/tiles.js) and
 * the grout's colour. What is wrong: a list.
 * @param {any} tiles @param {Catalog} catalog @returns {string[]}
 */
function tilesFaults(tiles, catalog) {
  const faults = [];
  if (typeof tiles !== 'object' || !tiles) return ['tiles: floor and walls'];
  for (const k of Object.keys(tiles)) if (!['floor', 'walls'].includes(k)) faults.push(`tiles: ${k}: only floor and walls`);
  for (const k of ['floor', 'walls']) {
    const t = tiles[k];
    if (t === undefined) continue;
    let p = /** @type {any} */ (null);
    try { p = catalog.product(t.product); } catch { /* below */ }
    if (!p || !tileOf(p)) { faults.push(`tiles.${k}: product: not a tile (${t.product})`); continue; }
    if (t.size !== undefined && !tileOf(p, t.size)) faults.push(`tiles.${k}: size: one of ${formatsOf(p).map(f => f.join('x')).join(', ')}`);
    if (!['x', 'y'].includes(t.dir)) faults.push(`tiles.${k}: dir: x or y`);
    if (!PATTERNS.includes(t.pattern)) faults.push(`tiles.${k}: pattern: ${PATTERNS.join(', ')}`);
    const point = (/** @type {any} */ p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
    if (!(t.offset && typeof t.offset === 'object' && !Array.isArray(t.offset) && Object.values(t.offset).every(point))) faults.push(`tiles.${k}: offset: each surface's point { id: [x, y] }`);
    if (t.joint !== undefined && !(Number.isFinite(t.joint) && t.joint > 0)) faults.push(`tiles.${k}: joint: mm > 0`);
    if (!(typeof t.grout === 'string' && /^#[0-9a-f]{6}$/i.test(t.grout))) faults.push(`tiles.${k}: grout: a colour #rrggbb`);
    const extra = Object.keys(t).filter(a => !['product', 'size', 'dir', 'pattern', 'joint', 'offset', 'grout'].includes(a));
    if (extra.length) faults.push(`tiles.${k}: ${extra.join(', ')}: not known`);
  }
  return faults;
}

/**
 * A lamp's bodies and lights, in its node's axes (its zero on the floor under it): a downlight in the ceiling (a tube, its bulb,
 * a spot down); a pendant (a cable, a dome shade, a ring in the room's metal, a bulb; a soft point and a spot down), its shade's
 * rim at bottom.
 * @param {string} kind @param {number} C  the ceiling @param {number} [bottom]
 * @returns {{ parts: import('../types.js').Part[], lights: import('../types.js').Light[] }}
 */
function lampOf(kind, C, bottom = 1750) {
  const UP = [0, 0, 1], DOWN = [0, 0, -1];
  if (kind === 'downlight') return {
    parts: [{ form: 'cylinder', radius: [35, 35], length: 100, segments: 40, open: true, side: 'double', at: [0, 0, C - 50], axis: UP, material: 'tube' },
      { form: 'disc', radius: [27], segments: 32, at: [0, 0, C - 85], axis: DOWN, material: 'bulb' }],
    lights: [{ kind: 'spot', at: [0, 0, C - 90], target: [0, 0, 0], color: '#fff0dc', intensity: 11, distance: 0, angle: 1.0, penumbra: 1, decay: 2, shadow: false }] };
  const h = bottom;
  return {
    parts: [{ form: 'cylinder', radius: [2, 2], length: C - h - 90, segments: 6, at: [0, 0, (C + h + 90) / 2], axis: UP, material: 'gasket' },
      { form: 'sphere', radius: [150], segments: 32, arc: [0, Math.PI / 2], at: [0, 0, h + 60], material: 'blackMetal' },
      { form: 'sphere', radius: [148], segments: 32, arc: [0, Math.PI / 2], side: 'back', at: [0, 0, h + 60], material: 'shadeInside' },
      { form: 'torus', radius: [150], tube: 4, segments: 48, at: [0, 0, h + 60], axis: UP, material: 'metal' },
      { form: 'cylinder', radius: [14, 14], length: 40, segments: 16, at: [0, 0, h + 180], axis: UP, material: 'gasket' },
      { form: 'sphere', radius: [32], segments: 20, at: [0, 0, h + 135], material: 'bulb' }],
    lights: [{ kind: 'point', at: [0, 0, h + 135], color: '#ffd9a8', intensity: 1.2, distance: 0.9, decay: 2, shadow: false },
      { kind: 'spot', at: [0, 0, h + 135], target: [0, 0, 0], color: '#ffd9a8', intensity: 7, distance: 5, angle: 1.2, penumbra: 0.8, decay: 2, shadow: false }] };
}


/** a room's scene (room/<id>.scene.json, next to this module), read and checked: its one reader @param {string} id @returns {Promise<SceneFile>} */
const readScene = id => readFormat(new URL(`${id}.scene.json`, import.meta.url), 'scene', VERSION, `room: ${id}.scene.json`);

/**
 * A room's files: its scene; its cabinets file when the scene places cabinets. draft: a file in place of the repo's.
 * @param {string} id @param {{ cabinets?: CabinetsFile, scene?: SceneFile }} [draft] @returns {Promise<import('../types.js').Files>}
 */
export async function readFiles(id, draft = {}) {
  const scene = draft.scene ?? await readScene(id);
  return scene.cabinets ? { scene, cabinets: draft.cabinets ?? await readCabinets(id) } : { scene };
}

/**
 * What stands in a room, from its scene, added under its node (the room knows only its node: its size, its area, and what the
 * house told it of itself: its ceilingHeight, slopes and openings, in its own axes); beside the tree, its cabinets' problems,
 * the tiles laid, counted (what the documents count), and the room as assembled: its files as read (or the drafts in their
 * place) and its cabinets built once (what the documents take). A scene with faults (sceneFaults) throws, all of them. draft: the room's files in place of
 * the repo's (its cabinets: the Cabinet mode's; its scene: Finish's), shown until the page is loaded again.
 * @param {HierarchyNode & Record<string, any>} room @param {Catalog} catalog @param {{ cabinets?: CabinetsFile, scene?: SceneFile }} [draft]
 * @returns {Promise<{ problems: RoomProblem[], laid: Laid[], assembled: import('../types.js').AssembledRoom }>}
 */
export async function assembleRoom(room, catalog, draft = {}) {
  const H = /** @type {Hierarchy} */ (createHierarchy(room));   // the room's own: its axes the root's
  /** @type {RoomProblem[]} */
  const problems = [];
  /** @type {Laid[]} */
  const laid = [];
  const files = await readFiles(room.id, draft), { scene } = files;
  const faults = sceneFaults(scene, catalog);
  if (faults.length) throw new Error(`room: ${room.id}.scene.json: ${faults.join('; ')}`);
  /** @type {import('../types.js').AssembledRoom} */
  let assembled = { files, cabinets: null };
  if (scene.metal !== undefined) room.settings = { ...room.settings, metal: scene.metal };
  const builtIns = scene.builtIns || [];
  /* fixtures: a product, its body's size (or the scene's depth, length, height: as it is built here), at its zero, turned; the
     side a door of it hangs on (hand) its option;
     one set into the floor (inFloor: a linear drain) the floor's tiles end round: its footprint in the room's axes */
  /** @type {number[][]} */
  const inFloor = [];
  for (const [id, f] of Object.entries(scene.fixtures || {})) {
    const A = catalog.product(f.product, f.chosen), size = bodyOf(A, { width: f.length, depth: f.depth, height: f.height }), options = f.hand ? { hand: f.hand } : {};
    const offset = zeroAt(f.offset, shapeOf(A, size, options).anchor, FRONT[f.front]);   // the scene's point its anchor's (none: its zero)
    const n = H.add(room, { id, name: A.name, type: 'product', product: f.product, ...(f.chosen ? { chosen: f.chosen } : {}), ...(f.hand ? { options } : {}), layer: f.layer, offset, turn: FRONT[f.front], size: [size[0], -size[1], size[2]] });   // its depth before the wall: negative y
    if (f.inFloor) {
      const b = H.box(n), [p, q] = [[b[0], b[2], b[4]], [b[1], b[3], b[5]]].map(v => H.fromRoot(room, v));
      inFloor.push([0, 1, 2].flatMap(i => [Math.min(p[i], q[i]), Math.max(p[i], q[i])]));
    }
  }
  if (scene.tiles !== undefined) {
    laid.push(...roomTiles(H, room, scene.tiles, builtIns.map((/** @type {{ box: number[], cuts?: number[][] }} */ b) => ({ box: b.box, cuts: b.cuts || [] })), inFloor, catalog));
  }
  /* what the owner builds: a box less its cuts (a niche), in the room's axes */
  builtIns.forEach((/** @type {any} */ b, /** @type {number} */ k) => {
    const [x0, x1, y0, y1, h0, h1] = b.box;
    /** a box in the built-in's axes @param {import('../core/geometry.js').Box} q @returns {import('../core/geometry.js').Box} */
    const local = q => [q[0] - x0, q[1] - x0, q[2] - y0, q[3] - y0, q[4] - h0, q[5] - h0];
    /* under the roof's slopes (the room's, in its axes): up to the ceiling, cut along them (a casing under a slope: a trapezium) */
    const slopes = (room.slopes || []).map((/** @type {import('../core/geometry.js').Slope} */ l) => lineUnder({ a: l.a + l.s * y0 - h0, s: l.s }));
    H.add(room, { id: 'builtIn' + (k + 1), name: b.name, type: 'builtIn', layer: 'casings', offset: [x0, y0, h0], size: [x1 - x0, y1 - y0, h1 - h0],
      parts: boxesMinus([local(b.box)], (b.cuts || []).map(local)).map(box => { const S = prism(box, slopes); return { form: 'prism', x: [S.x1, S.x2], poly: S.poly, material: b.material }; }) });
  });
  /* lamps: under the ceiling over the room, at their place in its axes */
  const ceiling = room.ceilingHeight;
  for (const [id, l] of Object.entries(scene.lamps || {})) {
    H.add(room, { id, name: l.kind === 'pendant' ? 'Pendant' : 'Downlight', type: 'lamp', layer: l.kind + 's', offset: [l.at[0], l.at[1], 0], ...lampOf(l.kind, ceiling, l.bottom) });
  }
  if (!scene.cabinets || !files.cabinets) return { problems, laid, assembled };
  const built = cabinetsOf(files.cabinets, catalog);
  assembled = { files, cabinets: built };
  problems.push(...built.problems.map(p => ({ ...p, room: room.id })));
  for (const group of built.groups) {
    const n = group.id.slice(1), at = scene.cabinets[n];
    if (!at) { problems.push({ room: room.id, index: null, text: `Group ${n} is not in the scene - not placed.`, skipped: true }); continue; }
    H.add(room, Object.assign(group, { offset: at.offset, turn: FRONT[at.front] }));
    /* what reaches the ceiling (a hood's chimney): as tall as the room over it */
    H.walk(n => { if (n.ceiling && n.size && H.chain(n).includes(group)) n.size[2] = /** @type {number[]} */ (room.size)[2] - H.fromRoot(room, H.place(n))[2]; });
  }
  for (const n of Object.keys(scene.cabinets)) if (!built.groups.some(g => g.id === 'g' + n)) problems.push({ room: room.id, index: null, text: `The scene places group ${n}, the cabinets have none.`, skipped: false });
  return { problems, laid, assembled };
}

/**
 * The solids under a node that meet (more than a touch): each pair by their paths from the node and their layers. Not the
 * parts of one product (drawn as one), nor what a casing hides (the WC's frame, the riser). keep: which pairs count.
 * @param {Hierarchy} H @param {HierarchyNode & Record<string, any>} node @param {Catalog} catalog
 * @param {(a: HierarchyNode, b: HierarchyNode) => boolean} keep @returns {{ items: string[], solids: number }}
 */
export function meetings(H, node, catalog, keep) {
  /** @type {{ S: NonNullable<ReturnType<typeof solidOf>>, b: number[], n: HierarchyNode, what: string, layer: string, product: string }[]} */
  const solids = [];
  H.walk(n => {
    if (n === node || !H.chain(n).includes(node)) return;
    const N = /** @type {any} */ (n), frame = { at: H.place(n), turn: H.turnOf(n) }, product = N.product && !N.parts;
    for (const p of N.parts || shapeOfNode(N, catalog)?.parts || []) {
      const S = solidOf(p, frame), layer = p.layer ?? H.layer(n) ?? '';
      if (!S) continue;
      const ys = S.poly.map(q => q[0]), [h0, h1] = hRange(S);
      solids.push({ S, b: [S.x1, S.x2, Math.min(...ys), Math.max(...ys), h0, h1], n, what: H.path(n).slice(H.path(node).length + 1) + ' ' + layer, layer, product: product ? H.path(n) : '' });
    }
  });
  const HIDDEN = ['wcFrame', 'riser'], items = new Set();
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
    const a = solids[i], b = solids[j];
    if (a.product && a.product === b.product) continue;
    if ((a.layer === 'casings' && HIDDEN.includes(b.layer)) || (b.layer === 'casings' && HIDDEN.includes(a.layer))) continue;
    if (!keep(a.n, b.n)) continue;
    if (![0, 1, 2].every(k => Math.min(a.b[2 * k + 1], b.b[2 * k + 1]) - Math.max(a.b[2 * k], b.b[2 * k]) >= MM)) continue;
    const common = prismIntersect(a.S, b.S);
    if (common && (common.x2 - common.x1) * area2(common.poly) >= MM * MM * MM) items.add(`${a.what} × ${b.what}`);
  }
  return { items: [...items], solids: solids.length };
}

/**
 * A room's own checks, for its Documents' Test: no solid in another, of whatever stands in it (boards, fronts, drawers,
 * fittings, appliances, worktops, fixtures, casings, its tiles), each meeting listed, the accepted ones too (two plinths crossing
 * in a corner, a loose shelf at a hinge post): seen, so known to be checked.
 * @param {Hierarchy} H @param {HierarchyNode & Record<string, any>} room @param {Catalog} catalog @returns {import('../core/hierarchy.js').Check[]}
 */
export function roomChecks(H, room, catalog) {
  const { items, solids } = meetings(H, room, catalog, () => true);
  return [{ name: 'Room: no solid in another', about: `Every solid in the room (${solids}) against every other: each meeting of 1 mm or more each way listed, the accepted ones too (two plinths crossing in a corner, a loose shelf at a hinge post). Checked: what is a box or a prism (boards, fronts, worktops, casings, the bodies of appliances and fixtures). Not checked: what is round or bent (pipes, legs, hinge cups, taps, lamps, a basin's bowl), seen in the 3D view; the tiles (they have no thickness); nor the parts of one product, nor what a casing hides (the WC's frame, the riser).`, items }];
}
