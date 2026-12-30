// ts/case/core/paint.ts: the use cases of core/paint, as the 3D view uses it, on solids written
// here: a wall's face with plaster over part of it, two coats one over the other, tiles laid
// from their corner, a face out of a coat's plane, a face against another solid coated still.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/paint.ts > ts/case/core/paint.out

import type { Box, Face, Vec3 } from '../../api/core/geometry';
import type { Coat } from '../../api/core/paint';
import type { Cell, Piece } from '../../api/core/surfaces';
import { geometry } from '../../src/core/geometry';
import { paints as implemented } from '../../src/core/paint';
import { surfaces } from '../../src/core/surfaces';
import { covered, show, story, told } from '../../show';

console.log('core/paint');

const paints = covered(implemented);
const { plane } = geometry;
const cell = (box: Box, group: string, material: string): Cell =>
  ({ solid: geometry.solid.of(box), group, material, edges: true });
const facing = (pieces: readonly Piece[], normal: Vec3): readonly Piece[] =>
  pieces.filter(piece => piece.normal.every((v, i) => Math.abs(v - (normal[i] ?? 0)) < 1e-9));
/** a coat over a face: its plane, the face as its region */
const coat = (face: Face, look: string, offset?: Vec3): Coat => {
  const at = plane.of(face);
  return { plane: at, region: plane.region(at, face), look, layer: 'facade',
    ...(offset ? { offset } : {}) };
};
/** a face of the plane y = 0 facing −y: x and h */
const front = (x: readonly [number, number], h: readonly [number, number]): Face => ({
  normal: [0, -1, 0], points: [[x[0], 0, h[0]], [x[1], 0, h[0]], [x[1], 0, h[1]],
    [x[0], 0, h[1]]] });
/** the area of pieces (m²) */
const area = (pieces: readonly Piece[]): number => Math.round(pieces.reduce((sum, piece) => {
  const at = plane.of({ points: piece.points.map(point => point.position),
    normal: piece.normal });
  return sum + geometry.region.area(plane.region(at, { points: piece.points.map(point =>
    point.position), normal: piece.normal }));
}, 0) / 1e4) / 100;
const WALL: Box = { x: [0, 5000], y: [0, 200], h: [0, 2600] };

story('Plaster over part of a wall\'s face: the face cut, the part under it plastered', () => {
  // prototype: app/view3d.js:405 (tiled: a texture on what it covers, as a facade on its EPS)
  const surface = surfaces.create();
  const pieces = surface.pieces([cell(WALL, 'eps', 'insulation')]);
  const painted = paints.paint(surface, pieces, [coat(front([0, 3000], [0, 2600]), 'white')]);
  const outer = facing(painted, [0, -1, 0]);
  show('its outer face: plastered 3000 wide, bare beyond (m²)', [area(outer.filter(piece =>
    piece.material === 'white')), area(outer.filter(piece => piece.material === 'insulation'))],
  [7.8, 5.2]);
  const plastered = outer.find(piece => piece.material === 'white');
  show('the plaster: the facade\'s layer, the insulation its bare under it',
    [plastered?.cell.finish, plastered?.cell.raw], ['facade', 'insulation']);
  show('its other faces as they were: none coated', painted.filter(piece =>
    piece.normal[1] !== -1).every(piece => piece.material === 'insulation'), true);
});

story('Two coats where both lie: the later over the earlier', () => {
  // prototype: house/shapes.js:96 (the finishes: a later row over an earlier)
  const surface = surfaces.create();
  const pieces = surface.pieces([cell(WALL, 'eps', 'insulation')]);
  const painted = paints.paint(surface, pieces, [coat(front([0, 5000], [0, 2600]), 'white'),
    coat(front([0, 5000], [0, 500]), 'plinth')]);
  const outer = facing(painted, [0, -1, 0]);
  show('white over all of it, the plinth over its foot (m²)', [area(outer.filter(piece =>
    piece.material === 'white')), area(outer.filter(piece => piece.material === 'plinth'))],
  [10.5, 2.5]);
});

story('Tiles laid from their corner: their pattern starts there', () => {
  // prototype: app/view3d.js:395, 405 (uvAt; tiled)
  const surface = surfaces.create();
  const pieces = surface.pieces([cell(WALL, 'wall', 'plaster')]);
  const painted = paints.paint(surface, pieces, [coat(front([0, 5000], [0, 2600]), 'tile',
    [250, 0, 1200])]);
  const tile = facing(painted, [0, -1, 0]).find(piece => piece.material === 'tile');
  show('a point of the face: its place in the pattern, from the corner (x, h)',
    tile?.uv([1000, 0, 2000]), [750, 800]);
  const plain = surface.pieces([cell(WALL, 'wall', 'plaster')]);
  const painted2 = paints.paint(surface, plain, [coat(front([0, 5000], [0, 2600]), 'white')]);
  const white = facing(painted2, [0, -1, 0]).find(piece => piece.material === 'white');
  const own = facing(plain, [0, -1, 0])[0];
  show('no offset: the face\'s own pattern', white?.uv([1000, 0, 2000]),
    own?.uv([1000, 0, 2000]));
});

story('A face out of the coat\'s plane, or facing the other way in it: as it was', () => {
  // prototype: app/view3d.js:405 (a face in a tile's plane, facing as it does)
  const surface = surfaces.create();
  const pieces = surface.pieces([cell(WALL, 'eps', 'insulation')]);
  const back: Face = { normal: [0, 1, 0], points: [[0, 0, 0], [0, 0, 2600], [5000, 0, 2600],
    [5000, 0, 0]] };
  const painted = paints.paint(surface, pieces, [coat(back, 'white'),
    coat({ ...front([0, 5000], [0, 2600]), points: front([0, 5000], [0, 2600]).points.map(
      (point): Vec3 => [point[0], -100, point[2]]) }, 'white')]);
  show('nothing coated', painted.every(piece => piece.material === 'insulation'), true);
});

story('A face against another solid: coated still, seen while that one is hidden', () => {
  // prototype: core/surfaces.js:104 (contact pieces)
  const surface = surfaces.create();
  const pieces = surface.pieces([cell(WALL, 'eps', 'insulation'),
    cell({ x: [0, 5000], y: [-500, 0], h: [0, 200] }, 'site', 'lawn')]);
  const painted = paints.paint(surface, pieces, [coat(front([0, 5000], [0, 2600]), 'white')]);
  const under = facing(painted, [0, -1, 0]).filter(piece => piece.group === 'eps'
    && piece.cover === 'site');
  show('the EPS behind the lawn: plastered, covered by the lawn', [under.length > 0,
    under.every(piece => piece.material === 'white')], [true, true]);
});

told();
