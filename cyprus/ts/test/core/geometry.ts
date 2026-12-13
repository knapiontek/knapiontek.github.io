// ts/test/core/geometry.ts: the use cases of core/geometry, as the house, the rooms and the views
// will ask it. Each story tells what happens in the house; each line what the call gives.
// Run: npx tsx ts/test/core/geometry.ts > ts/test/core/geometry.txt
// The house's unit: 1 = 1 mm; areas shown in m², volumes in m³.

import type { Box, Face, Frame, Plane, Poly, Rect, Slope, Vec3 } from '../../api/core/geometry';
import { geometry } from '../../src/core/geometry';
import { covered, show, story, thrown, told } from '../show';

/* the module, each call noted: the last line says whether every operation has a story */
const G = covered(geometry);

console.log('core/geometry');

/* ================= PLACING ================= */

story('A cabinet group at the east wall, facing West', () => {
  // prototype: core/hierarchy.js toRoot, fromRoot; app/view2d.js circle, doorsOf; app/view3d.js
  //   lamp, moverKey
  /* its axes a quarter turned; its zero at the wall, 3200 along x, 1500 along y */
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };
  /* its first carcass's front-left corner, in the group's own axes: 560 before the wall */
  const corner: Vec3 = [0, -560, 0];

  const inRoom = G.frame.place(group, corner);
  show('the corner in the room', inRoom, [3760, 1500, 0]);

  const back = G.frame.unplace(group, inRoom);
  show('and back in the group', back, corner);
});

story('The same corner in the house, in one step', () => {
  // prototype: core/hierarchy.js toRoot, fromRoot (a loop up the chain)
  const room: Frame = { at: [6000, 10000, 200], turn: 0 };
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };
  const corner: Vec3 = [0, -560, 0];

  const groupInHouse = G.frame.compose(room, group);
  show('the group\'s frame in the house', groupInHouse, { at: [9200, 11500, 200], turn: 1 });
  show('the corner in the house', G.frame.place(groupInHouse, corner), [9760, 11500, 200]);
});

story('The group\'s box (1800 along the wall, 560 deep) in the room', () => {
  // prototype: core/hierarchy.js box
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };
  const own: Box = { x: [0, 1800], y: [-560, 0], h: [0, 900] };

  const inRoom = G.frame.box(group, own);
  show('along x: 560 now', inRoom.x, [3200, 3760]);
  show('along y: 1800 now', inRoom.y, [1500, 3300]);
});

story('A sink placed by its anchor, the middle of its rim', () => {
  // prototype: room/assembly.js assembleRoom; room/cabinets.js product (zeroAt)
  const anchor: Vec3 = [430, -255, 0];
  const point: Vec3 = [1200, -300, 900];

  const straight = G.frame.anchorAt(point, anchor, 0);
  show('its zero, not turned', straight.at, [770, -45, 900]);
  show('its anchor stands at the point', G.frame.place(straight, anchor), point);

  const quarter = G.frame.anchorAt(point, anchor, 1);
  show('turned a quarter: still there', G.frame.place(quarter, anchor), point);
});

/* ================= SOLIDS ================= */

story('A wall under the roof, split between the floors', () => {
  // prototype: house/shapes.js elementPrism, applyFinish (prism, lineUnder, splitH); app/view2d.js
  //   planChains (cutBy, sectionAt)
  /* the roof: 5000 over y 0, falling 0.9 mm a mm */
  const roof: Slope = { along: 'y', a: 5000, s: -0.9 };
  const box: Box = { x: [0, 6000], y: [1800, 2200], h: [0, 6000] };

  const whole = G.solid.of(box);
  const wall = G.solid.cut(whole, [G.slope.under(roof)]);
  show('the roof over y 2000', G.slope.heightAt(roof, 2000), 3200);
  show('the wall\'s heights: its top under the roof', G.solid.heights(wall), [0, 3380]);
  show('its volume, m³', G.solid.volume(wall) / 1e9, 7.68);

  const cutAt3200 = G.solid.planAt(wall, 3200);
  show('the plan cut at 3200, m²: y 1800 … 2000', G.region.area(cutAt3200) / 1e6, 1.2);
  show('the plan cut at 4000: over the roof', G.region.empty(G.solid.planAt(wall, 4000)), true);

  const floors = G.solid.split(wall, 2800);
  show('below 2800, m³', G.solid.volume(floors.below) / 1e9, 6.72);
  show('above, m³: up to the roof', G.solid.volume(floors.above) / 1e9, 0.96);
});

story('A wall less its window', () => {
  // prototype: house/shapes.js applyFinish, openingPrism (prismMinus, subtractAll)
  const wall = G.solid.of({ x: [0, 4000], y: [0, 240], h: [0, 2600] });
  /* the window through the wall, a little past each face */
  const window = G.solid.of({ x: [1000, 2000], y: [-10, 250], h: [900, 2100] });

  const opened = G.solid.minus(wall, window);
  show('its volume, m³: 2.496 less 0.288', G.solid.volume(opened) / 1e9, 2.208);

  const cut = G.solid.planAt(opened, 1500);
  show('the plan cut through the window, m²', G.region.area(cut) / 1e6, 0.72);
});

story('Two things that must not overlap', () => {
  // prototype: room/assembly.js meetings (prismIntersect, area2)
  const cabinet = G.solid.of({ x: [0, 600], y: [-560, 0], h: [100, 900] });
  const panel = G.solid.of({ x: [590, 610], y: [-560, 0], h: [0, 900] });
  const neighbour = G.solid.of({ x: [600, 1200], y: [-560, 0], h: [100, 900] });

  const common = G.solid.intersect(cabinet, panel);
  show('cabinet × panel: 10 × 560 × 800 mm³', G.solid.volume(common), 4_480_000);

  const touching = G.solid.intersect(cabinet, neighbour);
  show('cabinet × its neighbour: touching only', G.solid.empty(touching), true);

  const both = G.solid.union(cabinet, panel);
  show('the two together, m³', G.solid.volume(both) / 1e9, 0.2744);
});

story('A solid turned a quarter stays a solid', () => {
  // prototype: app/view2d.js carcassBox, turn; room/assembly.js meetings (solidOf: null when
  //   turned)
  /* a gable's section [y, h], along x: the prototype could not turn it */
  const section = G.region.polygon([[0, 0], [400, 0], [0, 300]]);
  const gable = G.solid.extrude(section, 'x', [0, 1000]);

  const turned = G.solid.place({ at: [0, 0, 0], turn: 1 }, gable);
  show('its volume, m³', G.solid.volume(gable) / 1e9, 0.06);
  show('turned: along y now', G.solid.bounds(turned), { x: [-400, 0], y: [0, 1000], h: [0, 300] });
  show('the same volume', G.solid.volume(turned) / 1e9, 0.06);
});

story('An L-shaped slab in one extrusion', () => {
  // prototype: house/shapes.js slopeSlab, toPrism (prism with a section)
  const big = G.region.of({ a: [0, 4000], b: [0, 3000] });
  const small = G.region.of({ a: [4000, 6000], b: [0, 2000] });
  const footprint = G.region.union(big, small);

  const slab = G.solid.extrude(footprint, 'h', [0, 200]);
  show('its volume, m³: 16 m² × 0.2', G.solid.volume(slab) / 1e9, 3.2);
});

story('A roof falling along x: the same, the other way', () => {
  // prototype: none (house/shapes.js knows roofs over y only)
  const roof: Slope = { along: 'x', a: 5000, s: -0.9 };
  const box: Box = { x: [1800, 2200], y: [0, 6000], h: [0, 6000] };

  const wall = G.solid.cut(G.solid.of(box), [G.slope.under(roof)]);
  show('the roof over x 2000', G.slope.heightAt(roof, 2000), 3200);
  show('the wall\'s heights', G.solid.heights(wall), [0, 3380]);
  show('its volume, m³: as the wall along y', G.solid.volume(wall) / 1e9, 7.68);
});

story('A slab and its tiles as one solid: its surface only', () => {
  // prototype: core/surfaces.js visiblePieces (there: every prism's faces, hidden ones dropped)
  const slab = G.solid.of({ x: [0, 6000], y: [0, 4000], h: [0, 200] });
  const tiles = G.solid.of({ x: [0, 6000], y: [0, 4000], h: [200, 212] });
  const floor = G.solid.union(slab, tiles);

  const faces = G.solid.faces(floor);
  const areaOf = (face: Face): number => G.region.area(G.plane.figure(G.plane.of(face), face));
  const total = faces.reduce((sum, face) => sum + areaOf(face), 0);
  const level = (f: Face): boolean => Math.abs(f.n[2]) > 0.5;
  const at200 = (f: Face): boolean => f.points.every(p => Math.abs(p[2] - 200) < 1e-3);
  const between = faces.filter(f => level(f) && at200(f));
  show('its surface, m²: a box 6 × 4 × 0.212', total / 1e6, 52.24);
  show('faces at 200, where the two meet', between.length, 0);
});

/* ================= WALKING ================= */

story('Where one stands, and what is over one', () => {
  // prototype: core/walk.js groundAt, blockedAt (sectionAt)
  const boxes: readonly Box[] = [
    { x: [0, 6000], y: [0, 4000], h: [0, 200] },           // the slab
    { x: [0, 6000], y: [0, 4000], h: [200, 212] },         // the tiles
    { x: [1000, 1300], y: [1000, 2000], h: [212, 400] },   // a tread
    { x: [2000, 2600], y: [2500, 3100], h: [212, 900] },   // a base cabinet
    { x: [2000, 2600], y: [2700, 3100], h: [1400, 2100] }  // a wall cabinet over it
  ];
  const [slab, ...rest] = boxes.map(b => G.solid.of(b));
  if (!slab) return;
  const scene = rest.reduce((S, b) => G.solid.union(S, b), slab);

  show('over the tiles: slab and tiles as one', G.solid.columnAt(scene, 500, 500), [[0, 212]]);
  show('over the tread', G.solid.columnAt(scene, 1100, 1500), [[0, 400]]);
  const atCabinets = G.solid.columnAt(scene, 2300, 2800);
  show('at the cabinets: the gap between them', atCabinets, [[0, 900], [1400, 2100]]);
  show('outside the house', G.solid.columnAt(scene, 9000, 9000), []);
});

/* ================= TILES ================= */

story('Tiles on a wall facing south, under the roof', () => {
  // prototype: room/tiles.js roof, ab (lineUnder, under: a wall along x)
  const roof: Slope = { along: 'y', a: 5000, s: -0.9 };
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
  // prototype: room/tiles.js roof, ab (a wall along y, by hand)
  const roof: Slope = { along: 'y', a: 5000, s: -0.9 };
  /* the wall along y at x 0, facing east; on it a runs along y */
  const wall: Plane = { n: [1, 0, 0], d: 0 };

  const field = G.region.of({ a: [1800, 2200], b: [0, 6000] });
  const roofOnWall = G.plane.cut(wall, G.slope.under(roof));
  const tiled = G.region.clip(field, [roofOnWall]);
  show('a trapezium, m²', G.region.area(tiled) / 1e6, 1.28);

  const square = G.region.of({ a: [0, 100], b: [0, 100] });
  const allInside = G.plane.cut(wall, { n: [1, 0, 0], c: 10_000 });
  const allOutside = G.plane.cut(wall, { n: [1, 0, 0], c: -10 });
  const kept = G.region.clip(square, [allInside]);
  const gone = G.region.clip(square, [allOutside]);
  show('a cut the wall lies inside: as it was', G.region.area(kept), 10_000);
  show('a cut the wall lies outside: nothing', G.region.empty(gone), true);
});

story('A tile field less a window: still rectangles, to lay tiles on', () => {
  // prototype: room/tiles.js face, opens (rectsMinus)
  const field: Rect = { a: [0, 3000], b: [0, 2600] };
  const window: Rect = { a: [1000, 2000], b: [900, 2100] };

  const rest = G.rect.minus([field], [window]);
  show('its pieces', rest.length, 4);
  show('its area, m²: 7.8 less 1.2', G.rect.area(rest) / 1e6, 6.6);
});

/* ================= WHAT IS SEEN ================= */

story('Two carcass sides back to back: what is seen of the first', () => {
  // prototype: core/surfaces.js planeBasis, to3; app/view3d.js to3, polygon (ccw, minus2)
  const first = G.solid.of({ x: [0, 18], y: [-560, 0], h: [100, 820] });
  const second = G.solid.of({ x: [18, 36], y: [-560, 0], h: [100, 500] });
  show('a board has six faces', G.solid.faces(first).length, 6);

  const toward = G.solid.faces(first).find(f => f.n[0] > 0.5);
  const against = G.solid.faces(second).find(f => f.n[0] < -0.5);
  if (!toward || !against) return show('the two faces', 'not found', 'found');

  const plane = G.plane.of(toward);
  show('the first\'s face: on x = 18', plane, { n: [1, 0, 0], d: 18 });
  const face = G.plane.figure(plane, toward);
  const covered = G.plane.figure(plane, against);
  const seen = G.region.minus(face, covered);
  show('seen of it, mm²: 560 × 320 over the second', G.region.area(seen), 179_200);
});

/* ================= THE PLAN ================= */

story('A worktop of two boards, drawn as one', () => {
  // prototype: core/plan.js seen (outline)
  const left = G.region.of({ a: [0, 600], b: [0, 600] });
  const right = G.region.of({ a: [600, 1800], b: [0, 600] });

  const lines = G.region.outline(G.region.union(left, right));
  const lengths = lines.map(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]));
  const total = lengths.reduce((s, L) => s + L, 0);
  const joint = lines.some(([p, q]) => p[0] === 600 && q[0] === 600);
  show('its outline, mm: 2 × (1800 + 600)', total, 4800);
  show('a line at the joint', joint, false);
});

story('An L-shaped room: its walls from its footprint', () => {
  // prototype: house/assembly.js along (outlineOf)
  const footprint: readonly Rect[] = [
    { a: [0, 4000], b: [0, 3000] },
    { a: [4000, 6000], b: [0, 2000] }
  ];

  const walls = G.rect.edges(footprint);
  const total = walls.reduce((s, e) => s + e.span[1] - e.span[0], 0);
  show('its walls round it, mm', total, 18_000);
  const south = walls.find(e => e.line === 'a' && e.at === 0 && e.span[0] === 0);
  show('the room lies on the + side of the wall at y 0', south?.inside, 1);
});

story('A built-in less a pipe\'s chase through it', () => {
  // prototype: room/assembly.js local (boxesMinus)
  const builtIn: Box = { x: [0, 1000], y: [0, 400], h: [0, 900] };
  const chase: Box = { x: [400, 600], y: [-10, 410], h: [-10, 910] };

  const rest = G.box.minus([builtIn], [chase]);
  show('its boxes: each side of the chase', rest.length, 2);
  show('its volume, m³', G.box.volume(rest) / 1e9, 0.288);
});

/* ================= FIGURES ================= */

story('Where a rug and a floor heating loop overlap', () => {
  // prototype: core/surfaces.js to3; house/shapes.js polysMinus (intersect2)
  const rug = G.region.of({ a: [1000, 3000], b: [1000, 2500] });
  const loop = G.region.of({ a: [0, 2000], b: [0, 4000] });

  const both = G.region.intersect(rug, loop);
  show('their common part, m²: 1 × 1.5', G.region.area(both) / 1e6, 1.5);
  const either = G.region.union(rug, loop);
  show('the two together, m²: 3 + 8 − 1.5', G.region.area(either) / 1e6, 9.5);
});

story('A region drawn: its convex polygons', () => {
  // prototype: core/plan.js cut, seen (polygons drawn as SVG)
  const wall = G.region.of({ a: [0, 4000], b: [0, 2600] });
  const window = G.region.of({ a: [1000, 2000], b: [900, 2100] });

  const opened = G.region.minus(wall, window);
  const polys = G.region.polys(opened);
  const corners = polys.map(P => P.length);
  show('the wall less the window: convex pieces', polys.length, 4);
  show('each a rectangle', corners, [4, 4, 4, 4]);
});

/* ================= VECTORS ================= */

story('A face\'s normal from its corners', () => {
  // prototype: app/view3d.js polygon; core/surfaces.js planeBasis, keyOf (sub3, cross3, dot3)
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
  // prototype: room/assembly.js meetings (prismIntersect: null when apart)
  const one = G.solid.of({ x: [0, 600], y: [0, 600], h: [0, 900] });
  const other = G.solid.of({ x: [2000, 2600], y: [0, 600], h: [0, 900] });

  const nothing = G.solid.intersect(one, other);
  show('nothing', G.solid.empty(nothing), true);
  show('its volume', G.solid.volume(nothing), 0);
  show('its plan cut: nothing', G.region.empty(G.solid.planAt(nothing, 100)), true);
  show('its bounds', G.solid.bounds(nothing), undefined);
  show('a thing is not nothing', G.solid.empty(one), false);
});

story('What is wrong throws', () => {
  // prototype: none (a wrong input there gives a wrong drawing, nothing says so)
  const concave: Poly = [[0, 0], [100, 0], [100, 100], [50, 10], [0, 100]];
  const clockwise: Poly = [[0, 0], [0, 100], [100, 0]];
  const upsideDown: Box = { x: [10, 0], y: [0, 1], h: [0, 1] };
  show('a concave polygon', thrown(() => G.region.polygon(concave)), 'throws');
  show('a clockwise polygon', thrown(() => G.region.polygon(clockwise)), 'throws');
  show('a range upside down', thrown(() => G.solid.of(upsideDown)), 'throws');
  show('the direction of no vector', thrown(() => G.vec.unit([0, 0, 0])), 'throws');
});

told();
