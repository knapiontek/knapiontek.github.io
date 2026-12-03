// @ts-check
// app/view2d.js: the 2D view (the menu's 2D): the house's plan, one sheet per floor (core/plan.js draws), the garden at the top:
// what the cut meets (a floor's cut, app.json: view.plan), the stair, the roof's clear heights and windows, the inner doors
// open, the openings' labels, the rooms' areas and names, the dimensions. A room's view: its room cut out of the house (the
// walls round it), its furniture seen from above. From the hierarchy the 3D view draws; the plan's u is the house's −y, its v
// the house's −x (a turn, not a mirror). Knows no house's file and no room's: what the nodes say. All of it, whatever the
// panel shows.

import { planDrawer } from '../core/plan.js';
import { component, part } from '../core/ui.js';
import { cutBy, hRange, put, sectionAt, solidOf, SIDES } from '../core/geometry.js';
import { shapeOf } from '../library/shapes.js';

/** @typedef {import('../core/plan.js').UV} UV */
/** @typedef {import('../core/plan.js').Rect} Rect */
/** @typedef {import('../core/plan.js').Seen} Seen */
/** @typedef {import('../core/hierarchy.js').HierarchyNode & { parts?: import('../types.js').Part[], children?: Node[], [field: string]: any }} Node */
/** @typedef {ReturnType<typeof import('../core/hierarchy.js').createHierarchy<Node>>} Hierarchy */
/** @typedef {{ cut: Record<string, number>, clearHeights?: number[], note?: string }} PlanSettings  app.json: view.plan; cut: a floor's, over its level */
/** @typedef {{ product: (key: string) => any, materials: () => string[], material: (key: string) => any }} Catalog */

/** the house's point [x, y] on the plan */
const uv = (/** @type {number} */ x, /** @type {number} */ y) => [-y, -x];
/** a box's footprint [x0, x1, y0, y1] on the plan, as a rectangle and a polygon */
const rectOf = (/** @type {number[]} */ b) => /** @type {Rect} */ ([-b[3], -b[2], -b[1], -b[0]]);
const polyOf = (/** @type {Rect} */ q) => [[q[0], q[2]], [q[1], q[2]], [q[1], q[3]], [q[0], q[3]]];
const TOL = 1;   // mm
const overlap = (/** @type {number} */ a1, /** @type {number} */ a2, /** @type {number} */ b1, /** @type {number} */ b2) => Math.min(a2, b2) - Math.max(a1, b1);
const inBox = (/** @type {Rect} */ b, /** @type {number} */ u, /** @type {number} */ v) => u >= b[0] - TOL && u <= b[1] + TOL && v >= b[2] - TOL && v <= b[3] + TOL;
/* the furniture in 2D, seen from above (about 1:50), not cut: a carcass one rectangle with its front; the tops (worktops,
   end panels) one figure, no joints, their openings left; an appliance its body; a sink, a hob, a sanitary fitting the
   outlines of its details; what is built its own outlines; what is over the cut dashed. Left out: the boards, drawers,
   hardware, handles, strips, plinths, backs, legs, holes, the installations, the lights, the tiles */
const NOT_CARCASS = ['handles', 'hardware', 'holes', 'legs'];   // past a carcass's front or under it: not its outline
const APPLIANCES = ['hood', 'oven', 'microwave', 'coffee', 'fridge', 'dishwasher'];
const DETAILED = ['sink', 'hob', 'basin', 'bath', 'wc', 'shower', 'mirror', 'wallCabinet', 'radiator'];
const BUILT = ['casings', 'plasterboard'];
const TOPS = ['worktop', 'endPanels'];

/**
 * The plan of what is shown: the house or a floor (a sheet a floor), a room (cut out of the house).
 * @param {Hierarchy} H @param {{ floor?: string | null, room?: string | null }} view
 * @param {Catalog} catalog @param {PlanSettings} settings
 * @returns {{ svg: string, note: string }}
 */
export function planOf(H, view, catalog, settings) {
  const materials = Object.fromEntries(catalog.materials().map(k => [k, catalog.material(k)]));
  const P = planDrawer(materials), S = P.SIZE, house = /** @type {Node} */ (H.node('house')), zero = H.place(house);
  const FLOORS = /** @type {Node[]} */ ((house.children || []).filter(n => n.type === 'floor')), TOP = FLOORS[FLOORS.length - 1];
  const roof = /** @type {Node} */ (H.node('house/roof')), WIDTH = roof.width, TAN = Math.tan(roof.pitch * Math.PI / 180);
  const room = view.room ? /** @type {Node} */ (H.node(`house/${view.floor}/${view.room}`)) : null, WHOLE = !room;
  const floors = room ? FLOORS.filter(F => F.id === view.floor) : FLOORS.filter(F => !view.floor || F.id === view.floor);
  const level = (/** @type {Node} */ F) => H.place(F)[2], floorTop = (/** @type {Node} */ F) => level(F) + F.size[2];
  const cutOf = (/** @type {Node} */ F) => { const c = settings.cut[F.id]; if (!c) throw new Error(`${F.id}: no view.plan cut`); return c; };
  const floorAt = (/** @type {number} */ h) => (h - zero[2] < house.geometry.split ? FLOORS[0] : TOP);   // the floor a height is on
  const frame = (/** @type {Node} */ n) => ({ at: H.place(n), turn: H.turnOf(n) });
  /** @type {Node[]} */ const ROOMS = [];
  H.walk(n => { if (n.area && H.chain(n).includes(house)) ROOMS.push(n); });
  const inRoom = (/** @type {Node} */ n) => H.chain(n).some(m => ROOMS.includes(m));
  /** a node's rectangles (its axes) in the house's: a room's floor area, a floor's inside @param {Node} r @param {number[][]} [area] @returns {Rect[]} */
  const rectsOf = (r, area = r.area) => area.map((/** @type {number[]} */ q) => { const a = H.toRoot(r, [q[0], q[2], 0]), b = H.toRoot(r, [q[1], q[3], 0]); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; });
  const roomFloor = (/** @type {Node} */ r) => FLOORS.find(F => H.chain(r).includes(F));

  /* the house's solids: each part of the house (not the furniture, not the roof, not an inner door's leaf), in the house */
  /** @typedef {{ S: any, cap?: string, floor: string, layer: string }} Solid */
  /** @type {Solid[]} */ const SOLIDS = [];
  /** @type {Solid[]} */ const STAIR = [];
  /** @type {{ b: number[], label: string, outer?: string }[]} */ const OPENINGS = [];
  /** @type {number[][]} */ const ROOF_WINDOWS = [];
  /** @type {number[][]} */ const VOIDS = [];
  /** @type {Node[]} */ const DOORS = [];
  H.walk(n => {
    if (!H.chain(n).includes(house) || inRoom(n)) return;
    const layer = H.layer(n) || '';
    if (n.label) OPENINGS.push({ b: H.box(n), label: n.label, outer: n.outer });
    if (n.type === 'roofWindow') ROOF_WINDOWS.push(H.box(n));
    if (n.type === 'void') VOIDS.push(...(n.children || []).map(c => H.box(c)));
    if (n.type === 'door' && (n.movers || []).length) DOORS.push(n);
    if (layer === 'roofPlanes' || layer === 'roofWindows') return;
    for (const part of n.parts || []) {
      if (part.mover && n.type === 'door') continue;
      const Sx = solidOf(part, frame(n));
      if (!Sx) continue;
      const c = { S: Sx, cap: part.cap, floor: part.floor ?? H.floor(n) ?? '', layer: part.layer ?? layer };
      SOLIDS.push(c);
      if (c.layer === 'stair') STAIR.push(c);
    }
  });
  const voidsAt = (/** @type {number} */ h) => VOIDS.filter(b => b[4] <= h && b[5] >= h);
  const planRect = (/** @type {any} */ Sx) => { const ys = Sx.poly.map((/** @type {number[]} */ p) => p[0]); return rectOf([Sx.x1, Sx.x2, Math.min(...ys), Math.max(...ys)]); };

  /* where two rooms of a floor meet with no wall between them */
  /** @type {{ floor: Node | undefined, rooms: Node[], line: UV[] }[]} */ const BORDERS = [];
  for (const [i, a] of ROOMS.entries()) for (const b of ROOMS.slice(i + 1)) {
    if (roomFloor(a) !== roomFloor(b)) continue;
    for (const p of rectsOf(a).map(rectOf)) for (const q of rectsOf(b).map(rectOf)) {
      const vs = [Math.max(p[2], q[2]), Math.min(p[3], q[3])], us = [Math.max(p[0], q[0]), Math.min(p[1], q[1])];
      const add = (/** @type {UV[]} */ line) => BORDERS.push({ floor: roomFloor(a), rooms: [a, b], line });
      for (const u of [Math.abs(p[1] - q[0]) < TOL ? p[1] : null, Math.abs(p[0] - q[1]) < TOL ? p[0] : null]) if (u !== null && vs[1] - vs[0] > TOL) add([[u, vs[0]], [u, vs[1]]]);
      for (const v of [Math.abs(p[3] - q[2]) < TOL ? p[3] : null, Math.abs(p[2] - q[3]) < TOL ? p[2] : null]) if (v !== null && us[1] - us[0] > TOL) add([[us[0], v], [us[1], v]]);
    }
  }

  /* the stair: a full line under the cut, dashed over it; from the floor above, all of it shows through the hole */
  /** @param {Node} F @param {number} h @param {Rect[]} holes */
  function planStair(F, h, holes) {
    let s = '';
    for (const c of STAIR) {
      const top = hRange(c.S)[1], q = planRect(c.S);
      const own = top > level(F) && top <= floorTop(F) + TOL, seen = top < h && holes.some(b => inBox(b, (q[0] + q[1]) / 2, (q[2] + q[3]) / 2));
      if (!own && !seen) continue;
      const stroke = top <= h ? `stroke="#5f6a66" stroke-width="${S.line.cut}"` : `stroke="#8a8d88" stroke-width="${S.line.over}" stroke-dasharray="${S.line.dash}"`;
      s += P.rect(q, `fill="none" ${stroke}`);
    }
    return s;
  }
  /* under the roof: the clear heights, the roof windows, the stair hole */
  /** @param {Node} F @param {Rect[]} holes */
  function planUnderRoof(F, holes) {
    const inside = rectsOf(F, F.inside).map(rectOf);
    const v1 = Math.min(...inside.map(q => q[2])), v2 = Math.max(...inside.map(q => q[3])), C = S.clear;
    let s = '';
    for (const ch of settings.clearHeights || []) {
      const d = (level(F) - zero[2] + ch - roof.eave) / TAN;
      for (const y of [d, WIDTH - d]) {
        const left = y < WIDTH / 2, u = -(zero[1] + y);
        s += P.line([u, v1], [u, v2], `stroke="#8a8d88" stroke-dasharray="${S.line.clear}" stroke-width="${S.line.over}"`)
          + P.text([u + (left ? -C.inset : C.inset), v1 + C.down], String(ch), `font-size="${C.font}" fill="#8a8d88" text-anchor="${left ? 'end' : 'start'}"`);
      }
    }
    for (const w of ROOF_WINDOWS) s += P.rect(rectOf(w), `fill="none" stroke="#3a6f8f" stroke-dasharray="${S.line.window}" stroke-width="${S.line.cut}"`);
    for (const q of holes) s += P.rect(q, `fill="none" stroke="#a3a7a2" stroke-dasharray="${S.line.hole}" stroke-width="${S.line.thin}"`);
    return s;
  }
  /* the inner doors: the leaf open and its swing */
  /** @param {Node[]} doors @returns {import('../core/plan.js').Door[]} */
  const doorsOf = doors => doors.flatMap(n => {
    const m = /** @type {import('../types.js').Mover} */ (n.movers?.[0]), f = frame(n), pivot = put(f, m.pivot), a = m.sign * m.travel * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const turn = (/** @type {number[]} */ p) => [pivot[0] + (p[0] - pivot[0]) * c - (p[1] - pivot[1]) * s, pivot[1] + (p[0] - pivot[0]) * s + (p[1] - pivot[1]) * c];
    const leaf = (n.parts || []).filter(p => p.mover === m.id).map(p => solidOf(p, f)).filter(Boolean)
      .map(Sx => { const ys = /** @type {any} */ (Sx).poly.map((/** @type {number[]} */ p) => p[0]); return [/** @type {any} */ (Sx).x1, /** @type {any} */ (Sx).x2, Math.min(...ys), Math.max(...ys)]; })
      .sort((p, q) => (q[1] - q[0]) * (q[3] - q[2]) - (p[1] - p[0]) * (p[3] - p[2]))[0];
    if (!leaf) return [];
    const corners = [[leaf[0], leaf[2]], [leaf[1], leaf[2]], [leaf[1], leaf[3]], [leaf[0], leaf[3]]];
    const free = corners.reduce((best, p) => (Math.hypot(p[0] - pivot[0], p[1] - pivot[1]) > Math.hypot(best[0] - pivot[0], best[1] - pivot[1]) ? p : best));
    return [{ leaf: corners.map(turn).map(p => uv(p[0], p[1])), hinge: uv(pivot[0], pivot[1]), free: uv(free[0], free[1]), open: uv(...(/** @type {[number, number]} */ (turn(free)))), sweep: /** @type {0 | 1} */ (a > 0 ? 1 : 0) }];
  });
  /* the whole house's dimensions on each side: the openings of that side's walls on this floor, then the whole */
  /** @type {Record<string, 'top' | 'bottom' | 'left' | 'right'>} the house's sides on the plan */
  const SIDE = { E: 'top', W: 'bottom', N: 'left', S: 'right' };
  /** @param {Node} F @param {Rect} box */
  function planChains(F, box) {
    return Object.entries(SIDE).map(([side, at]) => {
      const across = at === 'top' || at === 'bottom', ends = across ? [box[0], box[1]] : [box[2], box[3]];
      const openings = OPENINGS.filter(o => o.outer === side && floorAt((o.b[4] + o.b[5]) / 2) === F).flatMap(o => { const q = rectOf(o.b); return across ? [q[0], q[1]] : [q[2], q[3]]; });
      return P.chain(box, at, 0, ends.concat(openings)) + P.chain(box, at, 1, ends);
    }).join('');
  }
  /** the room's box: its floor area and the walls round it, each reaching back by its thickness at most @param {Rect[]} rects @param {Rect[]} walls */
  function partBox(rects, walls) {
    const b = /** @type {Rect} */ ([0, 1, 2, 3].map(k => (k % 2 ? Math.max : Math.min)(...rects.map(q => q[k]))));
    for (const e of walls) for (const r of rects) {
      const t = Math.min(e[1] - e[0], e[3] - e[2]), alongV = overlap(e[2], e[3], r[2], r[3]) > TOL, alongU = overlap(e[0], e[1], r[0], r[1]) > TOL;
      if (alongV && Math.abs(e[0] - r[1]) <= TOL) b[1] = Math.max(b[1], Math.min(e[1], r[1] + t));
      if (alongV && Math.abs(e[1] - r[0]) <= TOL) b[0] = Math.min(b[0], Math.max(e[0], r[0] - t));
      if (alongU && Math.abs(e[2] - r[3]) <= TOL) b[3] = Math.max(b[3], Math.min(e[3], r[3] + t));
      if (alongU && Math.abs(e[3] - r[2]) <= TOL) b[2] = Math.min(b[2], Math.max(e[2], r[2] - t));
    }
    return b;
  }

  const sheets = floors.map(F => {
    const L = level(F), h = L + cutOf(F), rooms = room ? [room] : ROOMS.filter(r => roomFloor(r) === F);
    const holes = voidsAt(L).map(rectOf), floorRects = rooms.flatMap(r => rectsOf(r).map(rectOf));
    /* what the cut meets: the floor's solids (a room: the house's, round it) */
    const met = SOLIDS.filter(c => (room || c.floor === F.floor) && cutBy(c.S, h)).flatMap(c => {
      const y = sectionAt(c.S, h);
      return y ? [{ q: rectOf([c.S.x1, c.S.x2, y[0], y[1]]), cap: c.cap }] : [];
    });
    const box = WHOLE ? rectOf([...hRangeX(H, roof), zero[1], zero[1] + WIDTH]) : partBox(floorRects, met.map(m => m.q));
    const clip = (/** @type {Rect} */ q) => /** @type {Rect} */ ([Math.max(q[0], box[0]), Math.min(q[1], box[1]), Math.max(q[2], box[2]), Math.min(q[3], box[3])]);
    const sections = (WHOLE ? met : met.map(m => ({ q: clip(m.q), cap: m.cap })).filter(m => m.q[1] - m.q[0] > TOL && m.q[3] - m.q[2] > TOL))
      .map(m => ({ poly: polyOf(m.q), material: m.cap || '' }));
    const furniture = rooms.flatMap(r => furnitureOf(H, r, catalog));
    const doors = doorsOf(DOORS.filter(n => { const b = H.box(n); return floorAt((b[4] + b[5]) / 2) === F && (WHOLE || inBox(box, (rectOf(b)[0] + rectOf(b)[1]) / 2, (rectOf(b)[2] + rectOf(b)[3]) / 2)); }));
    const labels = OPENINGS.filter(o => o.b[4] <= h && o.b[5] >= h && floorAt((o.b[4] + o.b[5]) / 2) === F).flatMap(o => {
      const q = rectOf(o.b), at = [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2];
      if (!WHOLE && !inBox(box, at[0], at[1])) return [];
      const side = o.outer ? SIDES[/** @type {'E'} */ (o.outer)] : null;
      return [{ at, text: o.label, ...(side ? { push: side.axis === 0 ? [0, -side.sign] : [-side.sign, 0] } : {}) }];
    });
    const borders = BORDERS.filter(b => b.floor === F && (WHOLE || b.rooms.includes(/** @type {Node} */ (room)))).map(b => b.line);
    const labelled = rooms.map(r => ({ rects: rectsOf(r).map(rectOf), number: r.number, name: r.name || r.id }));
    return { extent: box, title: `${F.name} · cut ${cutOf(F)} mm`,
      draw: () => P.floorArea(floorRects) + (WHOLE ? planStair(F, h, holes) : '') + P.cut(sections) + P.seen(furniture, h)
        + (WHOLE && F === TOP ? planUnderRoof(F, holes) : '') + P.doors(doors) + P.labels(labels)
        + P.borders(borders) + P.rooms(labelled) + (WHOLE ? planChains(F, box) : P.dims(box)) };
  });
  const note = `The cut over the floor: ${FLOORS.map(F => `${(F.name || F.id).toLowerCase()} ${cutOf(F)} mm`).join(', ')}. ${settings.note || ''}`.trim();
  return { svg: sheets.length ? P.sheets(sheets) : '', note };
}

/** a node's x range (the roof's, its overhang with it) @param {Hierarchy} H @param {Node} n */
function hRangeX(H, n) { const b = H.box(n); return [b[0], b[1]]; }

/**
 * The furniture of a room in 2D, seen from above.
 * @param {Hierarchy} H @param {Node} room @param {Catalog} catalog @returns {Seen[]}
 */
function furnitureOf(H, room, catalog) {
  /** @type {Seen[]} */ const out = [], tops = [];
  const frame = (/** @type {Node} */ n) => ({ at: H.place(n), turn: H.turnOf(n) });
  const seenOf = (/** @type {number[]} */ b, glass = false) => ({ poly: polyOf(rectOf(b)), bottom: b[4], top: b[5], glass });
  /** the parts of a node: its own, or its product's shape @param {Node} n @returns {import('../types.js').Part[]} */
  const partsOf = n => n.parts || (n.product && catalog.product(n.product)?.draw ? shapeOf(catalog.product(n.product), n.size.map(Math.abs), n.options).parts : []);
  /** the box round a carcass and its fronts, less what is past them or under them @param {Node} n */
  const carcassBox = n => {
    /** @type {number[][]} */ const boxes = [];
    (function down(/** @type {Node} */ m) {
      if (NOT_CARCASS.includes(H.layer(m) || '')) return;
      if (m.parts?.length) boxes.push(H.box(m));
      (m.children || []).forEach(down);
    })(n);
    return boxes.length ? [0, 1, 2].flatMap(i => [Math.min(...boxes.map(b => b[2 * i])), Math.max(...boxes.map(b => b[2 * i + 1]))]) : null;
  };
  (function walk(/** @type {Node} */ n) {
    const layer = H.layer(n) || '';
    if (n.type === 'carcass') { const b = carcassBox(n); if (b) out.push(seenOf(b)); }
    else if (TOPS.includes(layer)) for (const p of n.parts || []) { const Sx = solidOf(p, frame(n)); if (Sx) tops.push(seenOf(boxOfSolid(Sx))); }
    else if (BUILT.includes(layer)) for (const p of n.parts || []) { const Sx = solidOf(p, frame(n)); if (Sx) out.push(seenOf(boxOfSolid(Sx), p.material === 'glass')); }
    else if (APPLIANCES.includes(layer) && n.product) out.push(seenOf(H.box(n)));
    else if (DETAILED.includes(layer) && (n.product || n.parts)) for (const p of partsOf(n)) { const f = footprint(p, frame(n)); if (f) out.push({ ...f, glass: p.material === 'glass' }); }
    (n.children || []).forEach(walk);   // what stands in it or on it: the carcasses under a worktop or in a casing, an appliance in a carcass
  })(room);
  if (tops.length) out.push({ pieces: tops, poly: tops[0].poly, bottom: Math.min(...tops.map(q => q.bottom)), top: Math.max(...tops.map(q => q.top)) });
  return out;
}
/** a prism's box @param {any} Sx */
function boxOfSolid(Sx) { const ys = Sx.poly.map((/** @type {number[]} */ p) => p[0]), [h0, h1] = hRange(Sx); return [Sx.x1, Sx.x2, Math.min(...ys), Math.max(...ys), h0, h1]; }

/**
 * A detail seen from above: the hull of its points on the plan, its bottom and its top (house mm). Its points: a box's
 * corners, a round form's rims, a tube's line grown by its radius, a mesh's points.
 * @param {import('../types.js').Part} p @param {{ at: number[], turn: number }} f @returns {{ poly: UV[], bottom: number, top: number } | null}
 */
export function footprint(p, f) {
  /** @type {number[][]} */ const pts = [];
  const at = /** @type {number[]} */ (p.at || [0, 0, 0]), axis = norm(/** @type {number[]} */ (p.axis || [0, 0, 1]));
  /** a circle of radius r round c, square to the axis */
  const circle = (/** @type {number[]} */ c, /** @type {number} */ r) => {
    const a = Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], u = norm(cross(axis, a)), v = cross(axis, u);
    for (let k = 0; k < 24; k++) { const t = k * Math.PI / 12; pts.push([0, 1, 2].map(i => c[i] + r * (Math.cos(t) * u[i] + Math.sin(t) * v[i]))); }
  };
  const r = /** @type {number[]} */ (p.radius || [0]);
  switch (p.form) {
    case 'box': { const b = /** @type {number[]} */ (p.box); for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) for (const z of [b[4], b[5]]) pts.push([x, y, z]); break; }
    case 'prism': { for (const x of /** @type {number[]} */ (p.x)) for (const q of /** @type {number[][]} */ (p.poly)) pts.push([x, q[0], q[1]]); break; }
    case 'cylinder': { const l = /** @type {number} */ (p.length) / 2; circle(at.map((v, i) => v - axis[i] * l), r[0]); circle(at.map((v, i) => v + axis[i] * l), r[1] ?? r[0]); break; }
    case 'ring': case 'disc': circle(at, r[r.length - 1]); break;
    case 'sphere': for (const d of [-1, 1]) circle(at.map((v, i) => v + d * axis[i] * r[0]), r[0]); circle(at, r[0]); break;
    case 'torus': circle(at, r[0] + /** @type {number} */ (p.tube)); break;
    case 'plane': case 'text': { const [w, h] = /** @type {number[]} */ (p.size); circle(at, Math.hypot(w, h) / 2); break; }
    case 'tube': for (const q of /** @type {number[][]} */ (p.points)) for (const d of [[r[0], 0, 0], [-r[0], 0, 0], [0, r[0], 0], [0, -r[0], 0], [0, 0, r[0]], [0, 0, -r[0]]]) pts.push(q.map((v, i) => v + d[i])); break;
    case 'mesh': {
      const P = /** @type {number[]} */ (p.positions), M = p.matrix;
      for (let i = 0; i < P.length; i += 3) { const q = [P[i], P[i + 1], P[i + 2]]; pts.push(M ? [0, 1, 2].map(k => M[4 * k] * q[0] + M[4 * k + 1] * q[1] + M[4 * k + 2] * q[2] + M[4 * k + 3]) : q); }
      break;
    }
    default: return null;
  }
  if (!pts.length) return null;
  const root = pts.map(q => put(f, q)), plan = root.map(q => uv(q[0], q[1]));
  return { poly: hull(plan), bottom: Math.min(...root.map(q => q[2])), top: Math.max(...root.map(q => q[2])) };
}
const norm = (/** @type {number[]} */ a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const cross = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** the convex hull of points @param {UV[]} list @returns {UV[]} */
function hull(list) {
  const pts = list.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (/** @type {UV} */ o, /** @type {UV} */ a, /** @type {UV} */ b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (/** @type {UV[]} */ ps) => { /** @type {UV[]} */ const h = []; for (const p of ps) { while (h.length >= 2 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return half(pts).concat(half(pts.slice().reverse()));
}

/* the screen: the plan's note over the sheet; the wheel zooms about the cursor (the point under it stays), a drag moves the sheet.
   The page gives plan: { svg, note } or null. */
part('plan', `<div id="plan2d" aria-label="2D plan" x-show="mode === '2d'" x-cloak x-data="planView"><p class="sheetnote" x-text="plan?.note || ''"></p>`
  + `<div id="sheet" x-html="plan?.svg || ''" :style="'--zoom: ' + zoom" @wheel.prevent="wheel($event)" @pointerdown="down($event)" @pointermove="move($event)" @pointerup="up()" @pointercancel="up()"></div></div>`);
component('planView', () => {
  /** @type {{ x: number, y: number, l: number, t: number } | null} */
  let drag = null;
  return {
    zoom: 1,
    /** @this {{ zoom: number }} @param {WheelEvent} e */
    wheel(e) {
      const sheet = /** @type {HTMLElement} */ (e.currentTarget), was = this.zoom, now = Math.min(8, Math.max(1, was * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      if (now === was) return;
      const r = sheet.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top;
      const px = (sheet.scrollLeft + cx) / sheet.scrollWidth, py = (sheet.scrollTop + cy) / sheet.scrollHeight;
      this.zoom = now; sheet.style.setProperty('--zoom', String(now));   // now, so the scroll below is right
      sheet.scrollLeft = px * sheet.scrollWidth - cx; sheet.scrollTop = py * sheet.scrollHeight - cy;
    },
    /** @param {PointerEvent} e */
    down(e) { if (e.button === 0) { const s = /** @type {HTMLElement} */ (e.currentTarget); drag = { x: e.clientX, y: e.clientY, l: s.scrollLeft, t: s.scrollTop }; s.setPointerCapture(e.pointerId); } },
    /** @param {PointerEvent} e */
    move(e) { if (drag) { const s = /** @type {HTMLElement} */ (e.currentTarget); s.scrollLeft = drag.l - (e.clientX - drag.x); s.scrollTop = drag.t - (e.clientY - drag.y); } },
    up() { drag = null; }
  };
});
