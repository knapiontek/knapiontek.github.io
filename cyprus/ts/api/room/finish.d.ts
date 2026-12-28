// ts/api/room/finish.d.ts: the contract of room/finish: a room's finish as the viewer chooses it
// over its files (its scene, its cabinets): the metal of every metal part (handles, taps,
// profiles, radiators), a board in place of a board, the floor's tiles and the walls'; the
// files as finished, and their check; the files a finish changes, as the repo writes them
// (Export). Finish's one way into room/. It knows the files and the catalog only: what is
// shown, kept or downloaded is the app's.
//
// Rules:
//   - the files given are never changed: a finish gives them anew.
//   - a choice the library does not have (a metal, a board not of the kind) is left out.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Vec2 } from '../core/geometry';
import type { Check } from '../core/hierarchy';
import type { Catalog } from '../library/catalog';
import type { RoomFiles } from './assembly';
import type { Pattern } from './tiles';

/** a layout's tiles as chosen (the floor's, the walls'): what changes; a surface's start by its
    id */
export interface TilesChoice {
  readonly product?: string;
  readonly pattern?: Pattern;
  readonly lengthAlong?: 'x' | 'y';
  readonly joint?: number;
  readonly starts?: { readonly [surface: string]: Vec2 };
  readonly grout?: string;
}
/** a room's finish as chosen: the metal, a board in place of a board (by the file's board), the
    floor's tiles, the walls' */
export interface Choice {
  readonly metal?: string;
  readonly boards?: { readonly [board: string]: string };
  readonly floor?: TilesChoice;
  readonly walls?: TilesChoice;
}
/** a metal a finish may take: its key, its name */
export interface Metal {
  readonly key: string;
  readonly name: string;
}
/** a file Export gives: its name in room/, its text */
export interface Export {
  readonly file: string;
  readonly text: string;
}

export interface Finishes {
  /** the metals a finish may take: the library's materials that are a metal */
  metals(catalog: Catalog): readonly Metal[];
  /** the boards that may take a board's place: of its kind (by the sheet, the m² or the piece;
      lacquered or not; a frame or not; a worktop's depth), within a millimetre of its
      thickness; itself among them. Not a board of the library: itself only */
  standIns(catalog: Catalog, board: string): readonly string[];
  /** the room's files as finished: every product with options (a tap, a radiator) in the metal
      chosen and in the decor of the board in its board's place; the boards swapped in the
      cabinets' materials, a worktop of a board that board thick (whole mm); the scene's metal;
      the floor's tiles and the walls' as chosen (a field not chosen: the file's; a surface's
      start chosen, the others the file's; a tile chosen: its own size) */
  finish(files: RoomFiles, choice: Choice, catalog: Catalog): RoomFiles;
  /** the check of a room's finish: its metal one of the library's; every product sold in a
      colour of metal in the room's */
  check(files: RoomFiles, catalog: Catalog): Check;
  /** what Export gives: each file of the room the finish changes, as its text */
  exports(id: string, files: RoomFiles, finished: RoomFiles): readonly Export[];
}
