// ts/api/core/sheet.d.ts: the contract of core/sheet. Types only: no code, nothing to run.
//
// A sheet of a Document: its columns, its rows, each row its cells, as a spreadsheet has them.
// A module of the project writes its sheets (house/docs); the Documents' view shows them and
// gives them as a workbook. A cell is a text, a number, a formula over the sheet's cells (as a
// spreadsheet writes it: SUM(B3:B9), E4*F4), a number the viewer may change (a price), or a text
// with its links (a product and its shops' pages).
//
// Rules:
//   - a cell's column by its place in its row (A the first); a row's by its place in its sheet
//     (1 the first), as a formula names them.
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

/** a formula over the sheet's cells, as a spreadsheet writes it (without its =) */
export interface Formula {
  readonly formula: string;
}

/** a number the viewer may change (a price): the formulas over it follow */
export interface Input {
  readonly value: number;
  readonly input: true;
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

/** a cell: empty, a text, a number, a formula, a number to change, a text with its links */
export type Cell = undefined | string | number | Formula | Input | Linked;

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
