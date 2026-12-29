// ts/api/core/sheet.d.ts: the contract of core/sheet: a book of sheets as a spreadsheet has
// them, for the Documents (room/docs, house/docs, app/docs): its columns, its rows, its cells.
// A cell counted carries both what it is (its value, for the page) and how it is counted (its
// formula, as Excel writes it, for the XLSX): both from one function of the module that makes
// the sheet, so the page and the workbook say the same. Knows no project.
//
// Rules:
//   - a formula as Excel writes it, without its '=': other cells by their place (C11, its own
//     sheet; 'Cut list'!$G$26, another; $C$3, a parameter), SUM, ROUND, ROUNDUP; no name of
//     its own, no function of the project's.
//   - a row's place: from 1 (the title's); a column's: A from the first.
//   - an empty cell: undefined; a price not known: an empty cell, never 0.
//   - every operation has a caller: an operation the project does not call is not here.

/** a column: its width (characters), its share of the width left (none: fixed), its least and
    most width; a number's digits after the point (none: up to 3), a fixed place for the point
    (characters from the right), its format as a spreadsheet writes it ('#,##0.00') */
export interface Column {
  readonly width: number;
  readonly share?: number;
  readonly min?: number;
  readonly max?: number;
  readonly digits?: number;
  readonly fix?: number;
  readonly format?: string;
}

/** a link: its text, where it goes (an address; a place in the book: #'Notes'!A12) */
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

/** a number counted: its value, its formula (none: a number given, the workbook's to change:
    a price, a parameter), shown as a percentage (0.15: 15%) */
export interface Counted {
  readonly value: number;
  readonly formula?: string;
  readonly percent?: true;
}

/** a cell: empty, a text, a number, a number counted, a text with its links, a text marked */
export type Cell = undefined | string | number | Counted | LinkCell | MarkCell;

/** a row: what it is (a title, the columns' heads, a category's head, a sum, the grand total;
    none: a row of the sheet), its level in a tree (none: not in one), its cells from the first
    column */
export interface Row {
  readonly kind?: 'title' | 'head' | 'category' | 'sum' | 'grand';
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

/** the module: what the implementation gives */
export interface Sheets {
  /** a column's letters by its index: 0 A, 25 Z, 26 AA */
  letter(column: number): string;
  /** a number as the page shows it: en-GB, its digits (none: up to 3), a percentage to 0.1 */
  shown(value: number, digits?: number, percent?: boolean): string;
}
