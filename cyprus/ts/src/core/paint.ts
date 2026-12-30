// ts/src/core/paint.ts: core/paint, implemented. Its contract: api/core/paint.d.ts.
//
// In sections: a piece's plane in two numbers; the coats laid; the module.

import type { Region, Vec2, Vec3 } from '../../api/core/geometry.js';
import type { Coat, Paints } from '../../api/core/paint.js';
import type { Piece, Point, Surface } from '../../api/core/surfaces.js';
import { geometry } from './geometry.js';

const { plane, region, vector } = geometry;

/* ================= A PIECE'S PLANE IN TWO NUMBERS ================= */

/** the least size there is: two points nearer are one */
const MM = 1;
/** the axis a direction runs along most */
const mainAxis = (direction: Vec3): 0 | 1 | 2 =>
  (Math.abs(direction[0]) >= Math.abs(direction[1])
    && Math.abs(direction[0]) >= Math.abs(direction[2])
    ? 0 : Math.abs(direction[1]) >= Math.abs(direction[2]) ? 1 : 2);
/** the two axes kept, by the axis a face faces along (as a face's texture runs: core/surfaces) */
const KEPT: readonly (readonly [0 | 1 | 2, 0 | 1 | 2])[] = [[1, 2], [0, 2], [0, 1]];

/* ================= THE COATS LAID ================= */

/** a piece's fields, as given */
const fieldsOf = (piece: Piece): Piece => ({ points: piece.points, normal: piece.normal,
  uv: point => piece.uv(point), cell: piece.cell, group: piece.group, material: piece.material,
  ...(piece.cover === undefined ? {} : { cover: piece.cover }) });

function paint(surface: Surface, pieces: readonly Piece[], coats: readonly Coat[]):
  readonly Piece[] {
  if (!coats.length) return pieces;
  const out: Piece[] = [];
  for (const piece of pieces) {
    const first = piece.points[0];
    if (!first) continue;
    const lying = coats.filter(coat => vector.dot(coat.plane.normal, piece.normal) > 1 - 1e-9
      && Math.abs(vector.dot(coat.plane.normal, first.position) - coat.plane.offset) < MM);
    const [base] = lying;
    if (!base) {
      out.push(piece);
      continue;
    }
    /* the piece in the coats' plane (their axes the same: their normal is), back in space */
    const at = base.plane;
    const back = (point: Vec2): Point => surface.weld(plane.unproject(at, point));
    /* a pattern's place: along the face's own axes, as its texture runs (core/surfaces) */
    const [a, b] = KEPT[mainAxis(piece.normal)] ?? [0, 1];
    const along = (point: Vec3): Vec2 => [point[a], point[b]];
    let rest: Region = plane.region(at, { points: piece.points.map(point => point.position),
      normal: piece.normal });
    /* the last coat first: it lies over the earlier */
    for (const coat of [...lying].reverse()) {
      const common = region.intersect(rest, coat.region);
      const from = coat.offset === undefined ? undefined : along(coat.offset);
      for (const polygon of region.polygons(common)) {
        out.push({ points: polygon.map(back), normal: piece.normal, group: piece.group,
          ...(piece.cover === undefined ? {} : { cover: piece.cover }),
          uv: from === undefined ? point => piece.uv(point) : point => {
            const [u, v] = along(point);
            return [u - from[0], v - from[1]];
          },
          material: coat.look,
          cell: { ...piece.cell, finish: coat.layer, raw: piece.material } });
      }
      rest = region.minus(rest, coat.region);
    }
    for (const polygon of region.polygons(rest)) {
      out.push({ ...fieldsOf(piece), points: polygon.map(back) });
    }
  }
  return out;
}

/* ================= THE MODULE ================= */

export const paints: Paints = { paint };
