// @ts-check
// room/tiles.js: a room's tiles (the floor's, the walls'), laid as the room's scene says: the tiles' grid from its point (offset) in every
// direction, along x or y, its rows shifted by the pattern; cut by the floor: the room's rectangles and its doorways (the
// house's: to the door's line, where its leaf stands; an expansion joint there). What it gives: the
// pieces (whole or cut) and the count (m², tiles, whole, cut); a room's surfaces to tile (its floor, its walls, the faces of what is built before the tiles), each the plane of the tiles' face.
// Rectangles [x0, x1, y0, y1] in mm, in the room's axes. Knows no house, draws nothing.

import { MM, area2, heightAt, lineUnder, rectsMinus, under } from '../core/geometry.js';

/** a polygon's area @param {number[][]} P */
const areaOf = P => Math.abs(area2(/** @type {any} */ (P)));
/** @typedef {import('../types.js').Rect} Rect */
/** @typedef {import('../types.js').TileSize} TileSize */
/** @typedef {import('../types.js').Line} Line */
/** @typedef {import('../core/geometry.js').Slope} Slope */
/** @typedef {import('../types.js').RoomWall} RoomWall */
/** @typedef {{ dir: 'x' | 'y', pattern: string, offset: number[], under?: Line[] }} Laying  under: the lines the tiles stay under */
/** @typedef {{ rect: Rect, tile: string, at: number[], whole: boolean, poly?: number[][] }} TilePiece  tile: the tile it is cut from (its row and column); at: that tile's corner [u, v] (its photo from there); poly: its outline [u, v], counter-clockwise, where a line cuts it (rect: its box) */
/** @typedef {{ area: number, tiles: number, whole: number, cut: number }} TileCount  area in m² */

/** @type {Record<string, number>} a row's shift along the length, as a part of the tile */
export const SHIFT = { grid: 0, half: 1 / 2, third: 1 / 3, quarter: 1 / 4 };
/** the tiles' patterns: a row's shift along the length, none, a half, a third, a quarter of a tile */
export const PATTERNS = Object.keys(SHIFT);



/**
 * The tiles over a surface (its rectangles, not overlapping: a floor in x, y; a wall in u along it, h), laid from the offset
 * in every direction; dir: the tiles' length along the first axis (x; on a wall, along it) or the second (y; upright).
 * @param {Rect[]} rects @param {TileSize} tile @param {Laying} lay @returns {{ pieces: TilePiece[], count: TileCount }}
 */
export function layTiles(rects, tile, lay) {
  const A = lay.dir === 'x' ? 0 : 1, B = 1 - A, pitchA = tile.len + tile.joint, pitchB = tile.wid + tile.joint, shift = SHIFT[lay.pattern];
  /** a rectangle in the tiles' axes [a0, a1, b0, b1] @param {number[]} r */
  const ab = r => A === 0 ? [r[0], r[1], r[2], r[3]] : [r[2], r[3], r[0], r[1]];
  const R = rects.map(ab), oa = lay.offset[A], ob = lay.offset[B];
  const a0 = Math.min(...R.map(r => r[0])), a1 = Math.max(...R.map(r => r[1])), b0 = Math.min(...R.map(r => r[2])), b1 = Math.max(...R.map(r => r[3]));
  /** @type {TilePiece[]} */
  const pieces = [];
  /** @type {Map<string, number>} a tile's area laid */
  const laid = new Map();
  for (let k = Math.floor((b0 - ob) / pitchB) - 1; k <= Math.ceil((b1 - ob) / pitchB); k++) {
    const tb0 = ob + k * pitchB, tb1 = tb0 + tile.wid, s = (((shift * k) % 1) + 1) % 1 * pitchA;
    for (let i = Math.floor((a0 - oa - s) / pitchA) - 1; i <= Math.ceil((a1 - oa - s) / pitchA); i++) {
      const ta0 = oa + s + i * pitchA, ta1 = ta0 + tile.len, id = `${k}:${i}`;
      for (const r of R) {
        const p = [Math.max(ta0, r[0]), Math.min(ta1, r[1]), Math.max(tb0, r[2]), Math.min(tb1, r[3])];
        if (p[1] - p[0] < MM || p[3] - p[2] < MM) continue;
        const rect = /** @type {Rect} */ (A === 0 ? p : [p[2], p[3], p[0], p[1]]), poly = lay.under?.length ? under(rect, lay.under) : null;
        if (lay.under?.length && !poly) continue;
        const cut = poly && areaOf(poly) < (rect[1] - rect[0]) * (rect[3] - rect[2]) - MM;
        const along = p[1] - p[0], across = p[3] - p[2], area = cut ? areaOf(/** @type {number[][]} */ (poly)) : along * across;
        laid.set(id, (laid.get(id) || 0) + area);
        pieces.push({ rect, tile: id, at: A === 0 ? [ta0, tb0] : [tb0, ta0], whole: false, ...(cut ? { poly: /** @type {number[][]} */ (poly) } : {}) });
      }
    }
  }
  const full = tile.len * tile.wid - MM * (tile.len + tile.wid);
  for (const p of pieces) p.whole = (laid.get(p.tile) || 0) >= full;
  const whole = [...laid.values()].filter(v => v >= full).length;
  const area = rects.reduce((s, r) => s + (lay.under?.length ? areaOf(under(r, lay.under) || [[0, 0]]) : (r[1] - r[0]) * (r[3] - r[2])), 0) / 1e6;
  return { pieces, count: { area: Math.round(area * 100) / 100, tiles: laid.size, whole, cut: laid.size - whole } };
}

/**
 * The smallest piece at each edge of what is tiled (the pieces' box: x0 its start along x, x1 its end, y0 its bottom, y1 its
 * top; under a slope, where the pieces end), its size across that edge; a whole tile there: its own size. For a person to judge
 * the cuts by.
 * @param {TilePiece[]} pieces @returns {{ x0: number, x1: number, y0: number, y1: number }}
 */
export function edgeCuts(pieces) {
  const box = (/** @type {TilePiece} */ p) => p.poly ? [Math.min(...p.poly.map(q => q[0])), Math.max(...p.poly.map(q => q[0])), Math.min(...p.poly.map(q => q[1])), Math.max(...p.poly.map(q => q[1]))] : p.rect;
  const P = pieces.map(box), B = [0, 1, 2, 3].map(k => (k % 2 ? Math.max : Math.min)(...P.map(b => b[k])));
  const at = (/** @type {number} */ k) => P.filter(b => Math.abs(b[k] - B[k]) < MM).map(b => (k < 2 ? b[1] - b[0] : b[3] - b[2]));
  const least = (/** @type {number[]} */ v) => Math.round(Math.min(...v));
  return { x0: least(at(0)), x1: least(at(1)), y0: least(at(2)), y1: least(at(3)) };
}

/**
 * A surface to tile: its layout (floor: the floor's tiles; walls: the walls'), its plane (along x (axis 0, at y), along y
 * (1, at x), level (2, at h); n its side: the way it looks) and on it, in its own coordinates (a wall: u along it, v = h; level:
 * u = x, v = y), what is tiled (rectangles, holes taken out) and the lines it stays on the side of (a roof's slopes, its ceiling).
 * The tiles have no thickness: a surface on the face it covers, as a facade on its EPS.
 * Its id names it in the scene (its point: tiles.<layout>.offset[id]): f the floor; w1 … the walls, in the room's order; b1s1 … a
 * casing's faces, b1t its top, b1c1s1 … a cut's sides, b1c1f its floor, b1c1t its top. Its name: for a person.
 * @typedef {{ id: string, name: string, layout: 'floor' | 'walls', axis: 0 | 1 | 2, at: number, n: number[], rects: Rect[], lines: Line[] }} Surface
 */
/**
 * A built-in, before the tiles: its box [x0, x1, y0, y1, h0, h1] in the room's axes, its cuts (a niche: a box in it).
 * @typedef {{ box: number[], cuts?: number[][] }} BuiltIn
 */
/**
 * A room's surfaces to tile, each a face of what it covers. A wall's from the floor up to the ceiling or the roof, less its
 * openings and what is built against it. What is built before the tiles (a casing) stands on the floor, against the walls:
 * its faces toward the room, its top (under the ceiling, nothing built on it), a cut's sides, floor and top. The floor: its
 * rectangles and its doorways, less what is built on it and what is set into it.
 * @param {{ rects: Rect[], height: number, slopes: Slope[], walls: RoomWall[], doorways: Rect[], built: BuiltIn[], inFloor?: number[][] }} room  inFloor: boxes set into the floor (its tiles end round them)
 *   rects: its floor; slopes: the roof's underside; walls: the sides of its floor, the openings through them; doorways: its part
 *   of each door, to the door's line (the house's)
 * @param {boolean} floor  the floor tiled @param {boolean} walls  the walls tiled
 * @returns {Surface[]}
 */
export function tiledSurfaces(room, floor, walls) {
  const { rects, height: C, built } = room, out = /** @type {Surface[]} */ ([]), near = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(a - b) < MM;
  const W = room.walls;
  /* the lines a face stays under: the ceiling, the roof's slopes over y (a wall along y: slanted; along x: level, at the wall's
     own face, in whole mm: a part of a mm would be welded away unevenly and leave lines) */
  const roof = (/** @type {0 | 1} */ axis, /** @type {number} */ at) => [{ p: 0, q: 1, c: C }, ...room.slopes.map(l => axis === 1 ? lineUnder(l) : { p: 0, q: 1, c: Math.floor(heightAt(l, at) / MM) * MM })];   // a level: whole mm, down (never over the wall)
  /** a vertical face: its line (axis, at), the way it looks, from … to along it, h0 … h1, less holes */
  const face = (/** @type {0 | 1} */ axis, /** @type {number} */ at, /** @type {number} */ n, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ h0, /** @type {number} */ h1, /** @type {Rect[]} */ holes, /** @type {string} */ id, /** @type {string} */ name) => {
    if (to - from < MM || h1 - h0 < MM) return;
    const rs = rectsMinus([[from, to, h0, h1]], holes);
    if (rs.length) out.push({ id, name, layout: 'walls', axis, at, n: axis === 0 ? [0, n, 0] : [n, 0, 0], rects: rs, lines: roof(axis, at) });
  };
  /** a level face: on h, looking up (1) or down (-1), its rectangles in x, y */
  const level = (/** @type {number} */ h, /** @type {number} */ n, /** @type {Rect[]} */ rs, /** @type {string} */ id, /** @type {string} */ name, /** @type {'floor' | 'walls'} */ layout) => {
    const lines = n > 0 ? [{ p: 0, q: 0, c: C - h }, ...room.slopes.map(l => ({ p: 0, q: -l.s, c: l.a - h }))] : [];   // what it lies on under the roof: h ≤ a + s · y
    if (rs.length) out.push({ id, name, layout, axis: 2, at: h, n: [0, 0, n], rects: rs, lines });
  };
  const FACING = ['y−', 'y+', 'x−', 'x+'];   // a box's sides, as side() lists them: the way each looks
  const side = (/** @type {number[]} */ q) => /** @type {[0 | 1, number, number, number, number][]} */ ([[0, q[2], -1, q[0], q[1]], [0, q[3], 1, q[0], q[1]], [1, q[0], -1, q[2], q[3]], [1, q[1], 1, q[2], q[3]]]);   // a box's sides: line, at, the way out, along
  const across = (/** @type {0 | 1} */ axis, /** @type {number[]} */ q) => /** @type {Rect} */ (axis === 0 ? [q[0], q[1], q[4], q[5]] : [q[2], q[3], q[4], q[5]]);
  if (walls) {
    /* the walls: less the openings through them and what is built against them */
    W.forEach((w, i) => {
      const against = built.map(b => b.box).filter(q => w.axis === 0 ? near(w.inward > 0 ? q[2] : q[3], w.at) : near(w.inward > 0 ? q[0] : q[1], w.at)).map(q => across(w.axis, q));
      face(w.axis, w.at, w.inward, w.from, w.to, 0, C, [...against, ...w.openings.map(o => across(w.axis, o.box))], 'w' + (i + 1), `Wall ${i + 1} · along ${w.axis === 0 ? 'x' : 'y'} at ${w.axis === 0 ? 'y' : 'x'} ${w.at}`);
    });
    built.forEach((b, i) => {
      const q = b.box, cuts = b.cuts || [];
      /* its sides toward the room (none against a wall), less what touches them and the mouths of its cuts */
      side(q).forEach(([axis, at, n, from, to], s) => {
        if (W.some(w => w.axis === axis && near(w.at, at) && w.inward === -n)) return;
        const touches = (/** @type {number[]} */ o) => axis === 0 ? near(n > 0 ? o[2] : o[3], at) : near(n > 0 ? o[0] : o[1], at);
        const opens = (/** @type {number[]} */ c) => axis === 0 ? near(n > 0 ? c[3] : c[2], at) : near(n > 0 ? c[1] : c[0], at);
        const holes = [...built.filter(o => o !== b).map(o => o.box).filter(touches), ...cuts.filter(opens)].map(o => across(axis, o));
        face(axis, at, n, from, to, q[4], Math.min(q[5], C), holes, `b${i + 1}s${s}`, `Casing ${i + 1} · face ${FACING[s]}`);
      });
      /* a cut's sides inside it, facing in; its floor and top */
      cuts.forEach((c, k) => side(c).forEach(([axis, at, n, from, to], s) => {
        const inside = axis === 0 ? at > q[2] + MM && at < q[3] - MM : at > q[0] + MM && at < q[1] - MM;
        if (inside) face(axis, at, -n, from, to, c[4], c[5], [], `b${i + 1}c${k + 1}s${s}`, `Casing ${i + 1} · niche ${k + 1} · side ${FACING[s]}`);
      }));
      if (q[5] < C - MM) level(q[5], 1, rectsMinus([/** @type {Rect} */ (q.slice(0, 4))], built.filter(o => o !== b && near(o.box[4], q[5])).map(o => /** @type {Rect} */ (o.box.slice(0, 4)))), `b${i + 1}t`, `Casing ${i + 1} · top`, 'walls');
      cuts.forEach((c, k) => {
        if (c[4] > q[4] + MM) level(c[4], 1, [/** @type {Rect} */ (c.slice(0, 4))], `b${i + 1}c${k + 1}f`, `Casing ${i + 1} · niche ${k + 1} · floor`, 'walls');
        if (c[5] < q[5] - MM) level(c[5], -1, [/** @type {Rect} */ (c.slice(0, 4))], `b${i + 1}c${k + 1}t`, `Casing ${i + 1} · niche ${k + 1} · top`, 'walls');
      });
    });
  }
  /* the floor: its rectangles and its doorways, less what is built on it and what is set into it (a linear drain) */
  const onFloor = [...built.map(b => b.box).filter(q => q[4] < MM), ...(room.inFloor || [])].map(q => /** @type {Rect} */ (q.slice(0, 4)));
  if (floor) level(0, 1, rectsMinus([...rects, ...room.doorways], onFloor), 'f', 'Floor', 'floor');
  return out;
}

/** a point of a surface's plane (u, v), off it by o along its way, in the room's axes @param {Surface} s @param {number[]} q @param {number} [o] @returns {number[]} */
export function pointOf(s, q, o = 0) {
  const p = s.axis === 0 ? [q[0], s.at, q[1]] : s.axis === 1 ? [s.at, q[0], q[1]] : [q[0], q[1], s.at];
  return p.map((v, i) => v + o * s.n[i]);
}
