// @ts-check
// view2d.js: the 2D view (the menu's 2D): the plan of the house, a floor or a room, drawn by core/plan.js from the hierarchy
// the 3D view draws. A floor cut at its height (index.json: view.plan): what the cut meets of the house filled in its
// material's plan colour (a part's cap, else its material); what stands in the rooms seen from above (a carcass one
// rectangle, the tops one figure, an appliance, a sanitary fitting, a casing its outline; what is over the cut dashed); the
// stair seen; the inner doors open with their swing (their leaf's mover); the openings' labels; under the roof its clear
// heights and its windows; the rooms' numbers, names and areas, where two meet with no wall; the dimensions. The garden at
// the top: the plan's u is the house's −y, its v the house's −x (a turn, not a mirror). Knows no house's file and no room's:
// what the nodes say. A layer off in the panel is not drawn.

import { planDrawer } from './core/plan.js';
import { component, part } from './core/ui.js';
import { cutBy, hRange, put, sectionAt, solidOf, SIDES } from './core/geometry.js';

/** @typedef {import('./core/plan.js').UV} UV */
/** @typedef {import('./core/plan.js').Rect} Rect */
/** @typedef {import('./core/plan.js').Seen} Seen */
/** @typedef {import('./core/hierarchy.js').HierarchyNode & { parts?: import('./types.js').Part[], children?: Node[], [field: string]: any }} Node */
/** @typedef {ReturnType<typeof import('./core/hierarchy.js').createHierarchy<Node>>} Hierarchy */
/** @typedef {{ cut: Record<string, number>, clearHeights?: number[], note?: string }} PlanSettings  index.json: view.plan; cut: a floor's, over its level */

/** the house's point [x, y] on the plan */
const uv = (/** @type {number} */ x, /** @type {number} */ y) => [-y, -x];
/** a box's footprint [x0, x1, y0, y1] on the plan, as a rectangle and a polygon */
const rectOf = (/** @type {number[]} */ b) => /** @type {Rect} */ ([-b[3], -b[2], -b[1], -b[0]]);
const polyOf = (/** @type {Rect} */ q) => [[q[0], q[2]], [q[1], q[2]], [q[1], q[3]], [q[0], q[3]]];
/* what stands in a room, seen: an appliance, a fitting, a casing by its layer; left out: the boards, fronts, drawers, hardware, handles, holes, legs,
   strips, plinths, the installations, the lights, the tiles */
const APPLIANCES = ['sink', 'hob', 'hood', 'oven', 'microwave', 'coffee', 'fridge', 'dishwasher'];
const FITTINGS = ['basin', 'bath', 'wc', 'shower', 'mirror', 'wallCabinet', 'radiator', 'casings', 'plasterboard'];
const NOT_CARCASS = ['handles', 'hardware', 'holes', 'legs'];   // past a carcass's front or under it: not its outline
const TOPS = ['worktop', 'endPanels'];

/**
 * The plan of what is shown: the house (a sheet a floor, side by side), a floor, a room.
 * @param {Hierarchy} H @param {{ floor?: string | null, room?: string | null, on?: (layer: string | undefined) => boolean }} view
 * @param {Record<string, any>} materials  the catalog's, by key @param {PlanSettings} settings
 * @returns {{ svg: string, note: string }}
 */
export function planOf(H, view, materials, settings) {
  const P = planDrawer(materials), S = P.SIZE, on = view.on || (() => true), shown = (/** @type {Node} */ n) => on(H.layer(n)) && on(H.floor(n)), house = /** @type {Node} */ (H.node('house'));
  const floors = /** @type {Node[]} */ ((house.children || []).filter(n => n.type === 'floor' && (!view.floor || n.id === view.floor) && on(n.id)));
  const room = view.room ? /** @type {Node} */ (H.node(`house/${view.floor}/${view.room}`)) : null;
  /** @type {Node[]} */ const rooms = [];
  H.walk(n => { if (n.area && H.chain(n).includes(house)) rooms.push(n); });
  const inRoom = (/** @type {Node} */ n) => H.chain(n).some(m => rooms.includes(m));
  const frame = (/** @type {Node} */ n) => ({ at: H.place(n), turn: H.turnOf(n) });
  /** a room's floor: its rectangles in the house's axes @param {Node} r */
  const rectsOf = r => r.area.map((/** @type {number[]} */ q) => { const a = H.toRoot(r, [q[0], q[2], 0]), b = H.toRoot(r, [q[1], q[3], 0]); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; });

  const sheets = floors.map(F => {
    const level = H.place(F)[2], h = level + (settings.cut[F.id] ?? 1500), floorOf = (/** @type {Node} */ n) => H.floor(n) === F.id;
    const own = room ? [room] : rooms.filter(r => floorOf(r));
    /* what the cut meets: every part of the house (not what stands in its rooms, not the stair, the roof's windows, a door's
       leaf), its section a rectangle of its prism */
    /** @type {{ q: Rect, material: string }[]} */ const met = [];
    /** @type {Seen[]} */ const seen = [];
    H.walk(n => {
      if (!H.chain(n).includes(house) || inRoom(n) || !shown(n)) return;
      const layer = H.layer(n), glass = layer === 'roofWindows';
      for (const part of n.parts || []) {
        if (part.mover || !on(part.layer ?? layer)) continue;
        const Sx = solidOf(part, frame(n));
        if (!Sx) continue;
        const [lo, hi] = hRange(Sx);
        if (layer === 'stair' || glass) {   // seen from above, a full line under the cut, dashed over it
          if (floorOf(n) || (lo < level + (F.size?.[2] ?? Infinity) && hi > level)) seen.push({ poly: polyOf(rectOf([Sx.x1, Sx.x2, ...yRange(Sx.poly)])), bottom: lo, top: hi, glass });
          continue;
        }
        if (!cutBy(Sx, h)) continue;
        const y = sectionAt(Sx, h);
        if (y) met.push({ q: rectOf([Sx.x1, Sx.x2, y[0], y[1]]), material: part.cap || part.material });
      }
    });
    /* the extent: the cut's (a floor), or the room's grown by a wall */
    const all = met.map(m => m.q), bound = (/** @type {Rect[]} */ qs) => /** @type {Rect} */ ([Math.min(...qs.map(q => q[0])), Math.max(...qs.map(q => q[1])), Math.min(...qs.map(q => q[2])), Math.max(...qs.map(q => q[3]))]);
    const roomBox = room ? bound(rectsOf(room).map(rectOf)) : null, grow = 600;
    const extent = roomBox ? /** @type {Rect} */ ([roomBox[0] - grow, roomBox[1] + grow, roomBox[2] - grow, roomBox[3] + grow]) : bound(all);
    const clip = (/** @type {Rect} */ q) => /** @type {Rect} */ ([Math.max(q[0], extent[0]), Math.min(q[1], extent[1]), Math.max(q[2], extent[2]), Math.min(q[3], extent[3])]);
    const keep = (/** @type {Rect} */ q) => q[0] < q[1] && q[2] < q[3];
    const sections = met.map(m => ({ q: clip(m.q), material: m.material })).filter(m => keep(m.q)).map(m => ({ poly: polyOf(m.q), material: m.material }));
    const visibleSeen = seen.filter(s => keep(clip(bound([[s.poly[0][0], s.poly[1][0], s.poly[0][1], s.poly[2][1]]]))));

    /* what stands in the rooms shown, seen from above */
    for (const r of own) visibleSeen.push(...furnitureOf(H, r, on));
    /* the inner doors open */
    /** @type {import('./core/plan.js').Door[]} */ const doors = [];
    H.walk(n => {
      if (n.type !== 'door' || !floorOf(n) || !shown(n) || !(n.movers || []).length) return;
      const m = /** @type {import('./types.js').Mover} */ (n.movers?.[0]), f = frame(n), pivot = put(f, m.pivot), a = m.sign * m.travel * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const turn = (/** @type {number[]} */ p) => [pivot[0] + (p[0] - pivot[0]) * c - (p[1] - pivot[1]) * s, pivot[1] + (p[0] - pivot[0]) * s + (p[1] - pivot[1]) * c];
      const leaf = (n.parts || []).filter(p => p.mover === m.id).map(p => solidOf(p, f)).filter(Boolean).map(Sx => [/** @type {any} */ (Sx).x1, /** @type {any} */ (Sx).x2, ...yRange(/** @type {any} */ (Sx).poly)])
        .sort((p, q) => (q[1] - q[0]) * (q[3] - q[2]) - (p[1] - p[0]) * (p[3] - p[2]))[0];
      if (!leaf) return;
      const corners = [[leaf[0], leaf[2]], [leaf[1], leaf[2]], [leaf[1], leaf[3]], [leaf[0], leaf[3]]], free = corners.reduce((best, p) => (Math.hypot(p[0] - pivot[0], p[1] - pivot[1]) > Math.hypot(best[0] - pivot[0], best[1] - pivot[1]) ? p : best));
      const inside = (/** @type {number[]} */ p) => !roomBox || (p[0] >= extent[0] && p[0] <= extent[1] && p[1] >= extent[2] && p[1] <= extent[3]);
      const at = uv(pivot[0], pivot[1]);
      if (!inside(at)) return;
      doors.push({ leaf: corners.map(turn).map(p => uv(p[0], p[1])), hinge: at, free: uv(free[0], free[1]), open: uv(...(/** @type {[number, number]} */ (turn(free)))), sweep: a > 0 ? 1 : 0 });
    });
    /* the openings' labels, pushed out of an outer wall */
    /** @type {import('./core/plan.js').Label[]} */ const labels = [];
    /** @type {Record<string, number[]>} the openings' ends along each outer side */
    const along = { top: [], bottom: [], left: [], right: [] };
    /** @type {Record<string, 'top' | 'bottom' | 'left' | 'right'>} the house's sides on the plan */
    const SIDE = { E: 'top', W: 'bottom', N: 'left', S: 'right' };
    H.walk(n => {
      if (!n.label || !floorOf(n) || !shown(n)) return;
      const b = H.box(n);
      if (b[4] > h || b[5] < h) return;
      const q = rectOf(b), at = [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2];
      if (roomBox && !(at[0] >= extent[0] && at[0] <= extent[1] && at[1] >= extent[2] && at[1] <= extent[3])) return;
      const side = n.outer ? SIDES[/** @type {'E'} */ (n.outer)] : null;
      labels.push({ at, text: n.label, ...(side ? { push: side.axis === 0 ? [0, -side.sign] : [-side.sign, 0] } : {}) });
      if (n.outer) { const s = SIDE[n.outer], vert = s === 'top' || s === 'bottom'; along[s].push(...(vert ? [q[0], q[1]] : [q[2], q[3]])); }
    });
    /* under the roof: where its underside is at each clear height over the floor, dashed, the height at it */
    let underRoof = '';
    const roof = /** @type {Node | null} */ (H.node('house/roof'));
    if (!room && roof?.pitch && floors.length && F === (house.children || []).filter(n => n.type === 'floor').at(-1)) {
      const tan = Math.tan(roof.pitch * Math.PI / 180), y0 = H.place(house)[1], lift = level - H.place(house)[2], C = S.clear;
      for (const ch of settings.clearHeights || []) {
        const d = (lift + ch - roof.eave) / tan;
        for (const y of [y0 + d, y0 + roof.width - d]) {
          const u = -y, left = y < y0 + roof.width / 2;
          underRoof += P.line([u, extent[2]], [u, extent[3]], `stroke="#8a8d88" stroke-dasharray="${S.line.clear}" stroke-width="${S.line.over}"`)
            + P.text([u + (left ? -C.inset : C.inset), extent[2] + C.down], String(ch), `font-size="${C.font}" fill="#8a8d88" text-anchor="${left ? 'end' : 'start'}"`);
        }
      }
    }
    /* the rooms: their floor, labels, where two meet with no wall */
    const plans = own.map(r => ({ r, rects: rectsOf(r).map(rectOf) }));
    const labelled = plans.map(({ r, rects }) => ({ rects, number: r.number, name: r.name || r.id }));
    const borders = room ? [] : bordersOf(plans.map(p => p.rects));
    /* the dimensions: a floor's each side its openings' ends, then the whole; a room its overall sizes */
    const dims = room ? P.dims(/** @type {Rect} */ (roomBox)) : /** @type {('top' | 'bottom' | 'left' | 'right')[]} */ (['top', 'bottom', 'left', 'right']).map(side => {
      const ends = side === 'top' || side === 'bottom' ? [extent[0], extent[1]] : [extent[2], extent[3]];
      return P.chain(extent, side, 0, ends.concat(along[side])) + P.chain(extent, side, 1, ends);
    }).join('');
    return { extent, title: `${F.name || F.id}${room ? ` · ${room.number ?? ''} ${room.name || room.id}` : ''} · cut ${h - level} mm`, draw: () => P.floorArea(plans.flatMap(p => p.rects)) + P.cut(sections) + P.seen(visibleSeen, h)
      + underRoof + P.doors(doors) + P.labels(labels) + P.borders(borders) + P.rooms(labelled) + dims };
  });
  const cuts = floors.map(F => `${(F.name || F.id).toLowerCase()} ${settings.cut[F.id] ?? 1500} mm`).join(', ');
  return { svg: sheets.length ? P.sheets(sheets) : '', note: `The cut over the floor: ${cuts}. ${settings.note || ''}`.trim() };
}

/** a prism's polygon's range in y @param {number[][]} poly */
function yRange(poly) { const ys = poly.map(p => p[0]); return [Math.min(...ys), Math.max(...ys)]; }

/**
 * What stands in a room, seen from above: a carcass one rectangle (with its fronts), the tops one figure, an appliance,
 * a sanitary fitting, a casing its outline; each over what it stands on or in.
 * @param {Hierarchy} H @param {Node} room @param {(layer: string | undefined) => boolean} on @returns {Seen[]}
 */
function furnitureOf(H, room, on) {
  /** @type {Seen[]} */ const out = [];
  /** @type {Rect[]} */ const tops = [];
  let topLo = Infinity, topHi = -Infinity;
  const seenOf = (/** @type {number[]} */ b) => ({ poly: polyOf(rectOf(b)), bottom: b[4], top: b[5] });
  /** the box round a node and what is under it, less some layers @param {Node} n */
  const boxOf = n => {
    /** @type {number[][]} */ const boxes = [];
    (function down(/** @type {Node} */ m) {
      if (NOT_CARCASS.includes(H.layer(m) || '')) return;
      if (m.parts?.length || m.product) boxes.push(H.box(m));
      (m.children || []).forEach(down);
    })(n);
    return boxes.length ? [0, 1, 2].flatMap(i => [Math.min(...boxes.map(b => b[2 * i])), Math.max(...boxes.map(b => b[2 * i + 1]))]) : null;
  };
  (function walk(/** @type {Node} */ n) {
    const layer = H.layer(n) || '';
    if (n !== room && (n.parts?.length || n.product || n.type === 'carcass') && !on(layer)) return;   // a node that only holds others (a group) has its parent's layer: not its own
    if (n.type === 'carcass') { const b = boxOf(n); if (b) out.push(seenOf(b)); }
    else if (TOPS.includes(layer) && n.parts?.length) {
      const b = H.box(n);
      tops.push(rectOf(b)); topLo = Math.min(topLo, b[4]); topHi = Math.max(topHi, b[5]);
    }
    else if (n !== room && (APPLIANCES.includes(layer) || FITTINGS.includes(layer)) && (n.product || n.parts?.length || n.type === 'builtIn')) out.push(seenOf(H.box(n)));
    (n.children || []).forEach(walk);   // what stands in it or on it: the carcasses under a worktop or in a casing, an appliance in a carcass
  })(room);
  if (tops.length) out.push({ poly: polyOf(tops[0]), bottom: topLo, top: topHi, pieces: tops.map(q => ({ poly: polyOf(q) })) });
  return out;
}

/**
 * Where two rooms meet with no wall between them: the stretches of their rectangles' sides that touch.
 * @param {Rect[][]} rooms @returns {UV[][]}
 */
function bordersOf(rooms) {
  /** @type {UV[][]} */ const out = [];
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) for (const a of rooms[i]) for (const b of rooms[j]) {
    for (const [ea, eb] of [[a[1], b[0]], [a[0], b[1]]]) if (Math.abs(ea - eb) < 1) { const lo = Math.max(a[2], b[2]), hi = Math.min(a[3], b[3]); if (hi - lo > 1) out.push([[ea, lo], [ea, hi]]); }
    for (const [ea, eb] of [[a[3], b[2]], [a[2], b[3]]]) if (Math.abs(ea - eb) < 1) { const lo = Math.max(a[0], b[0]), hi = Math.min(a[1], b[1]); if (hi - lo > 1) out.push([[lo, ea], [hi, ea]]); }
  }
  return out;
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
