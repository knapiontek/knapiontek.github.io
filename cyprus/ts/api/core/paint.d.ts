// ts/api/core/paint.d.ts: the contract of core/paint: coats laid on the faces of what is drawn.
//
// A coat is a finish with no thickness: tiles on a wall, the facade's plaster on its EPS. It
// lies in a plane, over a region of it; a face drawn in that plane takes the coat's look where
// the coat lies, its own look kept as the bare one (the coat's layer off: the face as it is).
// What a face lies against does not matter: a coat is laid where it is said to lie. Its
// pattern starts at its offset (a tile's corner), a point in x, y, h; none: the face's own.
//
// Design rules:
//   - a coat knows no house and no room: a plane, a region, a look, a layer;
//   - a later coat lies over an earlier one where both lie;
//   - a piece is cut where a coat's region crosses it; what no coat covers stays as it was.

import type { Plane, Region, Vec3 } from './geometry';
import type { Piece, Surface } from './surfaces';

/** a coat laid on faces: its plane (its normal, its offset), where it lies in that plane (a
    region, in the plane's axes), its look, the layer of its finish (off: the bare face under
    it); where its pattern starts (a tile's corner), in x, y, h */
export interface Coat {
  readonly plane: Plane;
  readonly region: Region;
  readonly look: string;
  readonly layer: string;
  readonly offset?: Vec3;
}

export interface Paints {
  /** the pieces with the coats laid on them: a piece cut where a coat's region crosses it, the
      part under a coat in the coat's look, its own look kept as the bare one; a later coat
      over an earlier; the new points welded in the surface's */
  paint(surface: Surface, pieces: readonly Piece[], coats: readonly Coat[]): readonly Piece[];
}
