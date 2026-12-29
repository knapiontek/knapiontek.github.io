// ts/api/house/docs.d.ts: the contract of house/docs: the house's Documents as sheets
// (core/sheet): its Rooms, its Tiles, its Doors, its Products, its Notes; from the model, the
// house as assembled (its rooms' tiles laid) and the library. Never written down. The app shows
// them and writes them as a workbook (app/docs); a room's own are room/docs'.
//
// The sheets:
//   - Rooms: by floor (those with rooms), each room (its number and name) its area in the model
//     (its rectangles at the blocks' faces) against archon's (after plaster), its note; a sum
//     a floor.
//   - Tiles: each room's floor, then its walls, as laid: the tile (its links), the room, where,
//     how many (whole, cut), the area, the price a m², the value (area × price); the sums. No
//     reserve, no glue, no grout.
//   - Doors: each inner door, floor by floor: what is bought for it (its product, its extras),
//     the price; to choose: none yet; the sum.
//   - Products: the whole library, a group a category (in catalog.json's order, its name in
//     capitals), each product as bought a row, as its maker gives it: its name, code, maker,
//     decor and spec, price, unit, shop and when checked, its links, what its sizes are read
//     from, its note.
//   - Notes: the model's notes, under its source.
//
// Rules:
//   - an area in m², money in zł: to 0.01; a sum a formula of the cells it sums.
//   - a price not known: an empty cell, out of the sums (never 0).
//   - every operation has a caller: an operation the project does not call is not here.

import type { Sheet } from '../core/sheet';
import type { Catalog } from '../library/catalog';
import type { DocsFile } from '../room/docs';
import type { House, ModelFile } from './assembly';

/** the rooms' docs files, by room */
export type DocsById = { readonly [room: string]: DocsFile };

export interface HouseDocs {
  /** the docs file of every room the model gives one, read from the folder of the rooms
      (data/room/) */
  readDocs(model: ModelFile, folder: URL): Promise<DocsById>;
  /** the house's sheets: Rooms, Tiles, Doors, Products, Notes */
  sheets(model: ModelFile, house: House, catalog: Catalog): readonly Sheet[];
}
