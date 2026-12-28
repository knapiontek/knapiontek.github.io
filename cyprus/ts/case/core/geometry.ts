// ts/case/core/geometry.ts: the use cases of core/geometry, as the house, the rooms and the views
// will ask it. Each story tells what happens in the house; each line what the call gives.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/geometry.ts > ts/case/core/geometry.out
// The house's unit: 1 = 1 mm; areas shown in m².

import type {
  Box, LocalAxes, HalfPlane, Plane, Polygon, Rect, Slope, Solid, Vec2, Vec3
} from '../../api/core/geometry';
import { geometry } from '../../src/core/geometry';
import { covered, show, story, thrown, told } from '../../show';

/** a thing with a solid, named */
interface Thing { readonly name: string; readonly solid: Solid }

/* the module, each call noted: the last line says whether every operation has a story */
const geometryModule = covered(geometry);

console.log('core/geometry');

/* ================= PLACING ================= */

story('A cabinet group at the west wall, facing east', () => {
  // prototype: core/hierarchy.js:82 toRoot; app/view2d.js:133, 247; app/view3d.js:636 (put)
  /* its axes a quarter turned; its zero at the wall, 3200 along x, 1500 along y */
  const group: LocalAxes = { offset: [3200, 1500, 0], turn: 1 };
  /* its first carcass's front-left corner, in the group's own axes: 560 before the wall */
  const corner: Vec3 = [0, -560, 0];

  const inRoom = geometryModule.axes.place(group, corner);
  show('the corner in the room: 560 east of the wall', inRoom, [3760, 1500, 0]);
});

story('Back from the room into the group', () => {
  // prototype: core/hierarchy.js:84 fromRoot; app/view3d.js:445 (turned back)
  const group: LocalAxes = { offset: [3200, 1500, 0], turn: 1 };

  const back = geometryModule.axes.inverse(group);
  show('the room\'s axes in the group\'s', back, { offset: [-1500, 3200, 0], turn: 3 });
  const corner = geometryModule.axes.place(back, [3760, 1500, 0]);
  show('the corner back in the group', corner, [0, -560, 0]);
});

story('Which way a cabinet\'s front faces in the room', () => {
  // prototype: app/view3d.js:385 (a face's normal), 411 (a mover's axis) (turned)
  const group: LocalAxes = { offset: [3200, 1500, 0], turn: 1 };
  /* in the group's axes its fronts face −y */
  const front: Vec3 = [0, -1, 0];

  show('in the room: east, and not moved', geometryModule.axes.rotate(group, front), [1, 0, 0]);
});

story('The same corner in the house, in one step', () => {
  // prototype: core/hierarchy.js:82, 84 (the chain walked offset by offset)
  const room: LocalAxes = { offset: [6000, 10000, 200], turn: 0 };
  const group: LocalAxes = { offset: [3200, 1500, 0], turn: 1 };
  const corner: Vec3 = [0, -560, 0];

  const groupInHouse = geometryModule.axes.compose(room, group);
  show('the group\'s axes in the house', groupInHouse, { offset: [9200, 11500, 200], turn: 1 });
  const inHouse = geometryModule.axes.place(groupInHouse, corner);
  show('the corner in the house', inHouse, [9760, 11500, 200]);
});

story('The group\'s box (1800 along the wall, 560 deep) in the room', () => {
  // prototype: core/hierarchy.js:94 box
  const group: LocalAxes = { offset: [3200, 1500, 0], turn: 1 };
  const own: Box = { x: [0, 1800], y: [-560, 0], h: [0, 900] };

  const inRoom = geometryModule.axes.placeBox(group, own);
  show('along x: 560 now', inRoom.x, [3200, 3760]);
  show('along y: 1800 now', inRoom.y, [1500, 3300]);
});

story('A sink placed by its anchor, the middle of its rim', () => {
  // prototype: room/assembly.js:201; room/cabinets.js:497 (zeroAt)
  const anchor: Vec3 = [430, -255, 0];
  const point: Vec3 = [1200, -300, 900];

  const straight = geometryModule.axes.anchorAt(point, anchor, 0);
  show('its zero, not turned', straight.offset, [770, -45, 900]);
  show('its anchor stands at the point', geometryModule.axes.place(straight, anchor), point);

  const quarter = geometryModule.axes.anchorAt(point, anchor, 1);
  show('turned a quarter: still there', geometryModule.axes.place(quarter, anchor), point);
});

story('Two heights the same, or not', () => {
  // prototype: room/tiles.js:105, 145 (near); house/assembly.js:108; house/shapes.js:174 (< MM)
  const casingTop = 2800, nicheFloor = 2800.4, shelf = 2802;
  show('2800 and 2800.4: the same height', geometryModule.number.near(casingTop, nicheFloor), true);
  show('2800 and 2802: not', geometryModule.number.near(casingTop, shelf), false);
});

/* ================= SOLIDS ================= */

story('A wall under the roof, split between the floors', () => {
  // prototype: house/shapes.js:100 elementPrism, 119 (splitH), 120 (centreH);
  //   app/view2d.js:158, 159 (cutBy, sectionAt)
  /* the roof: 5000 over y 0, falling 0.9 mm a mm */
  const roof: Slope = { height: 5000, rise: -0.9 };
  const box: Box = { x: [0, 6000], y: [1800, 2200], h: [0, 6000] };

  const block = geometryModule.solid.of(box);
  const wall = geometryModule.solid.cut(block, [geometryModule.slope.under(roof)]);
  show('the roof over y 2000', geometryModule.slope.heightAt(roof, 2000), 3200);
  const heights = geometryModule.solid.heights(wall);
  show('the wall\'s heights: its top under the roof', heights, [0, 3380]);

  const at3200: Plane = { normal: [0, 0, 1], offset: 3200 };
  const at4000: Plane = { normal: [0, 0, 1], offset: 4000 };
  const cut3200 = geometryModule.solid.section(wall, at3200);
  const area3200 = geometryModule.region.area(cut3200) / 1e6;
  show('the plan cut at 3200, m²: y 1800 … 2000', area3200, 1.2);
  const cut4000 = geometryModule.solid.section(wall, at4000);
  show('the plan cut at 4000: over the roof', geometryModule.region.isEmpty(cut4000), true);

  const floors = geometryModule.solid.split(wall, 2800);
  show('below 2800: the ground floor\'s', geometryModule.solid.heights(floors.below), [0, 2800]);
  const upper = geometryModule.solid.heights(floors.above);
  show('above: the upper floor\'s, to the roof', upper, [2800, 3380]);
});

story('A wall less its window', () => {
  // prototype: house/shapes.js:117, 118 (subtractAll); app/view2d.js:158, 159
  const wall = geometryModule.solid.of({ x: [0, 4000], y: [0, 240], h: [0, 2600] });
  /* the window through the wall, a little past each face */
  const window = geometryModule.solid.of({ x: [1000, 2000], y: [-10, 250], h: [900, 2100] });
  const opened = geometryModule.solid.minus(wall, window);

  const through = geometryModule.solid.section(opened, { normal: [0, 0, 1], offset: 1500 });
  const under = geometryModule.solid.section(opened, { normal: [0, 0, 1], offset: 500 });
  show('the plan cut through the window, m²', geometryModule.region.area(through) / 1e6, 0.72);
  const underArea = geometryModule.region.area(under) / 1e6;
  show('the plan cut under it, m²: all of the wall', underArea, 0.96);
});

story('The window\'s outline in its wall, under the roof', () => {
  // prototype: house/shapes.js:150 (openingPrism(o).poly: the prism read inside)
  const roof: Slope = { height: 5000, rise: -0.9 };
  /* a roof window's opening, cut by the roof; seen on the gable wall's plane at x 1500 */
  const frameBox = geometryModule.solid.of({ x: [1000, 2000], y: [1800, 2600], h: [2000, 4000] });
  const opening = geometryModule.solid.cut(frameBox, [geometryModule.slope.under(roof)]);
  const gable: Plane = { normal: [1, 0, 0], offset: 1500 };

  const outline = geometryModule.solid.section(opening, gable);
  /* on it a runs along y, b up: under the roof from 3380 at y 1800 down to 2660 at y 2600 */
  const area = 800 * ((3380 - 2000) + (2660 - 2000)) / 2;
  show('its outline: a trapezium, m²', geometryModule.region.area(outline) / 1e6, area / 1e6);
});

story('Two things that must not overlap', () => {
  // prototype: room/assembly.js:267, 268 (prismIntersect, ≥ MM³); house/shapes.js:139
  const cabinet = geometryModule.solid.of({ x: [0, 600], y: [-560, 0], h: [100, 900] });
  const panel = geometryModule.solid.of({ x: [590, 610], y: [-560, 0], h: [0, 900] });
  const neighbour = geometryModule.solid.of({ x: [600, 1200], y: [-560, 0], h: [100, 900] });

  const common = geometryModule.solid.intersect(cabinet, panel);
  show('cabinet × panel: they overlap', geometryModule.solid.isEmpty(common), false);
  show('by 10 along x', geometryModule.solid.bounds(common)?.x, [590, 600]);
  const touching = geometryModule.solid.intersect(cabinet, neighbour);
  show('cabinet × its neighbour: touching only', geometryModule.solid.isEmpty(touching), true);
});

story('A gable\'s section swept along x, then turned a quarter', () => {
  // prototype: house/shapes.js:53, 100 (prism with a section); app/view2d.js:77 (solidOf)
  /* on a plane facing +x: a along y, b up */
  const facingEast: Plane = { normal: [1, 0, 0], offset: 0 };
  const section = geometryModule.region.ofPolygon([[0, 0], [400, 0], [0, 300]]);
  const gable = geometryModule.solid.sweep(facingEast, section, [0, 1000]);
  const along = geometryModule.solid.bounds(gable);
  show('along x 1000', along, { x: [0, 1000], y: [0, 400], h: [0, 300] });

  const turned = geometryModule.solid.place({ offset: [0, 0, 0], turn: 1 }, gable);
  const turnedBounds = geometryModule.solid.bounds(turned);
  show('turned: along y now', turnedBounds, { x: [-400, 0], y: [0, 1000], h: [0, 300] });
});

story('A window frame\'s piece in a wall facing west', () => {
  // prototype: house/shapes.js:191 (plane.toPrism: the wall's axes by hand)
  /* on a plane facing −x: a along −y, b up; swept 60 into the room, toward −x */
  const facingWest: Plane = { normal: [-1, 0, 0], offset: 0 };
  const jamb = geometryModule.region.ofRect({ x: [0, 1000], y: [0, 2100] });

  const piece = geometryModule.solid.sweep(facingWest, jamb, [0, 60]);
  const lies = geometryModule.solid.bounds(piece);
  show('where it lies', lies, { x: [-60, 0], y: [-1000, 0], h: [0, 2100] });
});

story('A roof slab 200 thick across: thicker upright', () => {
  // prototype: house/shapes.js:82 (ROOF_DEPTH), 89, 95, 96 slopeSlab
  /* the roof's top surface: h + 0.9 y = 5000, its normal up and out */
  const normal = geometryModule.vector.unit([0, 0.9, 1]);
  const top: Plane = { normal: normal, offset: 5000 / Math.hypot(0.9, 1) };
  const span = geometryModule.region.ofRect({ x: [-6000, 0], y: [0, 1000] });

  const slab = geometryModule.solid.sweep(top, span, [-200, 0]);
  const column = geometryModule.solid.columnAt(slab, 3000, 2000);
  const upright = 200 * Math.hypot(0.9, 1);
  show('over y 2000: under the roof at 3200', column, [[3200 - upright, 3200]]);
});

story('A wall with its window: what fills it over a point', () => {
  // prototype: core/walk.js:55, 58 groundAt; 71, 75 blockedAt (sectionAt)
  const wall = geometryModule.solid.of({ x: [0, 4000], y: [0, 240], h: [0, 2600] });
  const window = geometryModule.solid.of({ x: [1000, 2000], y: [-10, 250], h: [900, 2100] });
  const opened = geometryModule.solid.minus(wall, window);

  const beside = geometryModule.solid.columnAt(opened, 500, 100);
  show('beside the window: all of it, one piece', beside, [[0, 2600]]);
  const atWindow = geometryModule.solid.columnAt(opened, 1500, 100);
  show('at the window: under it and over it', atWindow, [[0, 900], [2100, 2600]]);
  show('outside the wall: nothing', geometryModule.solid.columnAt(opened, 500, 1000), []);
});

story('The wall with its window drawn: its surface only', () => {
  // prototype: core/surfaces.js:63, 71, 73 (a prism's faces); 83, 85, 93, 98, 101 visiblePieces
  const wall = geometryModule.solid.of({ x: [0, 4000], y: [0, 240], h: [0, 2600] });
  const window = geometryModule.solid.of({ x: [1000, 2000], y: [-10, 250], h: [900, 2100] });
  const opened = geometryModule.solid.minus(wall, window);

  const faces = geometryModule.solid.faces(opened);
  const areaOf = (face: (typeof faces)[number]): number =>
    geometryModule.region.area(geometryModule.plane.region(geometryModule.plane.of(face), face));
  const total = faces.reduce((sum, face) => sum + areaOf(face), 0);
  /* two faces less the window, its four reveals, two ends, the top and the bottom */
  const surface = 2 * (4000 * 2600 - 1000 * 1200) + 2 * 240 * (1200 + 1000) + 2 * 240 * 2600
    + 2 * 4000 * 240;
  show('its surface, m²: no faces between its pieces', total / 1e6, surface / 1e6);
});

/* ================= TILES ================= */

story('Tiles on a wall facing south, under the roof', () => {
  // prototype: room/tiles.js:109 roof (a wall along x); room/assembly.js:67 (under, pointOf)
  const roof: Slope = { height: 5000, rise: -0.9 };
  /* the wall along x at y 2000; on it a runs along x, b up */
  const wall: Plane = { normal: [0, -1, 0], offset: -2000 };
  const onIt = geometryModule.plane.project(wall, [500, 2000, 1200]);
  show('a point of the wall on it', onIt, [500, 1200]);
  show('and back', geometryModule.plane.unproject(wall, [500, 1200]), [500, 2000, 1200]);

  const field = geometryModule.region.ofRect({ x: [0, 3000], y: [0, 6000] });
  const roofOnWall = geometryModule.plane.cut(wall, geometryModule.slope.under(roof));
  const tiled = geometryModule.region.clip(field, [roofOnWall]);
  show('the field under the roof, m²: 3 × 3.2', geometryModule.region.area(tiled) / 1e6, 9.6);
});

story('Tiles on a gable wall: the roof falls along it', () => {
  // prototype: room/tiles.js:109 roof (a wall along y, by hand); room/tiles.js:50 (under)
  const roof: Slope = { height: 5000, rise: -0.9 };
  /* the wall along y at x 0, facing east; on it a runs along y */
  const wall: Plane = { normal: [1, 0, 0], offset: 0 };

  const field = geometryModule.region.ofRect({ x: [1800, 2200], y: [0, 6000] });
  const roofOnWall = geometryModule.plane.cut(wall, geometryModule.slope.under(roof));
  const tiled = geometryModule.region.clip(field, [roofOnWall]);
  show('a trapezium, m²', geometryModule.region.area(tiled) / 1e6, 1.28);
});

story('A tile field less a window: still rectangles, to lay tiles on', () => {
  // prototype: room/tiles.js:113, 145, 154 (rectsMinus)
  const field: Rect = { x: [0, 3000], y: [0, 2600] };
  const window: Rect = { x: [1000, 2000], y: [900, 2100] };

  const rest = geometryModule.rect.minus([field], [window]);
  const areaOf = (rect: Rect): number => (rect.x[1] - rect.x[0]) * (rect.y[1] - rect.y[0]);
  const area = rest.reduce((sum, rect) => sum + areaOf(rect), 0);
  show('its rectangles', rest.length, 4);
  show('their area, m²: 7.8 less 1.2', area / 1e6, 6.6);
});

story('A tile lying over a face\'s edge: the part on the face', () => {
  // prototype: app/view3d.js:472, 474, 476, 479 (ccw, intersect2, minus2)
  const face = geometryModule.region.ofRect({ x: [0, 1000], y: [0, 600] });
  const tile = geometryModule.region.ofRect({ x: [900, 1500], y: [0, 300] });

  const on = geometryModule.region.intersect(face, tile);
  const off = geometryModule.region.minus(tile, face);
  show('on the face, m²: 0.1 × 0.3', geometryModule.region.area(on) / 1e6, 0.03);
  show('past its edge, m²: 0.5 × 0.3', geometryModule.region.area(off) / 1e6, 0.15);
});

/* ================= WHAT IS SEEN ================= */

story('Two carcass sides back to back: what is seen of the first', () => {
  // prototype: core/surfaces.js:85, 91, 93, 96, 98, 101 visiblePieces
  const first = geometryModule.solid.of({ x: [0, 18], y: [-560, 0], h: [100, 820] });
  const second = geometryModule.solid.of({ x: [18, 36], y: [-560, 0], h: [100, 500] });
  show('a board has six faces', geometryModule.solid.faces(first).length, 6);

  const toward = geometryModule.solid.faces(first).find(face => face.normal[0] > 0.5);
  const against = geometryModule.solid.faces(second).find(face => face.normal[0] < -0.5);
  if (!toward || !against) return show('the two faces', 'not found', 'found');

  const plane = geometryModule.plane.of(toward);
  show('the first\'s face: on x = 18', plane, { normal: [1, 0, 0], offset: 18 });
  const towardRegion = geometryModule.plane.region(plane, toward);
  const againstRegion = geometryModule.plane.region(plane, against);
  const seen = geometryModule.region.minus(towardRegion, againstRegion);
  show('seen of it, mm²: 560 × 320 over the second', geometryModule.region.area(seen), 179_200);
});

/* ================= FIGURES ================= */

story('A room of two rectangles: its area, its walls', () => {
  // prototype: house/assembly.js:105 (outlineOf); core/plan.js:88 (rectArea)
  const big = geometryModule.region.ofRect({ x: [0, 4000], y: [0, 3000] });
  const small = geometryModule.region.ofRect({ x: [4000, 6000], y: [0, 2000] });
  const room = geometryModule.region.union(big, small);
  show('its area, m²: 12 + 4', geometryModule.region.area(room) / 1e6, 16);

  const walls = geometryModule.region.outline(room);
  const lengthOf = ([from, to]: readonly [Vec2, Vec2]): number =>
    Math.hypot(to[0] - from[0], to[1] - from[1]);
  const total = walls.reduce((sum, wall) => sum + lengthOf(wall), 0);
  show('its walls: six sides, each whole', walls.length, 6);
  show('round it, mm', total, 18_000);
  const south = walls.find(([from, to]) => from[1] === 0 && to[1] === 0);
  show('the south wall: one, west to east, the room on its left', south, [[0, 0], [6000, 0]]);
});

story('A room\'s name in its largest piece', () => {
  // prototype: core/plan.js:87 (the largest rectangle); app/view2d.js:173 (P.cut: polygons drawn)
  const big = geometryModule.region.ofRect({ x: [0, 4000], y: [0, 3000] });
  const small = geometryModule.region.ofRect({ x: [4000, 6000], y: [0, 2000] });
  const polygons = geometryModule.region.polygons(geometryModule.region.union(big, small));

  const areaOf = (polygon: Polygon): number =>
    geometryModule.region.area(geometryModule.region.ofPolygon(polygon));
  const areas = polygons.map(polygon => areaOf(polygon) / 1e6);
  show('its pieces to draw, m²', areas, [12, 4]);
});

story('A worktop of two boards, drawn as one', () => {
  // prototype: core/plan.js:66 (outline: the pieces of a figure)
  const left = geometryModule.region.ofRect({ x: [0, 600], y: [0, 600] });
  const right = geometryModule.region.ofRect({ x: [600, 1800], y: [0, 600] });

  const lines = geometryModule.region.outline(geometryModule.region.union(left, right));
  const joint = lines.some(([from, to]) => from[0] === 600 && to[0] === 600);
  show('its outline: four sides', lines.length, 4);
  show('a line at the joint', joint, false);
});

story('A window\'s frame: its outline less what is inside it', () => {
  // prototype: house/shapes.js:173, 175 frameInner (clipHalf, leftOf); 191 (minus2)
  const outline: Polygon = [[0, 0], [1000, 0], [1000, 1200], [0, 1200]];
  const inner = geometryModule.region.inset(outline, 60);
  const frame = geometryModule.region.minus(geometryModule.region.ofPolygon(outline), inner);
  show('inside the frame, m²: 0.88 × 1.08', geometryModule.region.area(inner) / 1e6, 0.9504);
  show('the frame, m²', geometryModule.region.area(frame) / 1e6, 1.2 - 0.9504);
});

story('A strip of a wall: what lies between two lines', () => {
  // prototype: house/shapes.js:25 stripOf, 27 bandOf (clipHalf)
  const wall = geometryModule.region.ofRect({ x: [0, 4000], y: [0, 2600] });
  /* the plinth's band: from 0 to 300 up */
  const below300: HalfPlane = { normal: [0, 1], offset: 300 };
  const above0: HalfPlane = { normal: [0, -1], offset: 0 };
  const strip: readonly HalfPlane[] = [below300, above0];
  const band = geometryModule.region.clip(wall, strip);
  show('the band, m²: 4 × 0.3', geometryModule.region.area(band) / 1e6, 1.2);
});

story('A section from the data, either way round', () => {
  // prototype: house/shapes.js:53 (ccw(n.poly): the model's polygon put counter-clockwise)
  const clockwise: Polygon = [[0, 0], [0, 300], [400, 0]];
  const section = geometryModule.region.ofPolygon(clockwise);
  show('taken, m²: 0.4 × 0.3 / 2', geometryModule.region.area(section) / 1e6, 0.06);
});

/* ================= VECTORS ================= */

story('A face\'s normal from its corners', () => {
  // prototype: app/view3d.js:66 (cross3, dot3, sub3); core/surfaces.js:81 planeBasis;
  //   core/surfaces.js:126, 130, 131, 132 (a point on an edge); 53 (welded within MM)
  const corner: Vec3 = [0, 0, 0];
  const along: Vec3 = [3000, 0, 0];
  const up: Vec3 = [0, 0, 2600];

  const alongEdge = geometryModule.vector.subtract(along, corner);
  const upEdge = geometryModule.vector.subtract(up, corner);
  const normal = geometryModule.vector.unit(geometryModule.vector.cross(alongEdge, upEdge));
  show('the normal of a wall along x, from its corners: −y', normal, [0, -1, 0]);
  show('square to its edges', geometryModule.vector.dot(normal, alongEdge), 0);

  const middle = geometryModule.vector.scale(geometryModule.vector.add(along, up), 0.5);
  show('its middle', middle, [1500, 0, 1300]);
  const nearIt = geometryModule.vector.near(middle, [1500, 0.4, 1300]);
  show('a point 0.4 mm off it is the same point', nearIt, true);
  show('2 mm off it is not', geometryModule.vector.near(middle, [1500, 2, 1300]), false);
});

/* ================= NOTHING, AND WHAT IS WRONG ================= */

story('Two things apart have nothing in common', () => {
  // prototype: room/assembly.js:267 (prismIntersect: null when apart)
  const one = geometryModule.solid.of({ x: [0, 600], y: [0, 600], h: [0, 900] });
  const other = geometryModule.solid.of({ x: [2000, 2600], y: [0, 600], h: [0, 900] });

  const nothing = geometryModule.solid.intersect(one, other);
  show('nothing', geometryModule.solid.isEmpty(nothing), true);
  const cut = geometryModule.solid.section(nothing, { normal: [0, 0, 1], offset: 100 });
  show('its plan cut: nothing', geometryModule.region.isEmpty(cut), true);
  show('its bounds', geometryModule.solid.bounds(nothing), undefined);
  show('a thing is not nothing', geometryModule.solid.isEmpty(one), false);
});

story('Things whose solids overlap: 1 or more each way, the pairs that count', () => {
  // prototype: room/assembly.js:247 (meetings: boxes first, then the solids)
  const thing = (name: string, x0: number, x1: number): Thing => ({ name,
    solid: geometryModule.solid.of({ x: [x0, x1], y: [0, 100], h: [0, 100] }) });
  const a = thing('a', 0, 100);
  const b = thing('b', 99, 200);
  const c = thing('c', 200, 300);
  const d = thing('d', 0, 300);
  const named = (pairs: readonly (readonly [Thing, Thing])[]): readonly string[] =>
    pairs.map(([first, second]) => `${first.name} × ${second.name}`);
  show('overlapping by 1, touching: the first pair only',
    named(geometryModule.solid.overlaps([a, b, c], each => each.solid, () => true)), ['a × b']);
  show('each pair in their order', named(geometryModule.solid.overlaps([a, b, d],
    each => each.solid, () => true)), ['a × b', 'a × d', 'b × d']);
  show('a pair that does not count: not measured', named(geometryModule.solid.overlaps([a, b, d],
    each => each.solid, (first, second) => first !== a && second !== a)), ['b × d']);
});

story('What is wrong throws', () => {
  // prototype: none (a wrong input there gives a wrong drawing, nothing says so)
  const concave: Polygon = [[0, 0], [100, 0], [100, 100], [50, 10], [0, 100]];
  const upsideDown: Box = { x: [10, 0], y: [0, 1], h: [0, 1] };
  show('a concave polygon', thrown(() => geometryModule.region.ofPolygon(concave)), 'throws');
  show('a range upside down', thrown(() => geometryModule.solid.of(upsideDown)), 'throws');
  show('the direction of no vector', thrown(() => geometryModule.vector.unit([0, 0, 0])), 'throws');
});

told();
