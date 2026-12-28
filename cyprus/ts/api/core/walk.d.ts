// ts/api/core/walk.d.ts: the contract of core/walk: a walk through solids (mm): where one
// stands at a point (the highest top within a step over one's feet) and whether one may stand
// there (nothing solid within reach between a step over one's feet and one's head). Every
// solid given counts, whether shown or not (the view gives what is in the way); a moving part
// open (a door's leaf) does not. It knows solids only: what they are, the view knows; the
// walker (its eye, its step, its reach) its caller's.
//
// Rules:
//   - mm; a point [x, y] in the solids' axes, h up.
//   - none where one stands (no floor under the point within a step): undefined.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Solid, Vec2 } from './geometry';

/** a walker (mm): its eye standing and stooping, the highest step, the room over its eye, its
    reach round it */
export interface Walker {
  readonly eye: number;
  readonly low: number;
  readonly step: number;
  readonly head: number;
  readonly reach: number;
}
/** a solid one walks on or against; the moving part it is of (its key; none: it does not
    move) */
export interface WalkSolid {
  readonly solid: Solid;
  readonly mover?: string;
}
/** solids filed by the metre squares they cover, to find those round a point fast. Opaque:
    made and read by the walk */
export interface WalkMap { readonly kind: 'walkMap' }

export interface Walks {
  /** the solids filed */
  map(solids: readonly WalkSolid[]): WalkMap;
  /** where one stands at a point: the highest top under it no higher than a step over one's
      feet (a tile, a tread, a slab); the moving parts open (their keys) left out */
  groundAt(map: WalkMap, walker: Walker, point: Vec2, feet: number,
    open: ReadonlySet<string>): number | undefined;
  /** whether something solid is within reach of a point, from a step over the feet up to the
      head (at the step, half way, the head): a wall, a balustrade, a closed door, the
      furniture; under a slope, the roof lower than the head */
  blockedAt(map: WalkMap, walker: Walker, point: Vec2, feet: number, head: number,
    open: ReadonlySet<string>): boolean;
}
