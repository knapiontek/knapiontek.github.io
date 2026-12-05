// @ts-check
// test/room/assembly.js: room/assembly.js by use cases, as the house assembles its rooms (house/assembly.js hands each its
// node: assembleRoom); a room alone, its node only; the kitchen's scene places its groups (by their zero at the wall, the way their fronts face); the groups meet
// as the designer drew them; the hood up to the ceiling; the other rooms' scenes; the lamps under the ceiling; Finish's metal;
// the designer's tiles checked; the floor's and the walls' tiles laid and counted; every furnished room as built, no solid in another;
// drafts in place of the files.
// In the house's axes. Every function in one.

import * as API from '../../room/assembly.js';
import { assembleHouse } from '../../house/assembly.js';
import { openCatalog } from '../../library/catalog.js';
import { uses } from '../uses.js';
import { area2, hRange, prismIntersect, solidOf } from '../../core/geometry.js';

/** a prism's volume: the test's own measure @param {any} S */
const volume = S => (S.x2 - S.x1) * area2(S.poly);
import { shapeOfNode } from '../../library/shapes.js';

/** @typedef {import('../../house/assembly.js').HouseNode} HouseNode */

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API), tilesFaults = (/** @type {any} */ tiles, /** @type {any} */ c) => $.sceneFaults({ tiles }, c);
  const catalog = await openCatalog(), { hierarchy: H, problems, laid, rooms } = await assembleHouse(catalog);

  /* --- use case: each room as assembled, its files read once here: the documents and the editors take them --- */
  {
    /** @type {any[]} */
    const withScene = []; H.walk(n => { if (Array.isArray(/** @type {any} */ (n).files) && /** @type {any} */ (n).files.includes('scene')) withScene.push(n); });
    check('every room with a scene as assembled: its scene; its cabinets built where it has a cabinets file', withScene.length > 0
      && Object.keys(rooms).sort().join() === withScene.map(n => n.id).sort().join()
      && withScene.every(n => !!rooms[n.id].files.scene && (n.files.includes('cabinets') ? !!rooms[n.id].files.cabinets && !!rooms[n.id].cabinets?.pieces.length : rooms[n.id].cabinets === null)));
  }
  const house = /** @type {HouseNode} */ (H.node('house')), zero = H.place(house), room = 'house/ground/room_356/';
  /** a node's box in the house's axes @param {string} path */
  const box = path => H.box(/** @type {HouseNode} */ (H.node(room + path))).map((v, i) => Math.round(v - zero[i >> 1])).join();
  /* --- use case: the kitchen's scene (room_356.scene.json) places its three groups in room 356 --- */
  check('no problems' + (problems.length ? ': ' + problems.map(p => p.text).join(' | ') : ''), problems.length === 0);
  check('the room\'s groups, under it', (/** @type {HouseNode} */ (H.node(room.slice(0, -1))).children || []).filter(n => n.type === 'cabinetGroup').map(n => n.id).join() === 'g1,g2,g3');
  /* the room at x 4190, y 440 of the house; the kitchen's West wall at x 5980 (wall 5) */
  check('group 1: by the South wall, fronts North (turn 2), 64 from the West wall, behind group 2\'s corner, on the floor\'s tiles (12): x 6044 – 9557, y 440 – 1068 (its handles)', box('g1').startsWith('6044,9557,440,1068,12,'));
  check('group 1: the sink under the kitchen window (x 6580 – 8480): K12 x 7262 – 8062', box('g1/worktop/K12') === '7262,8062,468,1018,162,882');
  check('group 2: by the West wall, fronts East (turn 1): x 5980 – 6594 (its handles), y 440 – 3300; on the tiles, its casing up to the ceiling (2720)', box('g2') === '5980,6594,440,3300,12,2720');
  const [k21, k1x] = [box('g2/plasterboard_1/K21'), box('g1/worktop/K1X')].map(b => b.split(',').map(Number));
  check('K21 of group 2 on the worktop of group 1 (920), over K1X, the carcass under it', k21[4] === 920 && k21[0] < k1x[1] && k1x[0] < k21[1] && k21[2] < k1x[3] && k1x[2] < k21[3]);
  check('group 3, the island: fronts South (turn 0), its zero at the back of its worktop', box('g3/worktop').startsWith('7564,9300,2058,2958,882,'));
  /* --- use case: the groups meet as the designer drew them (their spaces stand in for each other): no body of one in another's;
     two plinths may cross in a corner, as the maker knows --- */
  /** @type {{ g: string, path: string, box: number[] }[]} */
  const bodies = [];
  const kitchen = /** @type {HouseNode} */ (H.node(room.slice(0, -1)));
  H.walk(n => {
    const g = H.chain(n).find(m => m.type === 'cabinetGroup');
    if (!g || !H.chain(n).includes(kitchen)) return;
    for (const p of /** @type {HouseNode} */ (n).parts || []) if (p.form === 'box') {
      const b = /** @type {number[]} */ (p.box), a = H.toRoot(n, [b[0], b[2], b[4]]), c = H.toRoot(n, [b[1], b[3], b[5]]);
      bodies.push({ g: g.id, path: H.path(n) + ' ' + (p.layer || H.layer(n)), box: [0, 1, 2].flatMap(i => [Math.min(a[i], c[i]), Math.max(a[i], c[i])]) });
    }
  });
  const hits = new Set();
  const plinths = (/** @type {{ path: string }} */ a, /** @type {{ path: string }} */ b) => a.path.endsWith(' plinth') && b.path.endsWith(' plinth');
  for (const a of bodies) for (const b of bodies) if (a.g < b.g && !plinths(a, b) && [0, 1, 2].every(i => Math.min(a.box[2 * i + 1], b.box[2 * i + 1]) - Math.max(a.box[2 * i], b.box[2 * i]) > 0.5)) hits.add(a.path.split('room_356/')[1] + ' × ' + b.path.split('room_356/')[1]);
  check('groups: no body of one in another\'s (plinths may cross)' + (hits.size ? ': ' + [...hits].join(' | ') : ''), hits.size === 0);
  /* --- use case: every furnished room as built: no solid in another, of whatever (boards, fronts, drawers, fittings,
     appliances, worktops, fixtures, casings, the tiles); but the parts of one product (drawn as one), two plinths crossing in a
     corner, K13's loose shelf at its hinge post (the kitchen's corner, accepted), a small cut's mark on its tile, and what a casing hides (the WC's frame, the riser: inside it, as built) --- */
  for (const id of ['ground/room_356', 'ground/bathroom_7', 'upper/wardrobe_3', 'upper/wardrobe_4', 'upper/bathroom_5', 'upper/bedroom_6', 'upper/wardrobe_8']) {
    const R = /** @type {HouseNode} */ (H.node('house/' + id)), name = id.split('/')[1];
    /** @type {{ S: any, b: number[], what: string, layer: string, product: string }[]} */ const solids = [];
    H.walk(n => {
      if (!H.chain(n).includes(R)) return;
      const N = /** @type {any} */ (n), frame = { at: H.place(n), turn: H.turnOf(n) }, product = N.product && !N.parts;
      const parts = N.parts || shapeOfNode(N, catalog)?.parts || [];
      for (const p of parts) {
        const S = solidOf(p, frame), layer = p.layer ?? H.layer(n) ?? '';
        if (!S || layer === 'smallCuts') continue;
        const ys = S.poly.map((/** @type {number[]} */ q) => q[0]), [h0, h1] = hRange(S);
        solids.push({ S, b: [S.x1, S.x2, Math.min(...ys), Math.max(...ys), h0, h1], what: H.path(n).split(name + '/')[1] + ' ' + layer, layer, product: product ? H.path(n) : '' });
      }
    });
    const HIDDEN = ['wcFrame', 'riser'];
    /** @type {string[]} */ const clashes = [];
    for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
      const a = solids[i], b = solids[j];
      if ((a.product && a.product === b.product) || (a.layer === 'plinth' && b.layer === 'plinth')) continue;
      if ((a.layer === 'casings' && HIDDEN.includes(b.layer)) || (b.layer === 'casings' && HIDDEN.includes(a.layer))) continue;
      if (![0, 1, 2].every(k => Math.min(a.b[2 * k + 1], b.b[2 * k + 1]) - Math.max(a.b[2 * k], b.b[2 * k]) > 0.1)) continue;
      const common = prismIntersect(a.S, b.S);
      if (!common || volume(common) <= 1) continue;
      /* accepted, as designed: in the corner carcass K13 its loose shelf meets the hinge post (18 × 62 × 18) */
      if (name === 'room_356' && [a.what, b.what].sort().join() === 'g1/worktop/K13 boards,g1/worktop/K13 shelves' && Math.abs(volume(common) - 18 * 62 * 18) < 1) continue;
      clashes.push(`${a.what} × ${b.what}`);
    }
    const kinds = [...new Set(clashes)];
    check(`${name}: no solid in another (${solids.length} solids)` + (kinds.length ? `: ${clashes.length}: ` + kinds.slice(0, 6).join(' | ') : ''), clashes.length === 0);
  }

  /* --- use case: what reaches the ceiling: the hood's chimney --- */
  check('the hood\'s chimney up to the ceiling (2720)', H.box(/** @type {HouseNode} */ (H.node(room + 'g1/hood')))[5] - zero[2] === 2720);
  /* --- use case: the other rooms' scenes, as built (doc/archon.md § 13): their cabinets, fixtures, casings --- */
  const at = (/** @type {string} */ path) => H.box(/** @type {HouseNode} */ (H.node('house/' + path))).map((v, i) => Math.round(v - zero[i >> 1]));
  check('rooms with a scene: each with what stands in it', ['ground/bathroom_7', 'upper/bathroom_5', 'upper/wardrobe_3', 'upper/wardrobe_4', 'upper/wardrobe_8', 'upper/bedroom_6']
    .every(r => (/** @type {HouseNode} */ (H.node('house/' + r)).children || []).some(n => n.type === 'cabinetGroup')));
  {
    const R = /** @type {HouseNode} */ (H.node('house/ground/bathroom_7')), z = H.place(R), b = H.box(/** @type {HouseNode} */ (H.node('house/ground/bathroom_7/screen'))).map((v, i) => Math.round(v - z[i >> 1]));
    const window = /** @type {any} */ (R).openings.find((/** @type {number[]} */ o) => o[3] <= 0 && o[4] > 0);
    check('bathroom 7: the shower\'s screen, made to measure, between the recess\'s tiles (y 12 – 988), on the window\'s wall 20 short of its opening (x 775 – 800, the window from 820)', b[2] === 12 && b[3] === 988 && b[0] === 775 && b[1] === 800 && window?.[0] === 820);
  }
  const corner = at('upper/bathroom_5/corner');
  check('bathroom 5: the shower 1000 × 1000 at its front end, by the door wall (x 5000 – 6000, y 2450 – 3450)', Math.abs(corner[0] - 5000) < 30 && Math.abs(corner[1] - 6000) < 60 && Math.abs(corner[3] - 3450) < 30);
  check('bedroom 6: the shelving in the niche of the former shaft (x 4190 – 4880)', at('upper/bedroom_6/g1')[1] === 4880);
  check('a casing less its niche: its boxes round the cut', (/** @type {HouseNode} */ (H.node('house/ground/bathroom_7/builtIn1')).parts || []).length > 1);
  /* --- use case: the lamps under the ceiling the house gives the room, lit at night --- */
  const lamp = (/** @type {string} */ p) => /** @type {HouseNode} */ (H.node('house/' + p));
  check('lamps: the kitchen\'s under its ceiling (the slab, 2720): a downlight\'s tube there, its spot down', lamp('ground/room_356/downlight1').size[2] === 2720
    && lamp('ground/room_356/downlight1').lights?.[0].kind === 'spot' && lamp('ground/room_356/downlight1').layer === 'downlights');
  check('lamps: two pendants over the island, 776 apart, their shades\' rims at 1750', Math.abs(at('ground/room_356/pendant2')[0] - at('ground/room_356/pendant1')[0]) === 776 && lamp('ground/room_356/pendant1').layer === 'pendants');
  check('lamps: the downlight between the sink and the hob, 402 from the wall', H.fromRoot(lamp('ground/room_356'), H.place(lamp('ground/room_356/downlight1'))).slice(0, 2).join() === '4190,402');
  check('lamps: bathroom 5\'s under the Attic\'s ceiling (5910 − 3060 = 2850)', lamp('upper/bathroom_5/downlight1').size[2] === 2850);
  /* --- use case: Finish: the room's one metal for what stands in it; its floor --- */
  check('the room\'s metal, from its scene, for what stands in it', H.setting(/** @type {HouseNode} */ (H.node(room + 'g1/worktop/K11')), 'metal')?.value === 'brass');
  check('floor: what stands in the room on the room\'s', H.floor(/** @type {HouseNode} */ (H.node(room + 'g1/worktop/K11'))) === 'ground');
  /* --- use case: the designer's tiles in the scene: the floor's and the walls', checked; none without a scene --- */
  /** the scene's tiles of a room as laid (beside the tree), by where @param {string} p */
  const tiled = p => Object.fromEntries(laid.filter(l => l.room === p.split('/').pop()).map(l => [l.where, l.tiles]));
  check('tiles: the kitchen\'s floor, graphite, laid from its point; no walls', tiled('ground/room_356').floor.product === 'paradyz-authority-graphite' && tiled('ground/room_356').floor.offset.join() === '9775,7910' && !tiled('ground/room_356').walls);
  check('tiles: bathroom 5, floor and walls, each its depth and grout', ['floor', 'walls'].every(k => tiled('upper/bathroom_5')[k].depth === 12 && /^#/.test(tiled('upper/bathroom_5')[k].grout)));
  check('tiles: none in a room with no scene (the garage, the hall); nothing of them on a node (the tree draws, the documents count)', !tiled('ground/garage_2').floor && !tiled('upper/hall_1').floor && !(/** @type {any} */ (H.node('house/ground/room_356')).tiles));
  const good = { product: 'paradyz-authority-grey', depth: 12, dir: 'x', pattern: 'grid', offset: [0, 0], grout: '#202020' };
  check('tiles: a good floor, a size of its formats', tilesFaults({ floor: good }, catalog).length === 0 && tilesFaults({ floor: { ...good, size: [598, 1198] } }, catalog).length === 0);
  const faults = tilesFaults({ shower: {}, floor: { ...good, size: [600, 600], depth: 0, dir: 'z', pattern: 'herring', grout: 'grey', top: 3 }, walls: { ...good } }, catalog);
  check('tiles: what is wrong, each' + ' (' + faults.length + ')', faults.length === 8 && faults.some(f => f.includes('only floor and walls')) && faults.some(f => f.includes('walls: offset')) && faults.some(f => f.includes('top: not known')));
  const scene = $.sceneFaults({ fixtures: { a: { product: 'no such product', front: 'X' } }, lamps: { b: { kind: 'torch', at: [1, 2] } }, cabinets: { 1: { front: 'N', offset: [0, 0] } }, tiles: { floor: { ...good, depth: 0 } } }, catalog);
  check('a scene: every fault in one list (a fixture\'s product and front, a lamp, a group\'s place, its tiles) (' + scene.length + ')', scene.length === 5
    && scene.some(f => f.includes('fixture a: no product')) && scene.some(f => f.includes('fixture a: front')) && scene.some(f => f.includes('lamp b')) && scene.some(f => f.includes('cabinets 1')) && scene.some(f => f.includes('floor: depth')));
  /* --- use case: the floor's tiles laid over the floor and the doors' halves, the grout under them, counted --- */
  const ft = /** @type {any} */ (H.node(room + 'floorTiles')), counted = (/** @type {string} */ r, /** @type {string} */ w) => /** @type {any} */ (laid.find(l => l.room === r && l.where === w)?.count);
  const fc = counted('room_356', 'floor');   // beside the tree
  check('floor tiles: the kitchen\'s, a node of its own (layer floorTiles), as deep as the scene says (12)', ft?.layer === 'floorTiles' && ft.size[2] === 12);
  check('floor tiles: the kitchen counted beside the tree (m², tiles, whole, cut, small): ' + JSON.stringify(fc), fc?.area > 50.55 && fc.tiles === fc.whole + fc.cut && fc.tiles > 60);
  /** a node's solids: each its box (a prism's box), its part (its look), where its photo starts, its layer @param {any} node @returns {{ b: number[], p: import('../../types.js').Part, uvAt?: number[], layer?: string, poly?: number[][] }[]} */
  const solidsOf = node => node.parts.filter((/** @type {any} */ p) => p.layer !== 'smallCuts').map((/** @type {any} */ p) => ({ p, uvAt: p.uvAt, layer: p.layer, poly: p.poly,
    b: p.form === 'box' ? p.box : [p.x[0], p.x[1], Math.min(...p.poly.map((/** @type {number[]} */ q) => q[0])), Math.max(...p.poly.map((/** @type {number[]} */ q) => q[0])), Math.min(...p.poly.map((/** @type {number[]} */ q) => q[1])), Math.max(...p.poly.map((/** @type {number[]} */ q) => q[1]))] }));
  /** two solids overlapping (more than a touch) @param {number[]} a @param {number[]} b */
  const meet = (a, b) => [0, 1, 2].every(k => Math.min(a[2 * k + 1], b[2 * k + 1]) - Math.max(a[2 * k], b[2 * k]) > 0.1);
  /** @template {{ p: import('../../types.js').Part }} S @param {S[]} ss @returns {S[]} */
  const tilesOf = ss => ss.filter(s => s.p.tile);   // a tile (not the slab)
  const floor = solidsOf(ft), floorTiles = tilesOf(floor);
  check('floor tiles: a slab in the grout\'s colour (0 … 11), on it each tile a millimetre thick (11 … 12) its product\'s photo from its corner; nothing in one plane twice',
    floor.some(s => s.p.material === 'grout' && s.p.color === '#686a68' && s.b[4] === 0 && s.b[5] === 11) && floorTiles.length > 0 && floorTiles.every(s => s.p.product === 'paradyz-authority-graphite' && s.b[4] === 11 && s.b[5] === 12 && s.uvAt?.[2] === 12)
    && ft.parts.filter((/** @type {any} */ p) => p.layer === 'smallCuts').length === fc.small && !floor.some((a, i) => floor.slice(i + 1).some(b => meet(a.b, b.b))));
  check('a tile\'s photo: one of the product\'s images, turned, at the tile\'s own size (tile: face, size, turn)', floorTiles.every(s => { const t = /** @type {{ face: number, size: number[], turn: number }} */ (s.p.tile); return Number.isInteger(t.face) && t.face >= 0 && t.face < 8 && t.size.length === 2 && t.size.every(v => v > 0) && [0, 1, 2, 3].includes(t.turn); }));
  check('floor tiles: none in a room with no scene', !H.node('house/ground/garage_2/floorTiles'));
  /* --- use case: the walls' tiles round the floor, from a joint over the floor's tiles up to the ceiling or the roof's slope,
     less the openings; the corners meeting, no solid in another --- */
  {
    const wt = /** @type {any} */ (H.node('house/upper/bathroom_5/wallTiles')), wc = counted('bathroom_5', 'walls'), bath5 = /** @type {any} */ (H.node('house/upper/bathroom_5')), ft5 = /** @type {any} */ (H.node('house/upper/bathroom_5/floorTiles'));
    check('bathroom 5\'s wall tiles: a node of its own (layer wallTiles), counted: ' + JSON.stringify(wc), wt?.layer === 'wallTiles' && wc.tiles === wc.whole + wc.cut && wc.area > 15 && wc.area < 30.74);
    const W = tilesOf(solidsOf(wt)).filter(s => s.b[5] - s.b[4] > 1);   // upright ones (not a casing's top)
    check('from a joint (2) over the floor\'s tiles (12): no wall\'s tile lower than 14', W.every(s => s.b[4] >= 14 - 1e-6));
    /** a prism's section: [y, h] (a wall along y: its outline; along x: across it) */
    /** how far a point [y, h] is over the roof (mm, across it; under it: less than 0) @param {number[]} q */
    const past = q => Math.max(q[1] - bath5.ceilingHeight, ...bath5.slopes.map((/** @type {any} */ l) => (l.p * q[0] + l.q * q[1] - l.c) / Math.hypot(l.p, l.q)));
    const over = W.filter(s => (s.poly || [[s.b[2], s.b[5]], [s.b[3], s.b[5]]]).some(q => past(q) >= 1));   // within a millimetre: on it
    check('under the roof: none above its slope (cut on the slant)' + (over.length ? ': ' + over.length + ' over' : ''), over.length === 0 && W.some(s => s.poly && s.poly.length !== 4));
    const face = (/** @type {number[]} */ b) => b[1] - b[0] <= 1 + 1e-6 ? [b[0], b[1]] : [b[2], b[3]];   // across its millimetre
    check('the tiles\' face 12 off the wall (the room 2730 × 3010; the casing\'s at 262, 1772)', W.every(s => [11, 12, 2718, 2719, 2998, 2999, 262, 263, 1771, 1772].some(v => face(s.b).some(f => Math.abs(f - v) < 1e-6))));
    const all = [...solidsOf(wt), ...solidsOf(ft5)];
    check('no solid in another (slabs, tiles: nothing in one plane twice)', !all.some((a, i) => all.slice(i + 1).some(b => meet(a.b, b.b))));
    check('none where the room has no wall tiles (the kitchen)', !H.node(room + 'wallTiles'));
  }

  /* --- use case: a casing built before the tiles (bathroom 7: the WC's, its niche): none under it, none behind it; its faces
     tiled, the niche's back, sides, floor and top too; at an outer corner the face along y past, over the other's end --- */
  {
    const b7 = 'house/ground/bathroom_7/', wt = /** @type {any} */ (H.node(b7 + 'wallTiles')), ft7 = /** @type {any} */ (H.node(b7 + 'floorTiles'));
    const S = [...solidsOf(wt), ...solidsOf(ft7)], F = tilesOf(S);
    const casing = [2230, 2510, 0, 850, 0, 2720], niche = [2230, 2380, 373, 797, 1188, 2012];
    check('nothing in the casing (under it, behind it), but in its niche', !S.some(s => meet(s.b, casing) && !meet(s.b, niche)));
    check('its front tiled, its face 12 in front of it (2218), to the outer corner past (862)', F.some(s => s.b[0] === 2218 && s.b[1] === 2219 && s.b[3] === 862));
    check('the niche: its back (2368), sides (385, 785), floor (1200) and top (2000) tiled', [F.some(s => s.b[0] === 2368 && s.b[1] === 2369), F.some(s => s.b[3] === 385), F.some(s => s.b[2] === 785), F.some(s => s.b[5] === 1200), F.some(s => s.b[4] === 2000)].every(Boolean));
    const cab = /** @type {any} */ (H.node(b7 + 'cabinet'));
    check('the wall cabinet in the niche: between its tiles (400 × 800 × 150, from 1200, its front at the front\'s tiles)', !S.some(s => meet(s.b, [2218, 2368, 385, 785, 1200, 2000])) && cab.offset[0] - 150 === 2218);
    check('no solid in another', !S.some((a, i) => S.slice(i + 1).some(b => meet(a.b, b.b))));
  }

  /* --- use case: Export (Finish): a scene as its text, the repo's byte for byte --- */
  for (const id of ['room_356', 'bathroom_7', 'wardrobe_3', 'wardrobe_4', 'bathroom_5', 'bedroom_6', 'wardrobe_8']) {
    const text = await (await fetch(new URL(`../../room/${id}.scene.json`, import.meta.url))).text();
    check(`${id}: its scene written as the files are`, $.sceneText(JSON.parse(text)) === text);
  }

  /* --- use case: a room alone: its node only (its size, its area, what the house told it of itself), what stands in it added
     under it; the same as in the house --- */
  {
    const inHouse = /** @type {any} */ (H.node(room.slice(0, -1)));
    const { children, ...own } = inHouse, alone = /** @type {any} */ (JSON.parse(JSON.stringify(own)));
    const { scene, cabinets } = await $.readFiles('room_356');
    check('its files, read: the repo\'s scene, its cabinets (the scene places them)', !!cabinets && JSON.stringify(scene) === JSON.stringify(await (await fetch(new URL('../../room/room_356.scene.json', import.meta.url))).json()));
    const R = await $.assembleRoom(alone, catalog);
    check('the kitchen alone: what stands in it, under its node, as in the house; no problems; its cabinets built', R.problems.length === 0 && !!R.assembled.cabinets?.pieces.length
      && alone.children.some((/** @type {any} */ n) => n.id === 'g1') && JSON.stringify(alone.children) === JSON.stringify(inHouse.children));
  }
  const left = missing();
  /* --- use case: drafts in place of the repo's files (Finish's scene, Cabinet's cabinets): shown, the files not read --- */
  {
    const scene = await (await fetch(new URL('../../room/bathroom_5.scene.json', import.meta.url))).json();
    const cabinets = await (await fetch(new URL('../../room/bathroom_5.cabinets.json', import.meta.url))).json();
    const { hierarchy: D, laid: L } = await assembleHouse(catalog, { bathroom_5: { scene: { ...scene, metal: 'brass', tiles: { ...scene.tiles, floor: { ...scene.tiles.floor, grout: '#000000' } } }, cabinets: { ...cabinets, groups: [] } } });
    const R = /** @type {any} */ (D.node('house/upper/bathroom_5'));
    check('a draft scene: its metal and its floor\'s grout; a draft cabinets file: no groups, none placed', R.settings?.metal === 'brass' && L.some(l => l.room === 'bathroom_5' && l.where === 'floor' && l.tiles.grout === '#000000')
      && !(R.children || []).some((/** @type {any} */ n) => n.type === 'cabinetGroup'));
    const floor = L.find(l => l.room === 'bathroom_5' && l.where === 'floor');
    check('a floor as laid: its tile and its surfaces (an origin fitted over them)', !!floor && floor.tile.len > 0 && floor.surfaces.length > 0 && floor.surfaces.every(f => f.rects.length > 0));
  }

  check('the API: every function in a use case' + (left.length ? ': not ' + left.join(', ') : ''), left.length === 0 && /** @type {any} */ (H.node(room + 'g1')).type === 'cabinetGroup');
}
