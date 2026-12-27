// ts/api/core/sheet.d.ts: the contract of core/sheet. Types only: no code, nothing to run.
//
// A sheet of a Document: its columns, its rows, each row its cells, as a spreadsheet has them.
// A module of the project writes its sheets (house/docs); the Documents' view shows them and
// gives them as a workbook. A document shows what the project counted: every number in it is
// counted by the module that writes it (a sum too), none by the sheet; one who wants to count
// further takes the numbers to a spreadsheet. A cell is a text, a number, or a text with its
// links (a product and its shops' pages).
//
// Rules:
//   - an empty cell: undefined.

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
export interface Linked {
  readonly text: string;
  readonly links: readonly SheetLink[];
}

/** a cell: empty, a text, a number, a text with its links */
export type Cell = undefined | string | number | Linked;

/** a row: what it is (a title, the columns' heads, a category's head, a sum; none: a row of the
    sheet), its cells from the first column */
export interface Row {
  readonly kind?: 'title' | 'head' | 'category' | 'sum';
  readonly cells: readonly Cell[];
}

/** a sheet: its name (its tab), its columns, its rows */
export interface Sheet {
  readonly name: string;
  readonly columns: readonly Column[];
  readonly rows: readonly Row[];
}
