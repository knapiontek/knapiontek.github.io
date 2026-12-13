// ts/test/core/geometry.ts: the use cases of core/geometry, as the house, the rooms and the views
// will ask it. Each story tells what happens in the house; each line what the call gives.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/test/core/geometry.ts > ts/test/core/geometry.txt
// The house's unit: 1 = 1 mm; areas shown in m².

import type { Box, Frame, Plane, Poly, Rect, Slope, Vec3 } from '../../api/core/geometry';
import { geometry } from '../../src/core/geometry';
import { covered, show, story, thrown, told } from '../show';

/* the module, each call noted: the last line says whether every operation has a story */
const G = covered(geometry);

console.log('core/geometry');

/* ================= PLACING ================= */

story('A cabinet group at the west wall, facing east', () => {
  // prototype: core/hierarchy.js:82 toRoot; app/view2d.js:133, 247; app/view3d.js:636 (put)
  /* its axes a quarter turned; its zero at the wall, 3200 along x, 1500 along y */
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };
  /* its first carcass's front-left corner, in the group's own axes: 560 before the wall */
  const corner: Vec3 = [0, -560, 0];

  const inRoom = G.frame.place(group, corner);
  show('the corner in the room: 560 east of the wall', inRoom, [3760, 1500, 0]);
});

story('Back from the room into the group', () => {
  // prototype: core/hierarchy.js:84 fromRoot; app/view3d.js:445 (turned back)
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };

  const back = G.frame.inverse(group);
  show('the room\'s axes in the group\'s', back, { at: [-1500, 3200, 0], turn: 3 });
  show('the corner back in the group', G.frame.place(back, [3760, 1500, 0]), [0, -560, 0]);
});

story('Which way a cabinet\'s front faces in the room', () => {
  // prototype: app/view3d.js:385 (a face's normal), 411 (a mover's axis) (turned)
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };
  /* in the group's axes its fronts face −y */
  const front: Vec3 = [0, -1, 0];

  show('in the room: east, and not moved', G.frame.rotate(group, front), [1, 0, 0]);
});

story('The same corner in the house, in one step', () => {
  // prototype: core/hierarchy.js:82, 84 (the chain walked offset by offset)
  const room: Frame = { at: [6000, 10000, 200], turn: 0 };
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };
  const corner: Vec3 = [0, -560, 0];

  const groupInHouse = G.frame.compose(room, group);
  show('the group\'s frame in the house', groupInHouse, { at: [9200, 11500, 200], turn: 1 });
  show('the corner in the house', G.frame.place(groupInHouse, corner), [9760, 11500, 200]);
});

story('The group\'s box (1800 along the wall, 560 deep) in the room', () => {
  // prototype: core/hierarchy.js:94 box
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };
  const own: Box = { x: [0, 1800], y: [-560, 0], h: [0, 900] };

  const inRoom = G.frame.box(group, own);
  show('along x: 560 now', inRoom.x, [3200, 3760]);
  show('along y: 1800 now', inRoom.y, [1500, 3300]);
});

story('A sink placed by its anchor, the middle of its rim', () => {
  // prototype: room/assembly.js:201; room/cabinets.js:497 (zeroAt)
  const anchor: Vec3 = [430, -255, 0];
  const point: Vec3 = [1200, -300, 900];

  const straight = G.frame.anchorAt(point, anchor, 0);
  show('its zero, not turned', straight.at, [770, -45, 900]);
  show('its anchor stands at the point', G.frame.place(straight, anchor), point);

  const quarter = G.frame.anchorAt(point, anchor, 1);
  show('turned a quarter: still there', G.frame.place(quarter, anchor), point);
});

story('Two heights the same, or not', () => {
  // prototype: room/tiles.js:105, 145 (near); house/assembly.js:108; house/shapes.js:174 (< MM)
  const casingTop = 2800, nicheFloor = 2800.4, shelf = 2802;
  show('2800 and 2800.4: the same height', G.num.near(casingTop, nicheFloor), true);
  show('2800 and 2802: not', G.num.near(casingTop, shelf), false);
});

/* ================= SOLIDS ================= */

story('A wall under the roof, split between the floors', () => {
  // prototype: house/shapes.js:100 elementPrism, 119 (splitH), 120 (centreH);
  //   app/view2d.js:158, 159 (cutBy, sectionAt)
  /* the roof: 5000 over y 0, falling 0.9 mm a mm */
  const roof: Slope = { a: 5000, s: -0.9 };
  const box: Box = { x: [0, 6000], y: [1800, 2200], h: [0, 6000] };

  const wall = G.solid.cut(G.solid.of(box), [G.slope.under(roof)]);
  show('the roof over y 2000', G.slope.heightAt(roof, 2000), 3200);
  show('the wall\'s heights: its top under the roof', G.solid.heights(wall), [0, 3380]);

  const at3200: Plane = { n: [0, 0, 1], d: 3200 };
  const at4000: Plane = { n: [0, 0, 1], d: 4000 };
  const cut3200 = G.solid.section(wall, at3200);
  show('the plan cut at 3200, m²: y 1800 … 2000', G.region.area(cut3200) / 1e6, 1.2);
  show('the plan cut at 4000: over the roof', G.region.empty(G.solid.section(wall, at4000)), true);

  const floors = G.solid.split(wall, 2800);
  show('below 2800: the ground floor\'s', G.solid.heights(floors.below), [0, 2800]);
  show('above: the upper floor\'s, to the roof', G.solid.heights(floors.above), [2800, 3380]);
});

story('A wall less its window', () => {
  // prototype: house/shapes.js:117, 118 (subtractAll); app/view2d.js:158, 159
  const wall = G.solid.of({ x: [0, 4000], y: [0, 240], h: [0, 2600] });
  /* the window through the wall, a little past each face */
  const window = G.solid.of({ x: [1000, 2000], y: [-10, 250], h: [900, 2100] });
  const opened = G.solid.minus(wall, window);

  const through = G.solid.section(opened, { n: [0, 0, 1], d: 1500 });
  const under = G.solid.section(opened, { n: [0, 0, 1], d: 500 });
  show('the plan cut through the window, m²', G.region.area(through) / 1e6, 0.72);
  show('the plan cut under it, m²: all of the wall', G.region.area(under) / 1e6, 0.96);
});

story('The window\'s outline in its wall, under the roof', () => {
  // prototype: house/shapes.js:150 (openingPrism(o).poly: the prism read inside)
  const roof: Slope = { a: 5000, s: -0.9 };
  /* a roof window's opening, cut by the roof; seen on the gable wall's plane at x 1500 */
  const opening = G.solid.cut(G.solid.of({ x: [1000, 2000], y: [1800, 2600], h: [2000, 4000] }), [
    G.slope.under(roof)
  ]);
  const gable: Plane = { n: [1, 0, 0], d: 1500 };

  const outline = G.solid.section(opening, gable);
  /* on it a runs along y, b up: under the roof from 3380 at y 1800 down to 2660 at y 2600 */
  const area = 800 * ((3380 - 2000) + (2660 - 2000)) / 2;
  show('its outline: a trapezium, m²', G.region.area(outline) / 1e6, area / 1e6);
});

story('Two things that must not overlap', () => {
  // prototype: room/assembly.js:267, 268 (prismIntersect, ≥ MM³); house/shapes.js:139
  const cabinet = G.solid.of({ x: [0, 600], y: [-560, 0], h: [100, 900] });
  const panel = G.solid.of({ x: [590, 610], y: [-560, 0], h: [0, 900] });
  const neighbour = G.solid.of({ x: [600, 1200], y: [-560, 0], h: [100, 900] });

  const common = G.solid.intersect(cabinet, panel);
  show('cabinet × panel: they overlap', G.solid.empty(common), false);
  show('by 10 along x', G.solid.bounds(common)?.x, [590, 600]);
  const touching = G.solid.intersect(cabinet, neighbour);
  show('cabinet × its neighbour: touching only', G.solid.empty(touching), true);
});

story('A gable\'s section swept along x, then turned a quarter', () => {
  // prototype: house/shapes.js:53, 100 (prism with a section); app/view2d.js:77 (solidOf)
  /* on a plane facing +x: a along y, b up */
  const facingEast: Plane = { n: [1, 0, 0], d: 0 };
  const section = G.region.polygon([[0, 0], [400, 0], [0, 300]]);
  const gable = G.solid.sweep(facingEast, section, [0, 1000]);
  show('along x 1000', G.solid.bounds(gable), { x: [0, 1000], y: [0, 400], h: [0, 300] });

  const turned = G.solid.place({ at: [0, 0, 0], turn: 1 }, gable);
  show('turned: along y now', G.solid.bounds(turned), { x: [-400, 0], y: [0, 1000], h: [0, 300] });
});

story('A window frame\'s piece in a wall facing west', () => {
  // prototype: house/shapes.js:191 (plane.toPrism: the wall's axes by hand)
  /* on a plane facing −x: a along −y, b up; swept 60 into the room, toward −x */
  const facingWest: Plane = { n: [-1, 0, 0], d: 0 };
  const jamb = G.region.of({ a: [0, 1000], b: [0, 2100] });

  const piece = G.solid.sweep(facingWest, jamb, [0, 60]);
  show('where it lies', G.solid.bounds(piece), { x: [-60, 0], y: [-1000, 0], h: [0, 2100] });
});

story('A roof slab 200 thick across: thicker upright', () => {
  // prototype: house/shapes.js:82 (ROOF_DEPTH), 89, 95, 96 slopeSlab
  /* the roof's top surface: h + 0.9 y = 5000, its normal up and out */
  const n = G.vec.unit([0, 0.9, 1]);
  const top: Plane = { n, d: 5000 / Math.hypot(0.9, 1) };
  const span = G.region.of({ a: [-6000, 0], b: [0, 1000] });

  const slab = G.solid.sweep(top, span, [-200, 0]);
  const column = G.solid.columnAt(slab, 3000, 2000);
  const upright = 200 * Math.hypot(0.9, 1);
  show('over y 2000: under the roof at 3200', column, [[3200 - upright, 3200]]);
});

story('A wall with its window: what fills it over a point', () => {
  // prototype: core/walk.js:55, 58 groundAt; 71, 75 blockedAt (sectionAt)
  const wall = G.solid.of({ x: [0, 4000], y: [0, 240], h: [0, 2600] });
  const window = G.solid.of({ x: [1000, 2000], y: [-10, 250], h: [900, 2100] });
  const opened = G.solid.minus(wall, window);

  show('beside the window: all of it, one piece', G.solid.columnAt(opened, 500, 100), [[0, 2600]]);
  const atWindow = G.solid.columnAt(opened, 1500, 100);
  show('at the window: under it and over it', atWindow, [[0, 900], [2100, 2600]]);
  show('outside the wall: nothing', G.solid.columnAt(opened, 500, 1000), []);
});

story('The wall with its window drawn: its surface only', () => {
  // prototype: core/surfaces.js:63, 71, 73 (a prism's faces); 83, 85, 93, 98, 101 visiblePieces
  const wall = G.solid.of({ x: [0, 4000], y: [0, 240], h: [0, 2600] });
  const window = G.solid.of({ x: [1000, 2000], y: [-10, 250], h: [900, 2100] });
  const opened = G.solid.minus(wall, window);

  const faces = G.solid.faces(opened);
  const areaOf = (f: (typeof faces)[number]): number =>
    G.region.area(G.plane.figure(G.plane.of(f), f));
  const total = faces.reduce((sum, f) => sum + areaOf(f), 0);
  /* two faces less the window, its four reveals, two ends, the top and the bottom */
  const surface = 2 * (4000 * 2600 - 1000 * 1200) + 2 * 240 * (1200 + 1000) + 2 * 240 * 2600
    + 2 * 4000 * 240;
  show('its surface, m²: no faces between its pieces', total / 1e6, surface / 1e6);
});

/* ================= TILES ================= */

story('Tiles on a wall facing south, under the roof', () => {
  // prototype: room/tiles.js:109 roof (a wall along x); room/assembly.js:67 (under, pointOf)
  const roof: Slope = { a: 5000, s: -0.9 };
  /* the wall along x at y 2000; on it a runs along x, b up */
  const wall: Plane = { n: [0, -1, 0], d: -2000 };
  show('a point of the wall on it', G.plane.to2(wall, [500, 2000, 1200]), [500, 1200]);
  show('and back', G.plane.to3(wall, [500, 1200]), [500, 2000, 1200]);

  const field = G.region.of({ a: [0, 3000], b: [0, 6000] });
  const roofOnWall = G.plane.cut(wall, G.slope.under(roof));
  const tiled = G.region.clip(field, [roofOnWall]);
  show('the field under the roof, m²: 3 × 3.2', G.region.area(tiled) / 1e6, 9.6);
});

story('Tiles on a gable wall: the roof falls along it', () => {
  // prototype: room/tiles.js:109 roof (a wall along y, by hand); room/tiles.js:50 (under)
  const roof: Slope = { a: 5000, s: -0.9 };
  /* the wall along y at x 0, facing east; on it a runs along y */
  const wall: Plane = { n: [1, 0, 0], d: 0 };

  const field = G.region.of({ a: [1800, 2200], b: [0, 6000] });
  const roofOnWall = G.plane.cut(wall, G.slope.under(roof));
  const tiled = G.region.clip(field, [roofOnWall]);
  show('a trapezium, m²', G.region.area(tiled) / 1e6, 1.28);
});

story('A tile field less a window: still rectangles, to lay tiles on', () => {
  // prototype: room/tiles.js:113, 145, 154 (rectsMinus)
  const field: Rect = { a: [0, 3000], b: [0, 2600] };
  const window: Rect = { a: [1000, 2000], b: [900, 2100] };

  const rest = G.rect.minus([field], [window]);
  const area = rest.reduce((s, r) => s + (r.a[1] - r.a[0]) * (r.b[1] - r.b[0]), 0);
  show('its rectangles', rest.length, 4);
  show('their area, m²: 7.8 less 1.2', area / 1e6, 6.6);
});

story('A tile lying over a face\'s edge: the part on the face', () => {
  // prototype: app/view3d.js:472, 474, 476, 479 (ccw, intersect2, minus2)
  const face = G.region.of({ a: [0, 1000], b: [0, 600] });
  const tile = G.region.of({ a: [900, 1500], b: [0, 300] });

  const on = G.region.intersect(face, tile);
  const off = G.region.minus(tile, face);
  show('on the face, m²: 0.1 × 0.3', G.region.area(on) / 1e6, 0.03);
  show('past its edge, m²: 0.5 × 0.3', G.region.area(off) / 1e6, 0.15);
});

/* ================= WHAT IS SEEN ================= */

story('Two carcass sides back to back: what is seen of the first', () => {
  // prototype: core/surfaces.js:85, 91, 93, 96, 98, 101 visiblePieces
  const first = G.solid.of({ x: [0, 18], y: [-560, 0], h: [100, 820] });
  const second = G.solid.of({ x: [18, 36], y: [-560, 0], h: [100, 500] });
  show('a board has six faces', G.solid.faces(first).length, 6);

  const toward = G.solid.faces(first).find(f => f.n[0] > 0.5);
  const against = G.solid.faces(second).find(f => f.n[0] < -0.5);
  if (!toward || !against) return show('the two faces', 'not found', 'found');

  const plane = G.plane.of(toward);
  show('the first\'s face: on x = 18', plane, { n: [1, 0, 0], d: 18 });
  const seen = G.region.minus(G.plane.figure(plane, toward), G.plane.figure(plane, against));
  show('seen of it, mm²: 560 × 320 over the second', G.region.area(seen), 179_200);
});

/* ================= FIGURES ================= */

story('A room of two rectangles: its area, its walls', () => {
  // prototype: house/assembly.js:105 (outlineOf); core/plan.js:88 (rectArea)
  const big = G.region.of({ a: [0, 4000], b: [0, 3000] });
  const small = G.region.of({ a: [4000, 6000], b: [0, 2000] });
  const room = G.region.union(big, small);
  show('its area, m²: 12 + 4', G.region.area(room) / 1e6, 16);

  const walls = G.region.outline(room);
  const total = walls.reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[1] - p[1]), 0);
  show('its walls: six sides, each whole', walls.length, 6);
  show('round it, mm', total, 18_000);
  const south = walls.find(([p, q]) => p[1] === 0 && q[1] === 0);
  show('the south wall: one, west to east, the room on its left', south, [[0, 0], [6000, 0]]);
});

story('A room\'s name in its largest piece', () => {
  // prototype: core/plan.js:87 (the largest rectangle); app/view2d.js:173 (P.cut: polygons drawn)
  const big = G.region.of({ a: [0, 4000], b: [0, 3000] });
  const small = G.region.of({ a: [4000, 6000], b: [0, 2000] });
  const polys = G.region.polys(G.region.union(big, small));

  const areas = polys.map(P => G.region.area(G.region.polygon(P)) / 1e6);
  show('its pieces to draw, m²', areas, [12, 4]);
});

story('A worktop of two boards, drawn as one', () => {
  // prototype: core/plan.js:66 (outline: the pieces of a figure)
  const left = G.region.of({ a: [0, 600], b: [0, 600] });
  const right = G.region.of({ a: [600, 1800], b: [0, 600] });

  const lines = G.region.outline(G.region.union(left, right));
  const joint = lines.some(([p, q]) => p[0] === 600 && q[0] === 600);
  show('its outline: four sides', lines.length, 4);
  show('a line at the joint', joint, false);
});

story('A window\'s frame: its outline less what is inside it', () => {
  // prototype: house/shapes.js:173, 175 frameInner (clipHalf, leftOf); 191 (minus2)
  const outline: Poly = [[0, 0], [1000, 0], [1000, 1200], [0, 1200]];
  const inner = G.region.inset(outline, 60);
  const frame = G.region.minus(G.region.polygon(outline), inner);
  show('inside the frame, m²: 0.88 × 1.08', G.region.area(inner) / 1e6, 0.9504);
  show('the frame, m²', G.region.area(frame) / 1e6, 1.2 - 0.9504);
});

story('A strip of a wall: what lies between two lines', () => {
  // prototype: house/shapes.js:25 stripOf, 27 bandOf (clipHalf)
  const wall = G.region.of({ a: [0, 4000], b: [0, 2600] });
  /* the plinth's band: from 0 to 300 up */
  const band = G.region.clip(wall, [{ n: [0, 1], c: 300 }, { n: [0, -1], c: 0 }]);
  show('the band, m²: 4 × 0.3', G.region.area(band) / 1e6, 1.2);
});

story('A section from the data, either way round', () => {
  // prototype: house/shapes.js:53 (ccw(n.poly): the model's polygon put counter-clockwise)
  const clockwise: Poly = [[0, 0], [0, 300], [400, 0]];
  const section = G.region.polygon(clockwise);
  show('taken, m²: 0.4 × 0.3 / 2', G.region.area(section) / 1e6, 0.06);
});

/* ================= VECTORS ================= */

story('A face\'s normal from its corners', () => {
  // prototype: app/view3d.js:66 (cross3, dot3, sub3); core/surfaces.js:81 planeBasis;
  //   core/surfaces.js:126, 130, 131, 132 (a point on an edge); 53 (welded within MM)
  const corner: Vec3 = [0, 0, 0];
  const along: Vec3 = [3000, 0, 0];
  const up: Vec3 = [0, 0, 2600];

  const e1 = G.vec.sub(along, corner), e2 = G.vec.sub(up, corner);
  const normal = G.vec.unit(G.vec.cross(e1, e2));
  show('the normal of a wall along x, from its corners: −y', normal, [0, -1, 0]);
  show('square to its edges', G.vec.dot(normal, e1), 0);

  const middle = G.vec.scale(G.vec.add(along, up), 0.5);
  show('its middle', middle, [1500, 0, 1300]);
  show('a point 0.4 mm off it is the same point', G.vec.near(middle, [1500, 0.4, 1300]), true);
  show('2 mm off it is not', G.vec.near(middle, [1500, 2, 1300]), false);
});

/* ================= NOTHING, AND WHAT IS WRONG ================= */

story('Two things apart have nothing in common', () => {
  // prototype: room/assembly.js:267 (prismIntersect: null when apart)
  const one = G.solid.of({ x: [0, 600], y: [0, 600], h: [0, 900] });
  const other = G.solid.of({ x: [2000, 2600], y: [0, 600], h: [0, 900] });

  const nothing = G.solid.intersect(one, other);
  show('nothing', G.solid.empty(nothing), true);
  const cut = G.solid.section(nothing, { n: [0, 0, 1], d: 100 });
  show('its plan cut: nothing', G.region.empty(cut), true);
  show('its bounds', G.solid.bounds(nothing), undefined);
  show('a thing is not nothing', G.solid.empty(one), false);
});

story('What is wrong throws', () => {
  // prototype: none (a wrong input there gives a wrong drawing, nothing says so)
  const concave: Poly = [[0, 0], [100, 0], [100, 100], [50, 10], [0, 100]];
  const upsideDown: Box = { x: [10, 0], y: [0, 1], h: [0, 1] };
  show('a concave polygon', thrown(() => G.region.polygon(concave)), 'throws');
  show('a range upside down', thrown(() => G.solid.of(upsideDown)), 'throws');
  show('the direction of no vector', thrown(() => G.vec.unit([0, 0, 0])), 'throws');
});

told();
