// ts/case/core/surfaces.ts: the use cases of core/surfaces, as the 3D view uses it, on solids
// written here: a wall of two blocks (one group) with its insulation against it (another), a
// board drawn by its faces (its edge banded), a tile's texture from its corner.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/surfaces.ts > ts/case/core/surfaces.out

import type { Box, Vec3 } from '../../api/core/geometry';
import type { Cell, Piece } from '../../api/core/surfaces';
import { geometry } from '../../src/core/geometry';
import { surfaces as implemented } from '../../src/core/surfaces';
import { covered, show, story, told } from '../../show';

console.log('core/surfaces');

const surfaces = covered(implemented);
const cell = (box: Box, group: string, material: string, more: Partial<Cell> = {}): Cell =>
  ({ solid: geometry.solid.of(box), group, material, edges: true, ...more });
const facing = (pieces: readonly Piece[], normal: Vec3, group?: string): readonly Piece[] =>
  pieces.filter(piece => piece.normal.every((v, i) => Math.abs(v - (normal[i] ?? 0)) < 1e-9)
    && (group === undefined || piece.group === group));

story('Two blocks of one group meet: their joint is gone; a point welded once', () => {
  // prototype: core/surfaces.js:83 (visiblePieces); app/view3d.js:332, 405 (createSurfaces,
  //   piecesOf)
  const surface = covered(surfaces.create(), 'surface');
  const pieces = surface.pieces([cell({ x: [0, 3000], y: [0, 240], h: [0, 2600] }, 'blocks',
    'block'), cell({ x: [3000, 5000], y: [0, 240], h: [0, 2600] }, 'blocks', 'block')]);
  show('no face at x = 3000 between them', facing(pieces, [1, 0, 0]).every(piece =>
    piece.points.every(point => point.position[0] === 5000)), true);
  show('their corner at x 3000 one point, in both tops', facing(pieces, [0, 0, 1]).map(piece =>
    piece.points.filter(point => point.position[0] === 3000).length).every(n => n === 2), true);
  show('a point within a millimetre is the one made', surface.weld([3000.4, 0, 0]).position,
    [3000, 0, 0]);
});

story('Against another group: a contact piece, its bare material, seen while that is hidden',
  () => {
    // prototype: core/surfaces.js:83, 104 (contact pieces, raw); app/view3d.js:398 (raw, finish)
    const pieces = surfaces.create().pieces([cell({ x: [0, 5000], y: [0, 240], h: [0, 2600] },
      'blocks', 'block', { raw: 'blockRaw' }), cell({ x: [0, 5000], y: [-150, 0], h: [0, 2600] },
      'eps', 'eps')]);
    const against = facing(pieces, [0, -1, 0], 'blocks');
    show('the block\'s face against the EPS: covered by it, bare', against.map(piece =>
      [piece.cover, piece.material]), [['eps', 'blockRaw']]);
  });

story('A face\'s material by its normal; a texture from where it starts', () => {
  // prototype: app/view3d.js:396, 395 (faceMaterial, uvAt); core/surfaces.js:62 (cellFaces)
  const board = cell({ x: [0, 600], y: [0, 18], h: [0, 720] }, 'carcass', 'oak', {
    materialOf: normal => (normal[2] !== 0 ? 'core' : 'oak'), uvAt: [100, 0, 50] });
  const pieces = surfaces.create().pieces([board]);
  show('its top bare, its sides of the decor', [facing(pieces, [0, 0, 1])[0]?.material,
    facing(pieces, [0, -1, 0])[0]?.material], ['core', 'oak']);
  show('the texture\'s zero at its start, along x and up', facing(pieces, [0, -1, 0])[0]
    ?.uv([400, 0, 350]), [300, 300]);
});

story('Pieces cut again (tiles): every point on an edge a vertex of it', () => {
  // prototype: core/surfaces.js:114 (conform); app/view3d.js:405 (conform(tiled(…)))
  const surface = covered(surfaces.create(), 'surface');
  const [wide, left, right] = surface.pieces([cell({ x: [0, 2000], y: [0, 100], h: [0, 100] },
    'a', 'a'), cell({ x: [0, 1000], y: [0, 100], h: [100, 200] }, 'b', 'b'),
  cell({ x: [1000, 2000], y: [0, 100], h: [100, 200] }, 'c', 'c')]).filter(piece =>
    piece.normal[1] === -1);
  const top = surface.conform([wide, left, right].flatMap(piece => (piece ? [piece] : [])));
  show('the lower face\'s top edge: the point at x 1000 on it', top[0]?.points.some(point =>
    point.position[0] === 1000 && point.position[2] === 100), true);
});

told();
