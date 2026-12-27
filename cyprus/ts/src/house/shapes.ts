// ts/src/house/shapes.ts: house/shapes, implemented. Its contract: api/house/shapes.d.ts.
//
// In sections: the sides of the house; a passage's door line.

import type { Box } from '../../api/core/geometry.js';
import type { Frames, Opening } from '../../api/house/assembly.js';
import type { HouseShapes } from '../../api/house/shapes.js';
import type { Facing } from '../../api/room/assembly.js';

/* ================= THE SIDES ================= */

/** a compass side: the axis it faces along (x East, y North), the way */
const SIDE: { readonly [side in Facing]: { readonly axis: 'x' | 'y'; readonly sign: 1 | -1 } } = {
  E: { axis: 'x', sign: 1 }, W: { axis: 'x', sign: -1 },
  N: { axis: 'y', sign: 1 }, S: { axis: 'y', sign: -1 }
};

/* ================= A PASSAGE'S DOOR LINE ================= */

/** where a plane stands across a wall, so deep from the wall's face on a side */
function inFrom(wall: Box, side: Facing, depth: number): number {
  const { axis, sign } = SIDE[side];
  const face = sign > 0 ? wall[axis][1] : wall[axis][0];
  return face - sign * depth;
}

function doorLine(opening: Opening, box: Box, wall: Box, frames: Frames): number | undefined {
  switch (opening.kind) {
    case 'window':
    case 'gate':
      return undefined;
    case 'glassDoor':
      /* its frame's middle, in from the wall's outer face */
      return inFrom(wall, opening.outer, frames.depth / 2);
    case 'entrance': {
      /* its leaf's middle, in from the wall's outer face */
      const depth = frames.leaves.entrance.depth;
      return inFrom(wall, opening.outer, (depth[0] + depth[1]) / 2);
    }
    case 'door': {
      /* its leaf's middle: the leaf flush with the wall on its flush side */
      const across = box.x[1] - box.x[0] > box.y[1] - box.y[0] ? box.y : box.x;
      const flushSign = SIDE[opening.flush].sign;
      const flush = flushSign > 0 ? across[1] : across[0];
      return flush - flushSign * frames.innerDoor.depth / 2;
    }
  }
}

export const houseShapes: HouseShapes = { doorLine };
