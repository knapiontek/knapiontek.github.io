// ts/api/core/surfaces.d.ts: the contract of core/surfaces: the surfaces of solids, ready to
// draw: welded points (a point within a millimetre of one made is that one: two faces that
// meet share their points), the faces of the solids, the visible pieces (a face loses what an
// opposite face of its own group covers; what another group covers is a contact piece, its raw
// material, seen while that group is hidden), every welded point on an edge a vertex of it (no
// crack, no T-junction). Knows no project and no browser: the 3D view (app/view3d) gives the
// cells and draws the pieces.
//
// Rules:
//   - mm, the solids' axes (h up); a texture's coordinates in mm.
//   - a face's texture runs along x and up its slope (a face facing along x: along y and up).
//   - every operation has a caller: an operation the project does not call is not here.

import type { Solid, Vec2, Vec3 } from './geometry';

/** a welded point: one for each place, its number (the same place, the same number) */
export interface Point {
  readonly id: number;
  readonly position: Vec3;
}
/** a solid as drawn: the solid; what shows and hides it together (its layer and floor); its
    material (none: materialOf gives each face's, by its normal and its corners: a board's
    banded edges, a roof's eaves); its edges drawn; its bare material, where it lies against
    another solid and with its finish off, the layer of its finish; what it is a part of (two
    parts meeting in a plane keep their joint's line); the piece it is of (two pieces meeting
    in a plane: a line of all edges; one piece's solids: none; a node's own parts: one); where its texture starts (a
    tile's corner) */
export interface Cell {
  readonly solid: Solid;
  readonly group: string;
  readonly material?: string;
  readonly materialOf?: (normal: Vec3, corners: readonly Vec3[]) => string;
  readonly edges: boolean;
  readonly raw?: string;
  readonly finish?: string;
  readonly part?: string;
  readonly piece?: string;
  readonly uvAt?: Vec3;
}
/** a visible piece of a face: its points (counter-clockwise seen from outside), its normal, a
    point's texture coordinates, its cell, its group, its material; the group of the solid it
    lies against (none: open; seen only while that group is hidden) */
export interface Piece {
  readonly points: readonly Point[];
  readonly normal: Vec3;
  uv(point: Vec3): Vec2;
  readonly cell: Cell;
  readonly group: string;
  readonly material: string;
  readonly cover?: string;
}
/** one drawing's surfaces: one list of welded points (a scene's branch) */
export interface Surface {
  /** a point welded */
  weld(position: Vec3): Point;
  /** the visible pieces of the cells' solids, each point on an edge its vertex */
  pieces(cells: readonly Cell[]): readonly Piece[];
  /** pieces with every welded point on an edge a vertex of it (pieces cut again: tiles) */
  conform(pieces: readonly Piece[]): readonly Piece[];
}

export interface Surfaces {
  /** a drawing's surfaces, its points none yet */
  create(): Surface;
}
