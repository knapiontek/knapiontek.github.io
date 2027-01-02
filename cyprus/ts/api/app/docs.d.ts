// ts/api/app/docs.d.ts: the contract of app/docs: the Documents' view: the book of what is shown
// (the house, a room) as sheets (core/sheet), and the book as an XLSX file. The book: the
// sheets of the house (house/docs: Rooms, Tiles, Doors, Products, Notes) or of a room (room/docs:
// Estimate, Cut list, Notes; none: no cabinets), and every view's two: Elements (the tree of
// what is shown, each node where it is in its parent, its size) and Test (a row a check: what it
// checks, what it found, numbered, ✓ or ✗). The sheets are their modules'; here only the two
// and how a book is shown and written.
//
// Rules:
//   - a mark: ✓ (green) nothing to correct; ✗ (red) and how many to correct, listed under it.
//   - the XLSX: the same cells; a number counted with its formula, live (its value written
//     with it); a text with links: its first link the cell's; a mark as its text.
//   - Elements: each node a row, under it its boards (each as the cut list names it, its board,
//     its box in the node's axes).
//   - its screen: the pieces 'docs' and 'sheet' and the part sheetView(docs), added on import:
//     a tab a sheet, the sheet's table; a tree's rows open and closed, only those shown made
//     (a row opened: its children made then); a link into the book opens its sheet at its row;
//     read only (to try other numbers: the XLSX).
//   - every operation has a caller: an operation the project does not call is not here.

import type { Check, TreeNode } from '../core/hierarchy';
import type { Book } from '../core/sheet';
import type { DocsById } from '../house/docs';
import type { House, HouseNode, ModelFile, RoomFilesById } from '../house/assembly';
import type { Catalog } from '../library/catalog';
import type { Room, RoomNode } from '../room/assembly';
import type { CabinetsFile } from '../room/cabinets';
import type { DocsFile } from '../room/docs';

/* ================= WHAT IS SHOWN ================= */

/** what the book is of: the house (its model, its rooms' files, as assembled, their docs files,
    its checks), or a room (its id and name, as assembled, its location in the house
    (its place's), its node in the house's tree (its Elements start at it), its design and
    its docs file (none: no Documents of its own), its checks); checks: of what the caller made
    (the room, the house's solids, the finish); the book adds the cabinets' and the docs
    files', each by its module */
export type Scope =
  | { readonly kind: 'house'; readonly model: ModelFile; readonly files: RoomFilesById;
    readonly house: House; readonly docs: DocsById; readonly checks: readonly Check[] }
  | { readonly kind: 'room'; readonly id: string; readonly name: string; readonly room: Room;
    readonly location: string;
    readonly tree: TreeNode<HouseNode | RoomNode>; readonly design?: CabinetsFile;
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
      the house: Rooms, Tiles, Doors, Products, Notes, Elements, Test;
      a room: Estimate, Cut list, Notes (its docs file's and its cabinets'), Elements, Test */
  bookOf(shown: Scope, catalog: Catalog): Book;
  /** a book written as an XLSX file, its formulas live (in the browser: downloaded; SheetJS,
      read on the first) */
  saveXlsx(book: Book, file: string): Promise<void>;
}
