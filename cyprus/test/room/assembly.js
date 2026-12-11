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
  check('group 1: by the South wall, fronts North (turn 2), 64 from the West wall, behind group 2\'s corner, on the floor: x 6044 – 9557, y 440 – 1068 (its handles)', box('g1').startsWith('6044,9557,440,1068,0,'));
  check('group 1: the sink under the kitchen window (x 6580 – 8480): K12 x 7262 – 8062', box('g1/worktop/K12') === '7262,8062,468,1018,150,870');
  check('group 2: by the West wall, fronts East (turn 1): x 5980 – 6594 (its handles), y 440 – 3300; on the floor, its casing up to the ceiling (2720)', box('g2') === '5980,6594,440,3300,0,2720');
  const [k21, k1x] = [box('g2/plasterboard_1/K21'), box('g1/worktop/K1X')].map(b => b.split(',').map(Number));
  check('K21 of group 2 on the worktop of group 1 (908), over K1X, the carcass under it', k21[4] === 908 && k21[0] < k1x[1] && k1x[0] < k21[1] && k21[2] < k1x[3] && k1x[2] < k21[3]);
  check('group 3, the island: fronts South (turn 0), its zero at the back of its worktop', box('g3/worktop').startsWith('7564,9300,2058,2958,870,'));
  /* --- use case: every furnished room as built: no solid in another (roomChecks, its Documents' Test), each meeting listed:
     the kitchen's two, accepted and shown (K13's loose shelf at its hinge post, two plinths crossing in a corner), none else --- */
  for (const id of ['ground/room_356', 'ground/bathroom_7', 'upper/wardrobe_3', 'upper/wardrobe_4', 'upper/bathroom_5', 'upper/bedroom_6', 'upper/wardrobe_8']) {
    const [c] = $.roomChecks(H, /** @type {HouseNode} */ (H.node('house/' + id)), catalog), want = id === 'ground/room_356' ? 'g1/worktop/K13 shelves × g1/worktop/K13 boards,g1/plinth plinth × g2/plinth plinth' : '';
    check(`${id.split('/')[1]}: no solid in another, the meetings listed` + (c.items.join() !== want ? ': ' + c.items.slice(0, 6).join(' | ') : ''), c.name === 'Room: no solid in another' && c.items.join() === want);
  }
  check('the meetings under a node, those kept: the kitchen\'s plinths only', $.meetings(H, /** @type {HouseNode} */ (H.node('house/ground/room_356')), catalog, (a, b) => a.layer === 'plinth' && b.layer === 'plinth').items.join() === 'g1/plinth plinth × g2/plinth plinth');

  /* --- use case: what reaches the ceiling: the hood's chimney --- */
  check('the hood\'s chimney up to the ceiling (2720)', H.box(/** @type {HouseNode} */ (H.node(room + 'g1/hood')))[5] - zero[2] === 2720);
  /* --- use case: the other rooms' scenes, as built (doc/archon.md § 13): their cabinets, fixtures, casings --- */
  const at = (/** @type {string} */ path) => H.box(/** @type {HouseNode} */ (H.node('house/' + path))).map((v, i) => Math.round(v - zero[i >> 1]));
  check('rooms with a scene: each with what stands in it', ['ground/bathroom_7', 'upper/bathroom_5', 'upper/wardrobe_3', 'upper/wardrobe_4', 'upper/wardrobe_8', 'upper/bedroom_6']
    .every(r => (/** @type {HouseNode} */ (H.node('house/' + r)).children || []).some(n => n.type === 'cabinetGroup')));
  {
    const R = /** @type {HouseNode} */ (H.node('house/ground/bathroom_7')), z = H.place(R), b = H.box(/** @type {HouseNode} */ (H.node('house/ground/bathroom_7/screen'))).map((v, i) => Math.round(v - z[i >> 1]));
    const window = /** @type {any} */ (R).walls.flatMap((/** @type {any} */ w) => w.openings).map((/** @type {any} */ o) => o.box).find((/** @type {number[]} */ o) => o[3] <= 0 && o[4] > 0);
    check('bathroom 7: the shower\'s screen, made to measure, between the recess\'s walls (y 0 – 1000), on the window\'s wall 20 short of its opening (x 775 – 800, the window from 820)', b[2] === 0 && b[3] === 1000 && b[0] === 775 && b[1] === 800 && window?.[0] === 820);
  }
  const corner = at('upper/bathroom_5/corner');
  check('bathroom 5: the shower at its front end, by the door wall, made to measure from the casing (x 5250 – 6000, y 2450 – 3450)', Math.abs(corner[0] - 5250) < 30 && Math.abs(corner[1] - 6000) < 60 && Math.abs(corner[3] - 3450) < 30);
  check('bedroom 6: the shelving in the niche of the former shaft (x 4190 – 4880)', at('upper/bedroom_6/g1')[1] === 4880);
  check('a casing less its niche: its boxes round the cut', (/** @type {HouseNode} */ (H.node('house/ground/bathroom_7/builtIn1')).parts || []).length > 1);
  /* --- use case: the lamps under the ceiling the house gives the room, lit at night --- */
  const lamp = (/** @type {string} */ p) => /** @type {HouseNode} */ (H.node('house/' + p));
  check('lamps: the kitchen\'s under its ceiling (the slab, 2720): a downlight\'s tube there, its spot down', H.box(lamp('ground/room_356/downlight1'))[5] - H.place(lamp('ground/room_356'))[2] === 2720 && !lamp('ground/room_356/downlight1').size
    && lamp('ground/room_356/downlight1').lights?.[0].kind === 'spot' && lamp('ground/room_356/downlight1').layer === 'downlights');
  check('lamps: two pendants over the island, 776 apart, their shades\' rims at 1750', Math.abs(at('ground/room_356/pendant2')[0] - at('ground/room_356/pendant1')[0]) === 776 && lamp('ground/room_356/pendant1').layer === 'pendants');
  check('lamps: the downlight between the sink and the hob, 402 from the wall', H.fromRoot(lamp('ground/room_356'), H.place(lamp('ground/room_356/downlight1'))).slice(0, 2).join() === '4190,402');
  check('lamps: bathroom 5\'s under the Attic\'s ceiling (5910 − 3060 = 2850)', H.box(lamp('upper/bathroom_5/downlight1'))[5] - H.place(lamp('upper/bathroom_5'))[2] === 2850);
  /* --- use case: Finish: the room's one metal for what stands in it; its floor --- */
  check('the room\'s metal, from its scene, for what stands in it', H.setting(/** @type {HouseNode} */ (H.node(room + 'g1/worktop/K11')), 'metal')?.value === 'brass');
  check('floor: what stands in the room on the room\'s', H.floor(/** @type {HouseNode} */ (H.node(room + 'g1/worktop/K11'))) === 'ground');
  /* --- use case: the designer's tiles in the scene: the floor's and the walls', checked; none without a scene --- */
  /** the scene's tiles of a room as laid (beside the tree), by where @param {string} p */
  const tiled = p => Object.fromEntries(laid.filter(l => l.room === p.split('/').pop()).map(l => [l.where, l.tiles]));
  check('tiles: the kitchen\'s floor, graphite, laid from its point, the chimney\'s outer corner (x 4300, y 4310); no walls', tiled('ground/room_356').floor.product === 'paradyz-authority-graphite' && tiled('ground/room_356').floor.offset.f.join() === '4300,4310' && !tiled('ground/room_356').walls);
  check('tiles: bathroom 5, floor and walls, each its grout; no depth (the tiles have no thickness)', ['floor', 'walls'].every(k => !('depth' in tiled('upper/bathroom_5')[k])) && ['floor', 'walls'].every(k => /^#/.test(tiled('upper/bathroom_5')[k].grout)));
  check('tiles: a room with its scene only, its floor: the garage graphite, the hall oak in thirds; nothing of them on a node (the tree draws, the documents count)', tiled('ground/garage_2').floor?.product === 'paradyz-authority-graphite'
    && tiled('upper/hall_1').floor?.pattern === 'third' && !(/** @type {any} */ (H.node('house/ground/room_356')).tiles));
  /* --- use case: each surface laid from its own point: named, its cuts at its edges; a surface without one, the scene not read --- */
  {
    const walls5 = laid.find(l => l.room === 'bathroom_5' && l.where === 'walls');
    check('bathroom 5\'s walls: each surface its own point, named, its cuts (whole mm): w1 … w4, the casing\'s two faces (up to the roof: no top)', walls5?.surfaces.map(s => s.id).join() === 'w1,w2,w3,w4,b1s1,b1s3'
      && walls5.surfaces[0].name.startsWith('Wall 1 · along') && walls5.surfaces.find(s => s.id === 'b1s1')?.name === 'Casing 1 · face y+' && walls5.surfaces.every(s => Object.values(s.cuts).every(Number.isInteger)));
    const casing5 = /** @type {any} */ (H.node('house/upper/bathroom_5/builtIn1')).parts[0], top5 = (/** @type {number[][]} */ (casing5.poly)).filter(q => q[1] > 1176);
    check('bathroom 5\'s casing up to the roof and the ceiling, on to the shower\'s side pane (2014): under its slope (1200 at the wall, 2850 where the slope meets the ceiling), then the ceiling', casing5.form === 'prism' && top5.length === 3
      && top5.some(q => q[0] === 0 && Math.round(q[1]) === 1200) && top5.some(q => Math.round(q[0]) === 1832 && Math.round(q[1]) === 2850) && top5.some(q => q[0] === 2014 && q[1] === 2850));
    const scene5 = JSON.parse(await (await fetch(new URL('../../room/bathroom_5.scene.json', import.meta.url))).text());
    const { w1, ...rest } = scene5.tiles.walls.offset;
    let said = '';
    try { await assembleHouse(catalog, { bathroom_5: { scene: { ...scene5, tiles: { ...scene5.tiles, walls: { ...scene5.tiles.walls, offset: { ...rest, w9: [0, 0] } } } } } }); } catch (e) { said = String(e); }
    check('a wall without its point, a point of no surface: the scene not read, both said', said.includes('w1: no point [x, y]') && said.includes('w9: no such surface'));
  }
  const good = { product: 'paradyz-authority-grey', dir: 'x', pattern: 'grid', offset: { f: [0, 0] }, grout: '#202020' };
  check('tiles: a good floor, a size of its formats; good walls', tilesFaults({ floor: good }, catalog).length === 0 && tilesFaults({ floor: { ...good, size: [598, 1198] } }, catalog).length === 0
    && tilesFaults({ walls: { ...good, offset: { w1: [0, 0], w2: [100, 0] }, joint: 3 } }, catalog).length === 0);
  const faults = tilesFaults({ shower: {}, floor: { ...good, size: [600, 600], depth: 0, dir: 'z', pattern: 'herring', grout: 'grey', top: 3 }, walls: { ...good, offset: [0, 0, 0], joint: 0 } }, catalog);
  check('tiles: what is wrong, each (a depth among the unknown: the tiles have no thickness; one point for all, not each surface\'s; a joint of 0)' + ' (' + faults.length + ')', faults.length === 8 && faults.some(f => f.includes('only floor and walls')) && faults.some(f => f.includes('walls: offset')) && faults.some(f => f.includes('walls: joint')) && faults.some(f => f.includes('depth, top: not known')) && faults.some(f => f.includes('floor: depth')));
  const scene = $.sceneFaults({ fixtures: { a: { product: 'no such product', front: 'X' } }, lamps: { b: { kind: 'torch', at: [1, 2] } }, cabinets: { 1: { front: 'N', offset: [0, 0] } }, tiles: { walls: { ...good, grout: 'grey' } } }, catalog);
  check('a scene: every fault in one list (a fixture\'s product and front, a lamp, a group\'s place, its tiles) (' + scene.length + ')', scene.length === 5
    && scene.some(f => f.includes('fixture a: no product')) && scene.some(f => f.includes('fixture a: front')) && scene.some(f => f.includes('lamp b')) && scene.some(f => f.includes('cabinets 1')) && scene.some(f => f.includes('walls: grout')));
  /* --- use case: the floor's tiles laid over the floor and the doors' halves, the grout under them, counted --- */
  const ft = /** @type {any} */ (H.node(room + 'floorTiles')), counted = (/** @type {string} */ r, /** @type {string} */ w) => /** @type {any} */ (laid.find(l => l.room === r && l.where === w)?.count);
  const fc = counted('room_356', 'floor');   // beside the tree
  check('floor tiles: the kitchen\'s, a node of its own (layer floorTiles), its parts faces (the tiles no thickness)', ft?.layer === 'floorTiles' && ft.parts.every((/** @type {any} */ p) => p.form === 'face'));
  check('floor tiles: the kitchen counted beside the tree (m², tiles, whole, cut): ' + JSON.stringify(fc), fc?.area > 50.55 && fc.tiles === fc.whole + fc.cut && fc.tiles > 60);
  /** a node's solids: each its box (a prism's box), its part (its look), where its photo starts, its layer @param {any} node @returns {{ b: number[], p: import('../../types.js').Part, uvAt?: number[], layer?: string, poly?: number[][] }[]} */
  const solidsOf = node => node.parts.map((/** @type {any} */ p) => ({ p, uvAt: p.uvAt, layer: p.layer, poly: p.poly,
    b: p.form === 'face' ? [0, 1, 2].flatMap(k => [Math.min(...p.points.map((/** @type {number[]} */ q) => q[k])), Math.max(...p.points.map((/** @type {number[]} */ q) => q[k]))])
      : p.form === 'box' ? p.box : [p.x[0], p.x[1], Math.min(...p.poly.map((/** @type {number[]} */ q) => q[0])), Math.max(...p.poly.map((/** @type {number[]} */ q) => q[0])), Math.min(...p.poly.map((/** @type {number[]} */ q) => q[1])), Math.max(...p.poly.map((/** @type {number[]} */ q) => q[1]))] }));
  /** two solids overlapping (more than a touch) @param {number[]} a @param {number[]} b */
  const meet = (a, b) => [0, 1, 2].every(k => Math.min(a[2 * k + 1], b[2 * k + 1]) - Math.max(a[2 * k], b[2 * k]) > 0.1);
  /** two faces in one plane, overlapping there @param {number[]} a @param {number[]} b */
  const twice = (a, b) => [0, 1, 2].some(k => a[2 * k] === a[2 * k + 1] && b[2 * k] === b[2 * k + 1] && a[2 * k] === b[2 * k]
    && [0, 1, 2].filter(j => j !== k).every(j => Math.min(a[2 * j + 1], b[2 * j + 1]) - Math.max(a[2 * j], b[2 * j]) > 0.1));
  /** @template {{ p: import('../../types.js').Part }} S @param {S[]} ss @returns {S[]} */
  const tilesOf = ss => ss.filter(s => s.p.tile);   // a tile (not the slab)
  const floor = solidsOf(ft), floorTiles = tilesOf(floor);
  check('floor tiles: faces on the floor (0), as many as the floor\'s rectangles, in the tiles\' look (their product, the grout\'s colour) from where they are laid; nothing in one plane twice',
    (floorTiles.length === floor.length && floorTiles.length > 0 && floorTiles.every(s => s.p.product === 'paradyz-authority-graphite' && s.p.color === '#ffffff' && s.b[4] === 0 && s.b[5] === 0 && s.uvAt?.[2] === 0)
    && !floor.some((a, i) => floor.slice(i + 1).some(b => twice(a.b, b.b)))));
  check('the tiles\' look: a tile 898 × 898 (its size, the joint 2), the rows not shifted (a grid), along x', floorTiles.every(s => { const t = /** @type {NonNullable<import('../../types.js').Part['tile']>} */ (s.p.tile); return t.size.join() === '898,898' && t.joint === 2 && t.shift === 0 && t.along === 0; }));
  check('floor tiles: a room with its scene only has them (the garage)', !!H.node('house/ground/garage_2/floorTiles'));
  /* --- use case: the walls' tiles round the floor, from the floor up to the ceiling or the roof's slope, less the openings;
     each a face on the wall it covers --- */
  {
    const wt = /** @type {any} */ (H.node('house/upper/bathroom_5/wallTiles')), wc = counted('bathroom_5', 'walls'), bath5 = /** @type {any} */ (H.node('house/upper/bathroom_5')), ft5 = /** @type {any} */ (H.node('house/upper/bathroom_5/floorTiles'));
    check('bathroom 5\'s wall tiles: a node of its own (layer wallTiles), counted: ' + JSON.stringify(wc), wt?.layer === 'wallTiles' && wc.tiles === wc.whole + wc.cut && wc.area > 15 && wc.area < 30.74);
    const W = tilesOf(solidsOf(wt)).filter(s => s.b[5] - s.b[4] > 1);   // upright ones (not a casing's top)
    check('from the floor: no wall\'s tile lower than 0', W.every(s => s.b[4] >= -1e-6));
    /** a prism's section: [y, h] (a wall along y: its outline; along x: across it) */
    /** how far a point [y, h] is over the roof (mm, across it; under it: less than 0) @param {number[]} q */
    const past = q => Math.max(q[1] - bath5.ceilingHeight, ...bath5.slopes.map((/** @type {any} */ l) => (q[1] - l.a - l.s * q[0]) / Math.hypot(l.s, 1)));
    const over = W.filter(s => (s.p.points || []).some((/** @type {number[]} */ q) => past([q[1], q[2]]) >= 1));   // within a millimetre: on it
    check('under the roof: none above its slope (cut on the slant)' + (over.length ? ': ' + over.length + ' over' : ''), over.length === 0 && W.some(s => (s.p.points || []).length !== 4));
    const face = (/** @type {number[]} */ b) => b[1] - b[0] < 1e-6 ? [b[0], b[1]] : [b[2], b[3]];   // its plane
    check('the tiles on the walls\' faces (the room 2730 × 3010; the casing\'s at 250, 2014)', W.every(s => [0, 2730, 3010, 250, 2014].some(v => face(s.b).some(f => Math.abs(f - v) < 1e-6))));
    const all = [...solidsOf(wt), ...solidsOf(ft5)];
    check('the tiles: nothing in one plane twice', !all.some((a, i) => all.slice(i + 1).some(b => twice(a.b, b.b))));
    check('none where the room has no wall tiles (the kitchen)', !H.node(room + 'wallTiles'));
  }

  /* --- use case: a casing built before the tiles (bathroom 7: the WC's, its niche): none under it, none behind it; its faces
     tiled, the niche's back, sides, floor and top too --- */
  {
    const b7 = 'house/ground/bathroom_7/', wt = /** @type {any} */ (H.node(b7 + 'wallTiles')), ft7 = /** @type {any} */ (H.node(b7 + 'floorTiles'));
    const S = [...solidsOf(wt), ...solidsOf(ft7)], F = tilesOf(S);
    const casing = [2230, 2510, 0, 850, 0, 2720], niche = [2230, 2380, 385, 785, 1200, 2000];
    check('nothing in the casing (under it, behind it), but in its niche', !S.some(s => meet(s.b, casing) && !meet(s.b, niche)));
    check('its front tiled (2230), to the outer corner (850)', F.some(s => s.b[0] === 2230 && s.b[1] === 2230 && s.b[3] === 850));
    check('the niche: its back (2380), sides (385, 785), floor (1200) and top (2000) tiled', [F.some(s => s.b[0] === 2380 && s.b[1] === 2380), F.some(s => s.b[3] === 385), F.some(s => s.b[2] === 785), F.some(s => s.b[5] === 1200), F.some(s => s.b[4] === 2000)].every(Boolean));
    const cab = /** @type {any} */ (H.node(b7 + 'cabinet'));
    check('the glass door (IKEA HEJSTA) in the niche: its front at the casing\'s face, 1.5 round it, hinged on the riser\'s side', !S.some(s => meet(s.b, [2230, 2380, 385, 785, 1200, 2000])) && cab.offset[0] - 19 === 2230
      && cab.options?.hand === 'right' && cab.offset[1] === 783.5 && cab.offset[2] === 1201.5);
    check('the tiles: nothing in one plane twice', !S.some((a, i) => S.slice(i + 1).some(b => twice(a.b, b.b))));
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
    check('a floor as laid: counted (m², tiles, whole, cut)', !!floor && floor.count.area > 0 && floor.count.tiles === floor.count.whole + floor.count.cut);
  }

  check('the API: every function in a use case' + (left.length ? ': not ' + left.join(', ') : ''), left.length === 0 && /** @type {any} */ (H.node(room + 'g1')).type === 'cabinetGroup');
}
