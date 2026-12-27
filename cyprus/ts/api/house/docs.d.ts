// ts/api/house/docs.d.ts: the contract of house/docs: the house's Documents as sheets
// (core/sheet): the rooms and their areas (the model's against archon's), the tiles laid in the
// rooms (what is laid, its price), the inner doors as bought, the notes. From the model, the
// house assembled and the library: data in, sheets out.
//
// Rules:
//   - an area in m², a price, a value in zł: to 0.01; a sum counted here, of the rows above it;
//     a price not known: an empty cell, and its value too (never 0), and out of the sum.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Sheet } from '../core/sheet';
import type { Catalog } from '../library/catalog';
import type { House, ModelFile } from './assembly';

export interface HouseDocs {
  /** the house's sheets:
      Rooms: by floor, each room its number and name, its area in the model (its rectangles at
        the blocks' faces) against archon's (after plaster); a sum a floor;
      Tiles: each room's floor and walls as laid (its scene's tiles): the product with its
        shops' links, how many tiles (whole, cut), the area, its price a m², its value (the area
        × the price); the sums;
      Doors: each inner door by its label and room, its floor: its product and its extras, each
        its price; their sum;
      Notes: the model's notes under its source */
  sheets(model: ModelFile, house: House, catalog: Catalog): readonly Sheet[];
}
