// @ts-check
// test/house/assembly.js: house/assembly.js by use cases, as app/app.js uses it on model.json: the site and its house assembled,
// sound (every layer and floor in app/app.json, every type known); the panel switching a wall, a window, a door, the ceiling by
// layer and floor; the house in its own axes against doc/archon.md (walls, openings, slab, chimney, foundations, finishes,
// roof, site); what is drawn of it; the rooms as archon numbers them, their m²; what the house tells a room of itself. Every
// function in one.

import * as API from '../../house/assembly.js';
import { openCatalog } from '../../library/catalog.js';
import { prism, prismIntersect, solidOf } from '../../core/geometry.js';
import { uses } from '../uses.js';

/** @typedef {import('../../house/assembly.js').HouseNode} HouseNode */

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  const catalog = await openCatalog(), { hierarchy: H, problems } = await $.assembleHouse(catalog);
  /** @type {Record<string, any>} */
  const { layers: blocks } = await (await fetch(new URL('../../app/app.json', import.meta.url))).json();
  /** @type {string[]} */
  const keys = [];
  (function walk(/** @type {Record<string, any>} */ t) { for (const [k, l] of Object.entries(t)) { keys.push(k); if (typeof l !== 'string') walk(l.layers); } })(blocks);
  const floors = Object.keys(blocks.floors.layers), known = { floors, layers: keys.filter(k => k !== 'floors' && !floors.includes(k)) };
  /** a node of the house by its path in it @param {string} path */
  const at = path => /** @type {HouseNode} */ (H.node(path ? 'house/' + path : 'house'));
  const house = at(''), zero = H.place(house);
  /** its box in the house's axes, as doc/archon.md gives it @param {string} path */
  const box = path => H.box(at(path)).map((v, i) => Math.round((v - zero[i >> 1]) * 10) / 10).join();
  const geometry = house.geometry;
  /** under a room: what stands in it (room/assembly.js, its own tests) @param {HouseNode} n */
  const inRoom = n => H.chain(n).slice(0, -1).some(m => /** @type {HouseNode} */ (m).area);

  /* --- use case: app.js assembles the site and its house: sound, its layers and floors known, every type known --- */
  {
    check('assembleHouse: the site at the root, the house on it', H.root.id === 'site' && (H.root.children || []).map(n => n.id).join() === 'house' && !('format' in H.root));
    check('the house: its branches foundation, the two floors, facade, roof, stair', (house.children || []).map(n => n.id).join() === 'foundation,ground,upper,facade,roof,stair');
    const faults = H.checks(known).filter(c => c.items.length);
    check('checks: nothing to correct, every layer and floor in app.json' + (faults.length ? ': ' + faults.map(c => c.name + ' ' + c.items.slice(0, 3).join('; ')).join(' | ') : ''), faults.length === 0);
    const types = geometry.types, GROUPS = ['site', 'house', 'assembly', 'floor'];
    /** @type {string[]} */
    const unknown = [];
    /* the house's elements: not what stands in the rooms (room/assembly.js, its own test) */
    H.walk(n => { if (!types[n.type] && !GROUPS.includes(n.type) && !/** @type {HouseNode} */ (n).area && !inRoom(n)) unknown.push(H.path(n) + ': ' + n.type); });
    check('rooms: what stands in them assembled, its problems none' + (problems.length ? ': ' + problems.map(p => p.room + ' ' + p.text).join(' | ') : ''), problems.length === 0 && !!H.node('house/ground/room_356/g1'));
    check('every element of a type in geometry.types' + (unknown.length ? ': not ' + unknown.join(', ') : ''), unknown.length === 0);
    check('every type that is drawn has its layer', Object.entries(types).every(([k, t]) => k.startsWith('void') || typeof t.layer === 'string'));
  }

  /* --- use case: the panel switches a thing by its layer (what it is) and its floor (where it is) --- */
  {
    /** @param {string} path */
    const both = path => H.layer(at(path)) + ' ' + H.floor(at(path));
    check('a wall of Ground: blocks, ground', both('ground/blockGarden') === 'blocks ground');
    check('the garage window in its wall: windows, not blocks', both('ground/blockLeft/window_garage_2') === 'windows ground');
    check('an inner door of Upper: innerDoors', both('upper/upper3b/door_hall_1_bathroom_5') === 'innerDoors upper');
    check('the ceiling under the roof: a slab, in the Attic', both('roof/ceiling') === 'slab attic');
    check('the footings and the foundation walls: in the Foundation, a slab and blocks', both('foundation/footingLeft') === 'slab foundation' && both('foundation/foundationLeft') === 'blocks foundation');
    check('a floor: what one stands on there: the ground slab Ground\'s, the slab over Ground and its ring beams Upper\'s; the site Foundation\'s',
      both('foundation/groundSlabHouse') === 'slab ground' && both('ground/slab') === 'slab upper' && both('ground/beamWingGardenLeft') === 'slab upper' && H.floor(/** @type {HouseNode} */ (H.node('house'))) === 'foundation');
    check('the wall by the cathedral ceiling: blocks, Upper\'s (the bedroom\'s wall)', both('roof/loftWall') === 'blocks upper');
    check('a roof window: roofWindows, the roof\'s floor, the Attic', both('roof/roofWindow_hall_1') === 'roofWindows attic' && H.layer(at('roof')) === 'roof');
    check('the site: site', H.layer(H.root) === 'site');
  }

  /* --- use case: the house in its own axes, against doc/archon.md --- */
  {
    check('the house on the site: its zero 15800, 14900, 520 from the site\'s corner', zero.join() === '15800,14900,520');
    check('§ 8.1: the garden wall, x 12760 – 13000, y 440 – 8660, h 0 → 2720', box('ground/blockGarden') === '12760,13000,440,8660,0,2720');
    check('§ 8.1: the left wall through both wings, x −800 – 14000', box('ground/blockLeft') === '-800,14000,8660,8900,0,2720');
    check('§ 9: the garage window 2000/1000, x 3580 – 5580, h 1100 → 2100', box('ground/blockLeft/window_garage_2') === '3580,5580,8660,9100,1100,2100');
    check('§ 9: the garden window 6000/2400', box('ground/blockGarden/window_living_5') === '12760,13200,1550,7550,0,2400');
    check('§ 9 #1, § 13: the chimney 760 × 760, h 0 → 9000', box('ground/chimney') === '7730,8490,4750,5510,0,9000');
    check('§ 7: the slab with its ring beam, h 2720 – 3060', box('ground/slab') === '200,13000,200,8900,2720,3060');
    check('§ 7.1: the footing of #2 (as built), h −1320 → −920', box('foundation/footingWall2') === '7550,8150,5690,8480,-1320,-920');
    check('§ 8.3, § 13: the recess soffit EPS 470, h 2250 – 2720', box('facade/epsSoffit') === '0,900,640,4550,2250,2720');
    check('§ 13: the door in #9, 900, x 1675 – 2575, 2070 high (a Porta HIDE 80\'s opening)', box('ground/wall9/door_vestibule_1_garage_2') === '1675,2575,4870,4990,0,2070');
    check('§ 13: Upper bathroom door, x 6060 – 6960', box('upper/upper3b/door_hall_1_bathroom_5') === '6060,6960,3450,3570,3060,5130');
    check('§ 10: the garden gable window, x 12760 – 13200, h 3060 → 6520', box('upper/gableGarden/window_bedroom_2') === '12760,13200,1550,7550,3060,6520');
    check('§ 6: the roof window above the stairs, x 5870 – 6810, y 7820 – 8860', box('roof/roofWindow_hall_1').startsWith('5870,6810,7820,8860'));
    /* square to the roof (42°): each prism of the window (bars, glass) and the roof's edges round its hole, their short sides across the slope */
    const square = (/** @type {number[][]} */ P) => P.every((a, i) => { const b = P[(i + 1) % P.length], dy = b[0] - a[0], dh = b[1] - a[1], L = Math.hypot(dy, dh);
      return L < 1 || Math.abs(Math.abs(dh / L) - Math.sin(42 * Math.PI / 180)) < 1e-6 || Math.abs(Math.abs(dy / L) - Math.sin(42 * Math.PI / 180)) < 1e-6; });
    const win = /** @type {any} */ (at('roof/roofWindow_hall_1')).parts;
    check('a roof window square to the roof: its frame and glass, their sides along the slope or square to it (none vertical)', win.length === 5 && win.every((/** @type {any} */ p) => p.form === 'prism' && square(p.poly)));
    /* the stair's flights, each its space: over its plan, from the line through its treads' lower corners on the side it rises
       to (the landing, a flight of one: its bottom) up to the top floor; nothing of the house in it */
    const levels = (house.children || []).filter(n => n.type === 'floor').map(F => H.place(F)[2] - zero[2]), stair = at('stair');
    const base = levels[0], top = /** @type {number} */ (levels.at(-1)), rise = (top - base) / stair.risers;
    const spaces = stair.flights.map((/** @type {{ x: number[], y: number[], first: number, count: number }} */ f) => {
      const step = (f.y[1] - f.y[0]) / f.count, s = rise / step * Math.sign(f.count - 1), a = base + f.first * rise - stair.tread - s * (f.y[0] + step);
      return prism([Math.min(...f.x), Math.max(...f.x), Math.min(...f.y), Math.max(...f.y), base, top], [{ p: s, q: -1, c: -a }]);
    });
    /** @type {string[]} */
    const inFlight = [];
    H.walk(n => {
      if (!H.chain(n).includes(house) || n === stair || inRoom(n)) return;
      const p = H.place(n).map((v, i) => v - zero[i]);
      for (const part of /** @type {any[]} */ (n.parts || [])) {
        const S = solidOf(part, { at: p, turn: n.turn || 0 });
        if (S && spaces.some((/** @type {any} */ F) => prismIntersect(S, F))) inFlight.push(n.id);
      }
    });
    check('nothing of the house in a flight\'s space (over the line under its treads)' + (inFlight.length ? ': ' + [...new Set(inFlight)].join(', ') : ''), inFlight.length === 0);
    const between = (/** @type {any} */ (at('ground/wall3')).parts).flatMap((/** @type {any} */ p) => p.poly).map((/** @type {number[]} */ q) => q.map(Math.round).join());
    check('the wall between the flights, y 4750 – 7665 (to the landing): its own section, under the upper flight a trapezium, 2720 to y 6568, 2110 at the landing',
      box('ground/wall3').startsWith('6660,6780,4750,7665') && between.includes('2915,2110') && between.includes('1818,2720') && !between.includes('2915,2720'));
    check('§ 5, § 6: the roof underside at the outer face, 3864', at('roof').eave === 3864);
    check('§ 5: the floors split at the slab, 2720; the body x 0 – 13200', geometry.split === 2720 && geometry.body.join() === '0,13200');
    const band = geometry.finishes.find((/** @type {any} */ f) => f.material === 'plasterWhite');
    check('§ 8.5: the white band over the garage and the recess, x 0 – 200, h 2250 – 3060', band?.x.join() === '0,200' && band.h.join() === '2250,3060');
    const site = /** @type {HouseNode} */ (H.root), terrace = site.surfaces[0];
    const tx = terrace.rect.map((/** @type {number} */ v, /** @type {number} */ i) => v - zero[i < 2 ? 0 : 1]);
    check('§ 14: the lawn at −320; the garden terrace x 14200 – 15700, y 300 – 8800, top −20', site.lawn.h - zero[2] === -320 && tx.join() === '14200,15700,300,8800' && terrace.h - zero[2] === -20);
  }

  /* --- use case: what is drawn (house/shapes.js): cut by the openings and the roof, split between the floors --- */
  {
    /** @type {{ materials: Record<string, unknown> }} */
    const library = await (await fetch(new URL('../../library/materials.json', import.meta.url))).json();
    /** @type {string[]} */
    const unknown = [];
    let parts = 0;
    H.walk(n => { if (inRoom(/** @type {HouseNode} */ (n))) return; for (const p of /** @type {HouseNode} */ (n).parts || []) { parts++; for (const m of [p.material, p.raw, ...Object.values(p.faces || {})]) if (m && !(m in library.materials)) unknown.push(H.path(n) + ': ' + m); } });
    check('parts: every material in the library' + (unknown.length ? ': not ' + [...new Set(unknown)].slice(0, 5).join(', ') : ''), parts > 400 && unknown.length === 0);
    /** the highest and lowest h of a node's parts, in the house's axes @param {string} path */
    const hs = path => { const n = at(path), h0 = H.place(n)[2] - zero[2]; const all = (n.parts || []).flatMap(p => (p.poly || []).map(q => q[1] + h0)); return [Math.min(...all), Math.max(...all)]; };
    const garden = at('ground/blockGarden').parts || [];
    check('§ 3: the garden wall less its window (y 1550 – 7550, h 0 → 2400)', garden.length > 1 && garden.every(p => /** @type {number[][]} */ (p.poly).every(q => q[0] + 440 <= 1550 || q[0] + 440 >= 7550 || q[1] >= 2400)
      || /** @type {number[][]} */ (p.poly).every(q => q[0] + 440 <= 1550) || /** @type {number[][]} */ (p.poly).every(q => q[0] + 440 >= 7550) || /** @type {number[][]} */ (p.poly).every(q => q[1] >= 2400)));
    check('§ 6, § 13: the roof\'s ridge ≈ 8820', Math.abs(hs('roof')[1] - 8822) < 1);
    check('§ 3: the knee wall cut by the roof: 3060 up to its underside, not 9000', hs('upper/kneeLeft')[0] === 3060 && hs('upper/kneeLeft')[1] < 4300);
    const eps = (at('facade/epsLeft').parts || []).map(p => p.floor);
    check('§ 5: the EPS split at 2720, Ground below, Upper above', eps.includes('ground') && eps.includes('upper'));
    check('the roof\'s planes: their own layer', (at('roof').parts || []).every(p => p.layer === 'roofPlanes'));
    const door = at('ground/wall9/door_vestibule_1_garage_2');
    check('an inner door: its frame and its leaf, the leaf on its hinge', (door.parts || []).some(p => p.mover === 'leaf') && door.movers?.[0].id === 'leaf');
  }

  /* --- use case: Documents: the rooms as archon numbers them, their floors in m² (§ 9, § 10) --- */
  {
    /** @type {string[]} */
    const rooms = [];
    /** @type {Record<string, number>} */
    const m2 = {};
    H.walk(n => { const r = /** @type {HouseNode} */ (n); if (r.area) { rooms.push(r.id); m2[r.id] = Math.round(r.area.reduce((/** @type {number} */ s, /** @type {number[]} */ q) => s + (q[1] - q[0]) * (q[3] - q[2]), 0) / 1e4) / 100; } });
    check('rooms: archon\'s, on each floor', rooms.join() === 'vestibule_1,garage_2,room_356,bathroom_7,boiler_8,hall_1,bedroom_2,wardrobe_3,wardrobe_4,bathroom_5,bedroom_6,bedroom_7,wardrobe_8');
    check('rooms: Ground m² as § 9', m2.vestibule_1 === 5.01 && m2.garage_2 === 25.56 && m2.room_356 === 50.74 && m2.bathroom_7 === 4.83 && m2.boiler_8 === 5.43);
    check('rooms: Upper m² as § 10', m2.hall_1 === 7.26 && m2.bedroom_2 === 28.79 && m2.wardrobe_3 === 5.2 && m2.wardrobe_4 === 4.79 && m2.bathroom_5 === 8.22
      && m2.bedroom_6 === 17.43 && m2.bedroom_7 === 14.41 && m2.wardrobe_8 === 4.33);
  }

  /* --- use case: what the house tells a room of itself (room/assembly.js asks no house): its ceiling, its openings --- */
  {
    const kitchen = at('ground/room_356'), bath5 = at('upper/bathroom_5');
    check('a room\'s ceiling: the slab over the kitchen, 2720; the Attic\'s over bathroom 5, 5910 − 3060', kitchen.ceilingHeight === 2720 && bath5.ceilingHeight === 2850);
    const under = (/** @type {number} */ y) => Math.min(...bath5.slopes.map((/** @type {any} */ l) => l.a + l.s * y));
    check('a room\'s slopes: the roof\'s underside over it, its two slopes (in the room\'s axes: 42° up from the eaves)', bath5.slopes.length === 2 && Math.abs(bath5.slopes[0].s - Math.tan(42 * Math.PI / 180)) < 1e-9 && under(0) < under(1500));
    /** a room's openings, through its walls @param {any} room @returns {{ box: number[], type: string }[]} */
    const openingsOf = room => room.walls.flatMap((/** @type {any} */ w) => w.openings);
    const door = openingsOf(bath5).find(o => o.box[1] - o.box[0] === 900 && o.box[4] === 0);
    check('a room\'s walls, their openings in its axes and their types: bathroom 5\'s door (900, from its floor), the garden window of the kitchen',
      door?.type === 'door' && openingsOf(kitchen).some(o => o.box[3] - o.box[2] === 6000 && o.type === 'window'));
    /* its doorways: its part of each door, from its side to the door's line (the leaf's middle, 40 deep, flush with one face of
       the wall: 20 in from that face, not the wall's middle); the rooms on the two sides meet there */
    check('bathroom 5\'s doorway: from its side (y 3010) to the door\'s line (3110: the leaf flush with the hall\'s face, 3130)', bath5.doorways.length === 1 && bath5.doorways[0].join() === '1060,1960,3010,3110');
    const bath7 = at('ground/bathroom_7'), b7 = bath7.doorways[0], k7 = kitchen.doorways.find((/** @type {number[]} */ d) => d[0] + kitchen.offset[0] === b7[0] + bath7.offset[0]);
    check('two rooms meet at a door\'s line: bathroom 7 and the kitchen, at the same y in the house', !!b7 && !!k7 && b7[3] + bath7.offset[1] === k7[2] + kitchen.offset[1]);
    check('a room\'s walls: the sides of its floor (bathroom 5: four), an opening only on the side it is in', bath5.walls.length === 4 && bath5.walls.filter((/** @type {any} */ w) => w.openings.includes(door)).length === 1);
  }

  /* --- use case: the entrance's leaf and the window beside it: its child nodes, each drawn at its offset (the window 0 – 600
     along its wall, the leaf 600 – 1600 with its handle 140 into it; seen from outside, from the West: the window on the right) --- */
  {
    const along = (/** @type {string} */ id, /** @type {string} */ m) => {
      const n = /** @type {any} */ (H.node(`house/ground/blockEntrance/entrance_vestibule_1/${id}`)), z = H.place(n), o = H.place(/** @type {any} */ (H.node('house/ground/blockEntrance/entrance_vestibule_1')));
      return (n?.parts || []).filter((/** @type {any} */ p) => p.material === m).flatMap((/** @type {any} */ p) => p.poly.map((/** @type {number[]} */ q) => Math.round(q[0] + z[1] - o[1])));
    };
    const leaf = along('entrance_vestibule_1_leaf', 'graphite'), glass = along('entrance_vestibule_1_window', 'glass'), handle = along('entrance_vestibule_1_leaf', 'steel');
    check('the entrance: its leaf 600 – 1600, its window\'s glass under 600, its handle 725 – 755 (140 into its leaf), each on its own node', Math.min(...leaf) === 600 && Math.max(...leaf) === 1600
      && glass.length > 0 && Math.max(...glass) <= 600 && Math.min(...handle) === 725 && Math.max(...handle) === 755);
  }

  /* --- use case: the menu's places, from the model: each floor and its rooms, every one of them picked; seven with files --- */
  {
    const places = $.placesOf(/** @type {any} */ (H));
    check('the floors: the model\'s two, in order, named as the panel names them', places.map(f => f.id).join() === 'ground,upper' && places.map(f => f.name).join() === 'Ground,Upper');
    check('the rooms: 5 and 8, numbered and named as the model', places.map(f => f.rooms.length).join() === '5,8' && places[0].rooms.some(r => r.id === 'room_356' && r.number === 356 && r.name === 'Room'));
    const own = places.flatMap(f => f.rooms).filter(r => r.files.length).map(r => r.id);
    check('every room files of its own: a scene at least', own.length === 13 && places.flatMap(f => f.rooms).every(r => r.files.includes('scene')));
    check('a room with its scene only (its tiles): the garage', places.flatMap(f => f.rooms).some(r => r.id === 'garage_2' && r.files.join() === 'scene'));
  }

  /* --- use case: the house's own check (its Documents' Test): no solid of the house in another, nor in what stands in a room --- */
  {
    const [c] = $.houseChecks(H, H.root, catalog);
    check('the house: no solid in another' + (c.items.length ? ': ' + c.items.slice(0, 4).join(' | ') : ''), c.name === 'House: no solid in another' && c.items.length === 0);
  }

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
