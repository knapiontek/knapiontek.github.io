// ts/api/app/cabinet.d.ts: the contract of app/cabinet: the Cabinet mode: the picked room's
// cabinets file in tables (Materials, read only; Groups, Columns, Components, Notes), its fronts
// drawn: the tables → the file → the cabinets (room/cabinets) → the drawing. The checks of the
// data are the cabinets'; the tables only check that a number cell holds a number. The file is
// read from the repo; Export downloads it as the files are written, to be put in data/room/
// with git; Show in 3D shows it in place of the room's file until the page is loaded again;
// Back to the file reads the repo's again. A room's tables stay as left while the page is open.
//
// Rules:
//   - a table's row: its cells as typed (text), changed in place by the screen; its id.
//   - its screen: the piece 'cabinet' and the part cabinetDesign(host), added on import: the
//     tables edited, under them the issues (a table always there: empty, nothing to say), the
//     drawing, the notes.
//   - a component's row moved by its arrows (↑ ↓): swapped with the row before or after it,
//     nothing of it changed; the design then drawn again, as after any change.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Catalog, ProductRef } from '../library/catalog';
import type { Cabinets, CabinetsFile, Issue } from '../room/cabinets';

/* ================= THE TABLES ================= */

/** a group's row: its number, its name, its carcasses' back from the wall and depth; its runner
    kept (no cell) */
export interface GroupRow {
  readonly id: number;
  group: string;
  name: string;
  offset: string;
  depth: string;
  readonly runner?: ProductRef;
}
/** a column's row: its group, its width */
export interface ColumnRow {
  readonly id: number;
  group: string;
  width: string;
}
/** a component's row: its place, what it is, its carcass, its height, its front's handle,
    hinges and gaps, its note */
export interface ComponentRow {
  readonly id: number;
  group: string;
  column: string;
  span: string;
  type: string;
  tags: string;
  carcass: string;
  height: string;
  handle: string;
  hinge: string;
  gapLeft: string;
  gapRight: string;
  gapTop: string;
  gapBottom: string;
  note: string;
}
/** a note's row */
export interface NoteRow {
  readonly id: number;
  name: string;
  description: string;
  details: string;
}
/** the tables' rows */
export interface Rows {
  groups: GroupRow[];
  columns: ColumnRow[];
  components: ComponentRow[];
  notes: NoteRow[];
}
/** a row: sound (''), empty (left out), invalid (left out, said) */
export type Flag = '' | 'empty' | 'invalid';
/** each table's rows flagged */
export interface Flags {
  readonly groups: Flag[];
  readonly columns: Flag[];
  readonly components: Flag[];
}
/** the tables as a file: the file, its rows flagged, what is wrong; a component of the file, its
    row */
export interface Tabled {
  readonly file: CabinetsFile;
  readonly flags: Flags;
  readonly issues: readonly Issue[];
  readonly rowOf: readonly number[];
}
/** the tables drawn: the file (none: none yet), its rows flagged, its issues (the tables', the
    cabinets', then the heights off a line: the designer's feedback, nothing more), the fronts'
    SVG ('': nothing to draw) */
export interface Design {
  readonly file: CabinetsFile | undefined;
  readonly flags: Flags;
  readonly issues: readonly Issue[];
  readonly svg: string;
}
/** a material of the file for its table: its use, its product, its name, its size, its colour,
    lacquered */
export interface MaterialRow {
  readonly use: string;
  readonly key: string;
  readonly name: string;
  readonly size: string;
  readonly color: string;
  readonly lacquered: boolean;
}
/** a part of the drawing, as its data-* give it: its place, type, tags, carcass, size, front's
    size, gaps, note */
export type Drawn = { readonly [field: string]: string | undefined };

/* ================= THE SCREEN'S HOST ================= */

/** what the page's menu does here: Export, Show in 3D, Back to the file */
export interface CabinetActions {
  exportFile(): void;
  showIn3d(): Promise<void>;
  back(): void;
}
/** the page, as the Cabinet mode asks it: the picked room (one with a cabinets file: its id, its
    name, its ceiling's height; none: none), a file shown in its place ('' shown, or why not),
    the library, the menu's actions given once */
export interface CabinetHost {
  open(): Promise<{ readonly id: string; readonly name: string;
    readonly ceilingHeight: number } | undefined>;
  show(id: string, file: CabinetsFile): Promise<string>;
  catalog(): Catalog | undefined;
  ready(actions: CabinetActions): void;
}

/* ================= THE MODULE ================= */

export interface CabinetTables {
  /** a row of each table, empty, as the screen adds it */
  readonly empty: {
    readonly [table in keyof Rows]: (row: Rows[table][number]) => boolean };
  /** a cabinets file as the tables' rows */
  rowsOf(file: CabinetsFile): Rows;
  /** the tables as a cabinets file: the base's materials and settings kept; a row that cannot be
      read left out and flagged (empty, invalid), what is wrong said */
  fileOf(base: CabinetsFile, rows: Rows): Tabled;
  /** the tables → the file → the cabinets (under a ceiling so high) → the drawing; what is
      wrong: the tables', the cabinets' (a component they skip: its row flagged); then the
      heights off a line: two heights of the components' bottoms and tops, in all the groups,
      apart by more than 0 and less than the code's tolerance: an issue for each edge on the
      side with fewer (a tie: the higher), its place, the line it is off and the edges on it
      listed */
  designOf(base: CabinetsFile, rows: Rows, catalog: Catalog, ceilingHeight: number): Design;
  /** the fronts of the cabinets, the groups side by side: each part in its material's colour (an
      open module its carcass's), a front with its rail and handle, an oven and a microwave as
      they look; each part's facts in its data-* */
  elevationOf(built: Cabinets, file: CabinetsFile, catalog: Catalog): string;
  /** a part of the drawing in words: place · carcass · type and tags · size · its front · its
      gaps left:right:top:bottom · note */
  describe(drawn: Drawn): string;
  /** the materials of a file for its table, the thickest first */
  materialsOf(file: CabinetsFile, catalog: Catalog): readonly MaterialRow[];
}
