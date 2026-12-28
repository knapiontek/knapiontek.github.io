// ts/api/house/docs.d.ts: the contract of house/docs: the house's Documents as data, counted from
// the model, the house assembled, its rooms' docs files and the library, never written down:
// the rooms and their areas (the model's against archon's), the tiles laid in the rooms, the
// inner doors as bought, the house's estimate (its rooms' together, its doors), the model's
// notes. The views show them (app/docs: as sheets, as a workbook).
//
// Rules:
//   - an area in m², a price, a value in zł: to 0.01; a sum counted here, of the numbers it sums.
//   - a price not known: no value, and out of the sums (never 0).
//   - every operation has a caller: an operation the project does not call is not here.

import type { Catalog, Product } from '../library/catalog';
import type { DocsFile, Estimate } from '../room/docs';
import type { TileCount } from '../room/tiles';
import type { House, ModelFile } from './assembly';

/** a room's area: its number and name as the drawings give them, its area in the model (its
    rectangles at the blocks' faces), archon's (after plaster) */
export interface RoomArea {
  readonly id: string;
  readonly number: number;
  readonly name?: string;
  readonly model: number;
  readonly archon: number;
}
/** a floor's rooms: its name, its rooms' areas, their sums */
export interface FloorAreas {
  readonly floor: string;
  readonly rooms: readonly RoomArea[];
  readonly model: number;
  readonly archon: number;
}
/** a room's tiles as laid (its scene's): the room, its floor or its walls, the product, how
    many (whole, cut), the area, its value (the area × the price; none: no price known) */
export interface RoomTiles {
  readonly room: RoomArea;
  readonly where: 'floor' | 'walls';
  readonly product: Product;
  readonly count: TileCount;
  readonly value?: number;
}
/** an inner door: its id, its label, its floor; its product and its extras, as bought */
export interface Door {
  readonly id: string;
  readonly label: string;
  readonly floor: string;
  readonly products: readonly Product[];
}
/** the model's notes, under its source */
export interface ModelNotes {
  readonly source: string;
  readonly notes: readonly string[];
}
/** the rooms' docs files, by room */
export type DocsById = { readonly [room: string]: DocsFile };

export interface HouseDocs {
  /** the docs file of every room the model gives one, read from the folder of the rooms
      (data/room/) */
  readDocs(model: ModelFile, folder: URL): Promise<DocsById>;
  /** by floor (those with rooms), each room's area, the floor's sums */
  rooms(model: ModelFile): readonly FloorAreas[];
  /** every room's tiles as laid, floor by floor, its floor and then its walls */
  tiles(model: ModelFile, house: House, catalog: Catalog): readonly RoomTiles[];
  /** every inner door, floor by floor */
  doors(model: ModelFile, catalog: Catalog): readonly Door[];
  /** the house's estimate: every room's (room/docs: the boards of all bought whole once), its
      doors */
  estimate(model: ModelFile, house: House, docs: DocsById, catalog: Catalog): Estimate;
  /** the model's notes */
  notes(model: ModelFile): ModelNotes;
}
