// ts/api/app/finish.d.ts: the contract of app/finish: the panel's Finish: a room's finish as the
// viewer chooses it (room/finish), shown in the 3D view at once in place of its files; nothing
// kept in the browser (a reload shows the repo's files). Export downloads the files changed, as
// the repo writes them, to put in data/room/ with git. The room's files read here.
//
// Rules:
//   - its screen: the piece 'finish' and the part finishPanel(host), added on import.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Vec2 } from '../core/geometry';
import type { Check } from '../core/hierarchy';
import type { Catalog } from '../library/catalog';
import type { RoomFiles, TileLaying } from '../room/assembly';
import type { Choice, Metal } from '../room/finish';
import type { EdgeCuts, Pattern } from '../room/tiles';

/** a choice of a list: its key, its name */
export interface Option {
  readonly key: string;
  readonly name: string;
}
/** a board of the room's cabinets: the file's, the one chosen, its uses in words, the boards
    that may take its place */
export interface BoardRow {
  readonly from: string;
  readonly value: string;
  readonly uses: string;
  readonly options: readonly Option[];
}
/** a surface tiled as laid: its id, its name, the point it is laid from, the least piece at each
    edge */
export interface SurfaceRow {
  readonly id: string;
  readonly name: string;
  readonly from: Vec2;
  readonly cuts: EdgeCuts;
}
/** a layout of tiles (the floor's, the walls'): its fields as finished (the joint: the scene's,
    or the tile's), its surfaces as laid; the tiles, patterns and directions it may take */
export interface TilesRow {
  readonly where: 'floor' | 'walls';
  readonly name: string;
  readonly product: string;
  readonly pattern: Pattern;
  readonly lengthAlong: 'x' | 'y';
  readonly joint: number;
  readonly grout: string;
  readonly surfaces: readonly SurfaceRow[];
  readonly products: readonly Option[];
  readonly patterns: readonly Pattern[];
  readonly directions: readonly ('x' | 'y')[];
}
/** the panel's rows of a room: its metal (none: the room has none), the metals; its cabinets'
    boards that have another to take their place; its tiles' layouts; its finish's check, when
    it finds something */
export interface FinishRows {
  readonly metal?: string;
  readonly metals: readonly Metal[];
  readonly boards: readonly BoardRow[];
  readonly tiles: readonly TilesRow[];
  readonly checks: readonly Check[];
}

/** the page, as the panel asks it: the library; a room's tiles as laid now; the room's files
    shown in place of the repo's (none: the repo's): '' shown, or why not */
export interface FinishHost {
  catalog(): Catalog | undefined;
  laid(id: string): readonly TileLaying[];
  show(id: string, files: RoomFiles | undefined): Promise<string>;
}

export interface FinishPanel {
  /** the panel's rows of a room: the repo's files, the finish chosen, its tiles as laid */
  panelOf(files: RoomFiles, choice: Choice, catalog: Catalog, laid: readonly TileLaying[]):
    FinishRows;
}
