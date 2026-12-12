// ts/test/core/geometry.ts: the use cases of core/geometry, as the house, the rooms and the views will ask it. Written
// against the contract (ts/api/core/geometry.ts) only: the module comes in as G.

import type { Box, Frame, Geometry, Plane, Rect, Slope, Solid, Vec3 } from '../../api/core/geometry';
import { near, same, throws, type Check } from '../uses';

export default function (check: Check, G: Geometry): void {
  const { frame, box, rect, region, slope, solid, plane, vec } = G;

  /* ---------- placing ---------- */

  /* a cabinet group stands at the room's east wall facing West: its axes a quarter turned, its zero at the wall */
  const group: Frame = { at: [3200, 1500, 0], turn: 1 };
  check('a point of the group in the room: its first carcass\'s front-left corner',
    same(frame.place(group, [0, -560, 0]), [3760, 1500, 0]));
  check('and back', same(frame.unplace(group, [3760, 1500, 0]), [0, -560, 0]));

  /* the room in the house: the group's point in the house's axes in one step */
  const room: Frame = { at: [6000, 10000, 200], turn: 0 };
  check('frames composed', same(frame.place(frame.compose(room, group), [0, -560, 0]), [9760, 11500, 200]));

  /* the group's box (1800 along the wall, 560 deep, 900 high) in the room */
  const groupBox: Box = { x: [0, 1800], y: [-560, 0], h: [0, 900] }, inRoom = frame.box(group, groupBox);
  check('its box in the room: 560 along x now, 1800 along y', same([...inRoom.x, ...inRoom.y, ...inRoom.h], [3200, 3760, 1500, 3300, 0, 900]));

  /* a sink placed by its anchor (the middle of its rim) at a point of the worktop, turned or not */
  const anchor: Vec3 = [430, -255, 0];
  check('the sink\'s anchor stands at the point', same(frame.place(frame.anchorAt([1200, -300, 900], anchor, 0), anchor), [1200, -300, 900]));
  check('turned a quarter too', same(frame.place(frame.anchorAt([1200, -300, 900], anchor, 1), anchor), [1200, -300, 900]));

  /* ---------- a wall under the roof, split between the floors (house) ---------- */

  const roof: Slope = { a: 5000, s: -0.9 };                     // 5 m over y 0, falling 0.9 mm a mm
  check('the roof over y 2000: 3200', near(slope.heightAt(roof, 2000), 3200));
  const wall = solid.cut(solid.of({ x: [0, 6000], y: [1800, 2200], h: [0, 6000] }), [slope.under(roof)]);
  check('the wall\'s top follows the roof: up to 3380', same(solid.heights(wall) ?? [], [0, 3380]));
  check('its volume: 6000 × ∫(5000 − 0.9 y) dy over 1800 … 2200', near(solid.volume(wall), 6000 * 1_280_000));
  check('the plan cut at 3200: y 1800 … 2000 of it', near(region.area(solid.planAt(wall, 3200)), 6000 * 200));
  check('the plan cut over the roof: nothing', solid.planAt(wall, 4000).length === 0);
  const floors = solid.split(wall, 2800);
  check('split at the upper floor: below 6000 × 400 × 2800', near(solid.volume(floors.below), 6000 * 400 * 2800));
  check('above: the rest, under the roof', near(solid.volume(floors.above), 6000 * 160_000));

  /* ---------- a wall less its window (house) ---------- */

  const outer = solid.of({ x: [0, 4000], y: [0, 240], h: [0, 2600] });
  const opened = solid.minus(outer, solid.of({ x: [1000, 2000], y: [-10, 250], h: [900, 2100] }));
  check('less the window: 1000 × 240 × 1200 less', near(solid.volume(opened), 4000 * 240 * 2600 - 1000 * 240 * 1200));
  check('the plan cut through the window: the wall each side of it', near(region.area(solid.planAt(opened, 1500)), 3000 * 240));

  /* ---------- two things that must not overlap (room checks) ---------- */

  const cabinet = solid.of({ x: [0, 600], y: [-560, 0], h: [100, 900] }), panel = solid.of({ x: [590, 610], y: [-560, 0], h: [0, 900] });
  check('a cabinet and a panel overlap by 10 mm', near(solid.volume(solid.intersect(cabinet, panel)), 10 * 560 * 800));
  check('two cabinets side by side: touching is no overlap', solid.intersect(cabinet, solid.of({ x: [600, 1200], y: [-560, 0], h: [100, 900] })).length === 0);
  check('the two together: their common part once', near(solid.volume(solid.union(cabinet, panel)), 600 * 560 * 800 + 20 * 560 * 900 - 10 * 560 * 800));

  /* ---------- a solid turned a quarter stays a solid (the prototype could not) ---------- */

  const gable = solid.extrude([[[0, 0], [400, 0], [0, 300]]], 'x', [0, 1000]);   // a section [y, h] along x
  const turned = solid.place({ at: [0, 0, 0], turn: 1 }, gable), b = solid.bounds(turned);
  check('turned: along y now', b !== undefined && same([...b.x, ...b.y, ...b.h], [-400, 0, 0, 1000, 0, 300]));
  check('its volume the same', near(solid.volume(turned), solid.volume(gable)) && near(solid.volume(gable), 1000 * 60_000));
  check('an L-shaped slab in one extrusion', near(solid.volume(solid.extrude([...region.of({ a: [0, 4000], b: [0, 3000] }), ...region.of({ a: [4000, 6000], b: [0, 2000] })], 'h', [0, 200])), (12e6 + 4e6) * 200));

  /* ---------- where one stands (walk) ---------- */

  /* the slab, the tiles, a tread, a base cabinet, a wall cabinet over it */
  const floor: readonly Box[] = [{ x: [0, 6000], y: [0, 4000], h: [0, 200] }, { x: [0, 6000], y: [0, 4000], h: [200, 212] }, { x: [1000, 1300], y: [1000, 2000], h: [212, 400] },
    { x: [2000, 2600], y: [2500, 3100], h: [212, 900] }, { x: [2000, 2600], y: [2700, 3100], h: [1400, 2100] }];
  const nothing: Solid = [], scene = floor.reduce((S, q) => solid.union(S, solid.of(q)), nothing);
  check('over the tiles: the slab and the tiles as one', JSON.stringify(solid.columnAt(scene, 500, 500)) === JSON.stringify([[0, 212]]));
  check('over the tread', JSON.stringify(solid.columnAt(scene, 1100, 1500)) === JSON.stringify([[0, 400]]));
  check('a base cabinet and a wall cabinet over it: the gap between', JSON.stringify(solid.columnAt(scene, 2300, 2800)) === JSON.stringify([[0, 900], [1400, 2100]]));
  check('outside the house: nothing', solid.columnAt(scene, 9000, 9000).length === 0);

  /* ---------- tiles on the walls under the roof (tiles) ---------- */

  /* a wall along x at y 2000, facing −y: a along x, b up; the roof is level on it */
  const facingSouth: Plane = { n: [0, -1, 0], d: -2000 };
  check('on it: a along x, b up', same(plane.to2(facingSouth, [500, 2000, 1200]), [500, 1200]) && same(plane.to3(facingSouth, [500, 1200]), [500, 2000, 1200]));
  check('under the roof: 3200 high', near(region.area(region.clip(region.of({ a: [0, 3000], b: [0, 6000] }), [plane.cut(facingSouth, slope.under(roof))])), 3000 * 3200));
  /* a wall along y at x 0, facing +x: a along y; the roof falls along it */
  const facingEast: Plane = { n: [1, 0, 0], d: 0 };
  check('a gable wall under the roof: a trapezium', near(region.area(region.clip(region.of({ a: [1800, 2200], b: [0, 6000] }), [plane.cut(facingEast, slope.under(roof))])), 1_280_000));
  check('a cut the wall lies all inside: all of it', near(region.area(region.clip(region.of({ a: [0, 100], b: [0, 100] }), [plane.cut(facingEast, { n: [1, 0, 0], c: 10_000 })])), 10_000));
  check('a cut the wall lies all outside: nothing', region.clip(region.of({ a: [0, 100], b: [0, 100] }), [plane.cut(facingEast, { n: [1, 0, 0], c: -10 })]).length === 0);

  /* a field of tiles less a window: still rectangles, to be laid */
  const field: Rect = { a: [0, 3000], b: [0, 2600] }, tiles = rect.minus([field], [{ a: [1000, 2000], b: [900, 2100] }]);
  check('a tile field less the window', near(rect.area(tiles), 3000 * 2600 - 1000 * 1200));

  /* ---------- what is seen of a face (surfaces) ---------- */

  /* two carcass sides back to back, the second shorter: of the first's face toward it, its top part is seen */
  const side1 = solid.of({ x: [0, 18], y: [-560, 0], h: [100, 820] }), side2 = solid.of({ x: [18, 36], y: [-560, 0], h: [100, 500] });
  const toward = solid.faces(side1).find(f => near(f.n[0], 1)), against = solid.faces(side2).find(f => near(f.n[0], -1));
  check('a box has six faces', solid.faces(side1).length === 6);
  if (toward && against) {
    const P = plane.of(toward);
    check('the face\'s plane: x = 18', same(P.n, [1, 0, 0]) && near(P.d, 18));
    check('less the face against it: 560 × 320 seen', near(region.area(region.minus(plane.figure(P, toward), plane.figure(P, against))), 560 * 320));
  } else check('the faces toward each other', false);

  /* ---------- figures in the plan (plan, house) ---------- */

  /* a worktop of two boards: one outline, no joint */
  const worktop = [...region.of({ a: [0, 600], b: [0, 600] }), ...region.of({ a: [600, 1800], b: [0, 600] })];
  const lines = region.outline(worktop);
  check('its outline: 2 × (1800 + 600) long', near(lines.reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[1] - p[1]), 0), 4800));
  check('no joint at 600', !lines.some(([p, q]) => near(p[0], 600) && near(q[0], 600)));
  /* an L-shaped room's walls from its footprint */
  const sides = rect.edges([{ a: [0, 4000], b: [0, 3000] }, { a: [4000, 6000], b: [0, 2000] }]);
  check('its walls round it: 18 m', near(sides.reduce((s, e) => s + e.span[1] - e.span[0], 0), 18_000));
  check('the wall at y 0 looks into the room', sides.some(e => e.along === 'a' && e.at === 0 && e.inward === 1));
  /* a built-in less a pipe's chase through it */
  check('a built-in less a chase', near(box.volume(box.minus([{ x: [0, 1000], y: [0, 400], h: [0, 900] }], [{ x: [400, 600], y: [-10, 410], h: [-10, 910] }])), 800 * 400 * 900));

  /* ---------- nothing, and what is wrong ---------- */

  check('nothing: no volume, no cut, no bounds', solid.volume([]) === 0 && solid.planAt([], 100).length === 0 && solid.bounds([]) === undefined && solid.heights([]) === undefined);
  check('a concave section throws', throws(() => solid.extrude([[[0, 0], [100, 0], [100, 100], [50, 10], [0, 100]]], 'x', [0, 100])));
  check('a range upside down throws', throws(() => solid.of({ x: [10, 0], y: [0, 1], h: [0, 1] })));
  check('vectors: x × y = h', same(vec.cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]));
  check('no direction of nothing', throws(() => vec.unit([0, 0, 0])));
}
