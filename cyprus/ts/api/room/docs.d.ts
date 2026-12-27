// ts/api/room/docs.d.ts: the contract of room/docs: a room's Documents, counted from the room
// as assembled (room/assembly), never written down: its cut list (the pieces of board its
// cabinets are cut from, the same pieces together, a block for each kind or board) and every
// product standing in it (house/docs counts the house's from them). Its cabinets or its scene
// changed, its Documents follow: a carcass more, its pieces and its hinges more.
//
// Rules:
//   - mm; an area in m², a length of banding or cutting in m (all of a row's pieces).
//   - every operation has a caller: an operation the project does not call is not here.

import type { Vec2 } from '../core/geometry';
import type { Room } from './assembly';
import type { Cutout, Edge, Piece } from './cabinets';

/** a row of the cut list: the same pieces together (one name, board, size, finished edges,
    lacquer): its name (a front: what it does: a door, a drawer front …), its board (none: a
    plasterboard), its size (the longer first, its edges turned with it; a front: width ×
    height), its finished edges, its lacquer; how many, where (a carcass, a place; ' ×2' for
    two there), the cut-outs in them; their area, their banding, their cutting (each piece's
    length and width) */
export interface CutRow {
  readonly name: string;
  readonly board?: string;
  readonly size: Vec2;
  readonly edges: readonly Edge[];
  readonly lacquer?: Piece['lacquer'];
  readonly count: number;
  readonly where: readonly string[];
  readonly cutouts: readonly Cutout[];
  readonly area: number;
  readonly banding: number;
  readonly cutting: number;
}

/** a block of the cut list: what it holds (fronts, strips, plinths, front panels, wall panels,
    worktops, end panels, plasterboard; else every other piece of one board, named by the first
    use of that board: carcass, drawerBox, backPanel …), its board (none: of several, or a
    plasterboard), its code (FR, KO …: a row's label is FR-01), its rows (fronts by what they
    do; others by name, the longest first), its sums */
export interface CutBlock {
  readonly id: string;
  readonly board?: string;
  readonly code: string;
  readonly rows: readonly CutRow[];
  readonly count: number;
  readonly area: number;
  readonly banding: number;
  readonly cutting: number;
}

/** a product in the room: its key, how many, where each stands (its node's path in the room) */
export interface Used {
  readonly product: string;
  readonly count: number;
  readonly where: readonly string[];
}

export interface RoomDocs {
  /** a room's cut list: its cabinets' pieces, a block for each kind or board (none: no
      cabinets) */
  cutList(room: Room): readonly CutBlock[];
  /** every product standing in a room counted (fixtures, lamps, the cabinets' hardware and
      appliances), by their keys */
  products(room: Room): readonly Used[];
}
