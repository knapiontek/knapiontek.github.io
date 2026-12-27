// ts/api/house/shapes.d.ts: the contract of house/shapes: what is drawn of the house, and where
// a door's leaf stands.
//
// What is drawn: every element a solid cut by the roof, by what it names in its cuts and by the
// openings, split between the floors at the house's split, the facade's finishes over its EPS;
// the roof's two slopes less what cuts it and the roof windows; the windows and the outer doors
// (frames, bars, glass, leaves with their grooves and handles), the inner doors (frame, leaf,
// handles, the leaf on its hinge); the stair's treads. Each part given to its node, in the node's
// own axes; house/assembly puts them on the tree.
//
// A passage's door line: across its wall, where its leaf (a glass door: its frame) stands; the
// rooms on its two sides end there (room/tiles: a doorway).
//
// Rules:
//   - mm, in the house's axes (house/assembly), but a part: in its node's.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Box, Range, Solid } from '../core/geometry';
import type { Mover } from '../library/shapes';
import type { Frames, HouseModel, Opening, RoofFaces } from './assembly';

/** a part of the house drawn: its solid, in its node's axes; its look (a material's key), its
    cut faces' look, the floor it is drawn with; its layer (none: its node's); under a finish of
    the facade, its raw material (the finish shown or not, the raw under it); drawn without its
    edges (glass, a frame's bars); the moving part it moves with; the roof's: its faces' looks by
    side, its eaves (y, its axes) */
export interface HousePart {
  readonly solid: Solid;
  readonly material: string;
  readonly cap: string;
  readonly floor: string;
  readonly layer?: string;
  readonly raw?: string;
  readonly edges?: false;
  readonly mover?: string;
  readonly faces?: RoofFaces;
  readonly eaves?: Range;
}

/** what is drawn of a node: its parts, its moving parts (an inner door's leaf) */
export interface NodeDrawn {
  readonly parts: readonly HousePart[];
  readonly movers: readonly Mover[];
}

/** what is drawn of the house, by node id: a node drawn, only */
export type HouseDrawn = { readonly [node: string]: NodeDrawn };

export interface HouseShapes {
  /** a passage's door line, across its wall (y on a wall along x, x on one along y): its box
      and its wall's in the house; none: not a passage (a window, a gate) */
  doorLine(opening: Opening, box: Box, wall: Box, frames: Frames): number | undefined;
  /** what is drawn of the house, every node drawn */
  parts(house: HouseModel): HouseDrawn;
}
