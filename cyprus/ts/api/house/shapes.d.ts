// ts/api/house/shapes.d.ts: the contract of house/shapes: what is drawn of the house, and where
// a door's leaf stands.
//
// Its first operation is the one the rooms need: a passage's door line, across its wall, where
// its leaf (a glass door: its frame) stands; the rooms on its two sides end there (room/tiles:
// a doorway). What is drawn of each element, opening, roof window and the stair comes next,
// in this contract.
//
// Rules:
//   - mm, in the house's axes (house/assembly).
//   - every operation has a caller: an operation the project does not call is not here.

import type { Box } from '../core/geometry';
import type { Frames, Opening } from './assembly';

export interface HouseShapes {
  /** a passage's door line, across its wall (y on a wall along x, x on one along y): its box
      and its wall's in the house; none: not a passage (a window, a gate) */
  doorLine(opening: Opening, box: Box, wall: Box, frames: Frames): number | undefined;
}
