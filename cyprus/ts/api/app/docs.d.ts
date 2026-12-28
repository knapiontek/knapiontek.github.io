// ts/api/app/docs.d.ts: the contract of app/docs: the Documents' view: the book of what is shown
// (the house, a room) as sheets, and the book as an XLSX file. The book: the sheets of the
// house (house/docs: Rooms, Tiles, Doors) or of a room (room/docs: its Cut list), and every
// view's: its Estimate, its Products (the maker's data of each), its Notes, its Elements (the
// tree of what is shown) and its Test (the checks, each with what to correct under it). The
// data are the modules'; here only how they are shown: no number counted here but a column's
// sum of what the data give (none: none).
//
// Rules:
//   - an empty cell: undefined; a price not known: an empty cell, never 0.
//   - a mark: ✓ (green) nothing to correct, a reference found; ✗ (red) to correct, not found.
//   - the XLSX: the same cells, numbers as numbers (no formula); a text with links: its first
//     link the cell's; a mark as its text (✓, ✗).
//   - its screen: the pieces 'docs' and 'sheet' and the part sheetView(docs), added on import:
//     a tab a sheet, the sheet's table; a tree's rows open and closed; read only.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Check } from '../core/hierarchy';
import type { DocsById } from '../house/docs';
import type { House, ModelFile } from '../house/assembly';
import type { Catalog } from '../library/catalog';
import type { Room } from '../room/assembly';
import type { DocsFile } from '../room/docs';

/* ================= THE SHEETS ================= */

/** a column: its width (characters), its share of the width left (none: fixed), its least and
    most width; a number's digits after the point, a fixed place for the point (characters from
    the right), its format as a spreadsheet writes it ('#,##0.00') */
export interface Column {
  readonly width: number;
  readonly share?: number;
  readonly min?: number;
  readonly max?: number;
  readonly digits?: number;
  readonly fix?: number;
  readonly format?: string;
}

/** a link of a cell: its text, where it goes */
export interface SheetLink {
  readonly text: string;
  readonly href: string;
}

/** a text with its links (a product, its shops' pages) */
export interface LinkCell {
  readonly text: string;
  readonly links: readonly SheetLink[];
}

/** a text marked: ✓ (green), ✗ (red) */
export interface MarkCell {
  readonly text: string;
  readonly mark: '✓' | '✗';
}

/** a cell: empty, a text, a number, a text with its links, a text marked */
export type Cell = undefined | string | number | LinkCell | MarkCell;

/** a row: what it is (a title, the columns' heads, a category's head, a sum; none: a row of the
    sheet), its level in a tree (none: 0), its cells from the first column */
export interface Row {
  readonly kind?: 'title' | 'head' | 'category' | 'sum';
  readonly level?: number;
  readonly cells: readonly Cell[];
}

/** a sheet: its name (its tab), its columns, its rows; a tree's rows shown open at first (none:
    closed, its first level shown) */
export interface Sheet {
  readonly name: string;
  readonly columns: readonly Column[];
  readonly rows: readonly Row[];
  readonly tree?: 'open';
}

/** a book: its title, its sheets */
export interface Book {
  readonly title: string;
  readonly sheets: readonly Sheet[];
}

/* ================= WHAT IS SHOWN ================= */

/** what the book is of: the house (its model, as assembled, its rooms' docs files, its checks),
    or a room (its id and name, as assembled, its docs file (none: no cabinets), its checks);
    checks: of what the caller made (the room, the house's solids, the finish); the book adds
    those of what it asks for (the cabinets', the notes'), each by its module */
export type Scope =
  | { readonly kind: 'house'; readonly model: ModelFile; readonly house: House;
    readonly docs: DocsById; readonly checks: readonly Check[] }
  | { readonly kind: 'room'; readonly id: string; readonly name: string; readonly room: Room;
    readonly docs?: DocsFile; readonly checks: readonly Check[] };

/* ================= THE SCREEN ================= */

/** the Documents screen, once it is up: a new book shown (what is shown changed; its title:
    the same sheet stays open), the book saved as an XLSX file */
export interface DocsScreen {
  set(book: Book, title: string, subtitle: string): void;
  xlsx(file: string): Promise<void>;
}
/** what the screen shows first: its title, its subtitle, the book; the screen given once it is
    up */
export interface Docs {
  readonly title: string;
  readonly subtitle: string;
  readonly book: Book;
  ready(screen: DocsScreen): void;
}

export interface AppDocs {
  /** the book of what is shown:
      the house: Rooms, Tiles, Doors, Estimate, Products, Notes, Elements, Test;
      a room: Estimate, Cut list (its cabinets'), Products, Notes, Elements, Test */
  bookOf(shown: Scope, catalog: Catalog): Book;
  /** a book written as an XLSX file (in the browser: downloaded; SheetJS, read on the first) */
  saveXlsx(book: Book, file: string): Promise<void>;
}
