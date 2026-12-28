// @ts-check
// test/room/tiles.js: room/tiles.js by use cases, as a room asks for it: a floor of whole tiles; a floor laid from a point
// inside it; rows shifted; along y; an L-shaped floor; a bathroom's walls round an L, its floor into its doorways, a wall's
// face less its door; a knee wall under the roof. Every exported function in one.

import * as API from '../../room/tiles.js';
import { edgeCuts, layTiles, pointOf, tiledSurfaces } from '../../room/tiles.js';
import { outlineOf, under } from '../../core/geometry.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  /** @type {Set<string>} the API's functions a use case calls */
  const used = new Set();
  /** @template {(...a: any[]) => any} F @param {string} name @param {F} f @returns {F} */
  const api = (name, f) => /** @type {F} */ ((...a) => { used.add(name); return f(...a); });
  const $ = { layTiles: api('layTiles', layTiles), tiledSurfaces: api('tiledSurfaces', tiledSurfaces), pointOf: api('pointOf', pointOf), edgeCuts: api('edgeCuts', edgeCuts) };
  /** the walls round a floor as the house tells them (house/assembly.js): its sides, each with its openings (here: given) @param {number[][]} rects @param {{ box: number[], type: string }[]} openings */
  const wallsRound = (rects, openings) => outlineOf(/** @type {import('../../types.js').Rect[]} */ (rects)).map(e => ({ ...e,
    openings: openings.filter(o => e.axis === 0 ? (o.box[2] <= e.at && e.at <= o.box[3] && o.box[0] < e.to && o.box[1] > e.from) : (o.box[0] <= e.at && e.at <= o.box[1] && o.box[2] < e.to && o.box[3] > e.from)) }));
  /* a tile as the library gives it (library/shapes.js tileOf): 600 long, 300 wide, joint 2 */
  const tile = { len: 600, wid: 300, joint: 2 };

  /* --- use case: a floor 1202 × 904, laid from its corner: whole tiles only --- */
  {
    const { pieces, count } = $.layTiles([[0, 1202, 0, 904]], tile, { dir: 'x', pattern: 'grid', offset: [0, 0] });
    check('a floor of whole tiles: 2 × 3, none cut; 1.09 m²', count.tiles === 6 && count.whole === 6 && count.cut === 0 && count.area === 1.09 && pieces.every(p => p.whole));
    check('the joints: 2 between the tiles', pieces.some(p => p.rect.join() === '602,1202,302,602'));
  }

  /* --- use case: the designer moves the grid's point into the floor: tiles both ways from it --- */
  {
    const { pieces, count } = $.layTiles([[0, 1000, 0, 300]], tile, { dir: 'x', pattern: 'grid', offset: [500, 0] });
    check('from its point both ways: a piece 500 before it (less the joint), 500 after; both cut', pieces.some(p => p.rect.join() === '0,498,0,300') && pieces.some(p => p.rect.join() === '500,1000,0,300') && count.cut === 2);
  }

  /* --- use case: planks in a half bond; then upright (along y) --- */
  {
    const { pieces } = $.layTiles([[0, 1202, 0, 602]], tile, { dir: 'x', pattern: 'half', offset: [0, 0] });
    check('half bond: the second row shifted by half a tile (301)', pieces.some(p => p.rect[2] === 302 && p.rect[0] === 301));
    const along = $.layTiles([[0, 300, 0, 600]], tile, { dir: 'y', pattern: 'grid', offset: [0, 0] }).pieces;
    check('along y: the tile\'s length along y', along.length === 1 && along[0].rect.join() === '0,300,0,600' && along[0].whole);
  }

  /* --- use case: a wall's cuts at its edges, laid from its point: the smallest piece along each edge (for a person to judge) --- */
  {
    const rects = /** @type {import('../../types.js').Rect[]} */ ([[0, 3000, 0, 2600]]), { pieces } = $.layTiles(rects, tile, { dir: 'x', pattern: 'grid', offset: [100, 0] });
    const c = $.edgeCuts(pieces);
    check('cuts: from x 100 a 98 piece at the start (… 98, the joint to 100), 492 at the end (2508 … 3000); a whole row at the bottom (300), 184 at the top (2416 … 2600)', c.x0 === 98 && c.x1 === 492 && c.y0 === 300 && c.y1 === 184);
  }

  /* --- use case: an L-shaped floor of two rectangles: a tile across the line between them --- */
  {
    const { count } = $.layTiles([[0, 600, 0, 150], [0, 600, 150, 300]], tile, { dir: 'x', pattern: 'grid', offset: [0, 0] });
    check('an L: one tile across two rectangles, counted once and whole', count.tiles === 1 && count.whole === 1);
  }

  /* --- use case: a bathroom's walls: round its floor, each wall's face from the floor to the ceiling less its door; the tiles no
     thickness: each surface the face it covers --- */
  {
    const S = $.tiledSurfaces({ rects: [[0, 3000, 0, 2000]], height: 2600, slopes: [], walls: wallsRound([[0, 3000, 0, 2000]], [{ box: [1000, 1900, -240, 0, 0, 2050], type: 'door' }, { box: [3000, 3240, 500, 1400, 0, 2050], type: 'door' }]), doorways: [[1000, 1900, -20, 0], [3000, 3020, 500, 1400]], built: [] }, true, true);
    const w = S.find(s => s.axis === 0 && s.n[1] === 1), face = /** @type {import('../../types.js').Rect[]} */ (w?.rects);
    check('a wall along x: on its face (0), from the floor to the ceiling, corner to corner, less its door', w?.at === 0 && face.length === 3 && face.every(r => r[2] >= 0 && r[0] >= 0 && r[1] <= 3000) && !face.some(r => r[0] < 1900 && r[1] > 1000 && r[2] < 2050));
    const y = S.find(s => s.axis === 1 && s.n[0] === 1);
    check('a wall along y: corner to corner (0 … 2000)', !!y && y.rects.every(r => r[0] >= 0 && r[1] <= 2000) && y.rects.some(r => r[0] === 0));
    check('the floor: face up on the floor (0), into its doorways (the house\'s: to the door\'s line)', S.some(s => s.layout === 'floor' && s.at === 0 && s.rects.some(r => r[0] === 3000 && r[1] === 3020) && s.rects.some(r => r[2] === -20)));
    const drain = $.tiledSurfaces({ rects: [[0, 3000, 0, 2000]], height: 2600, slopes: [], walls: wallsRound([[0, 3000, 0, 2000]], []), doorways: [], built: [], inFloor: [[0, 60, 100, 980, -4, 0]] }, true, false).find(s => s.layout === 'floor');
    check('a linear drain set into the floor: the floor\'s tiles end round it', !!drain && drain.rects.every(r => r[1] <= 0 || r[0] >= 60 || r[3] <= 100 || r[2] >= 980) && drain.rects.length === 3);
    const { count } = $.layTiles(face, tile, { dir: 'x', pattern: 'grid', offset: [0, 0] });
    check('the wall laid as a floor is (u along it, h up), from its point: counted', count.tiles > 0 && count.area === Math.round((3000 * 2600 - 900 * 2050) / 1e4) / 100);
  }

  /* --- use case: a wall under the roof's slope: the tiles cut on the slant, none above it --- */
  {
    const slope = [{ p: -1, q: 1, c: 1000 }];   // the ceiling at 1000 at u 0, rising 1 in 1 (v - u ≤ 1000)
    const { pieces, count } = $.layTiles([[0, 1200, 0, 1500]], tile, { dir: 'x', pattern: 'grid', offset: [0, 0], under: slope });
    check('laid under it: the pieces the slope cuts their outline, none above it; the area under it', pieces.some(p => p.poly) && pieces.every(p => (p.poly || [[p.rect[0], p.rect[3]], [p.rect[1], p.rect[3]]]).every(q => q[1] <= 1000 + q[0] + 0.5))
      && count.area === 1.68);   // 500 rising from 1000 to 1500 (0.625 m²), then 700 × 1500
  }

  /* --- use case: a casing against two walls (an outer corner): its faces toward the room, none behind it; the walls less it --- */
  {
    const S = $.tiledSurfaces({ rects: [[0, 2510, 0, 2390]], height: 2720, slopes: [], walls: wallsRound([[0, 2510, 0, 2390]], []), doorways: [], built: [{ box: [2230, 2510, 0, 850, 0, 2720] }] }, false, true);
    const front = /** @type {import('../../room/tiles.js').Surface} */ (S.find(s => s.axis === 1 && s.at === 2230)), side = /** @type {import('../../room/tiles.js').Surface} */ (S.find(s => s.axis === 0 && s.at === 850));
    check('the casing\'s front (along y, 0 … 850) and its side (along x, 2230 … 2510), on its faces', front?.rects.some(r => r[0] === 0 && r[1] === 850) && side?.rects.some(r => r[0] === 2230 && r[1] === 2510));
    const behind = S.filter(s => s.id.startsWith('w')).flatMap(s => s.rects.map(r => ({ s, r }))).filter(({ s, r }) => (s.axis === 0 && s.at === 0 && r[1] > 2230) || (s.axis === 1 && s.at === 2510 && r[0] < 850));
    check('none behind it: the walls it stands against less it', behind.length === 0);
    check('a point of a surface: in the room\'s axes, off its face along its way', $.pointOf(front, [500, 1000]).join() === '2230,500,1000' && $.pointOf(front, [500, 1000], 1).join() === '2229,500,1000');
  }

  /* --- use case: a knee wall under the roof (h = 1200.4 + 0.9 · y over the room): its tiles end level with its top, in whole mm
     (1200: the part of a mm is nothing); a casing against it lower (1188), its top tiled --- */
  {
    const S = $.tiledSurfaces({ rects: [[0, 2000, 0, 2000]], height: 2850, slopes: [{ a: 1200.4, s: 0.9 }], walls: wallsRound([[0, 2000, 0, 2000]], []), doorways: [],
      built: [{ box: [0, 250, 0, 1000, 0, 1188] }] }, true, true);
    const knee = S.find(s => s.axis === 0 && s.at === 0), top = S.find(s => s.axis === 2 && s.layout === 'walls');
    const high = (/** @type {any} */ s) => Math.max(...s.rects.flatMap((/** @type {any} */ r) => { const P = under(r, s.lines); return P ? P.map(q => q[1]) : []; }));
    check('the knee wall\'s tiles: up to 1200, level, whole mm', !!knee && high(knee) === 1200 && knee.lines.some(l => l.p === 0 && l.q === 1 && l.c === 1200));
    const area = (/** @type {number[][]} */ rs) => rs.reduce((t, r) => t + (r[1] - r[0]) * (r[3] - r[2]), 0);
    check('the casing\'s top: at 1188, its own outline (250 × 1000); nothing cut by the roof', !!top && top.at === 1188 && area(top.rects) === 250 * 1000 && top.rects.every(r => !!under(r, top.lines)));
  }

  /* every function of the API in a use case */
  const missing = Object.keys(API).filter(k => typeof (/** @type {any} */ (API))[k] === 'function' && !used.has(k));
  check('the API: every function in a use case' + (missing.length ? ': not ' + missing.join(', ') : ''), missing.length === 0);
}
