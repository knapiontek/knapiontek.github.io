// ts/api/room/docs.d.ts: the contract of room/docs: a room's Documents as sheets (core/sheet):
// its Estimate, its Cut list, its Notes; from the room as assembled (room/assembly: its
// cabinets built, the same that the 3D and the 2D show; its tiles laid), the library and its
// docs file. Never written down: the cabinets changed, the sheets follow (a carcass more: its
// pieces on the cut list, its confirmats in the estimate). The app shows them and writes them
// as a workbook (app/docs).
//
// What the model and the library do not say is the docs file's (room/<id>.docs.json): the
// estimate's things by category (each a product or a board of a use, what it is for, how many
// is counted from what), the cut list's blocks (their codes, their titles), the parameters
// (the waste, the sheet, the reserve) and the rates (18 confirmats a carcass), the notes.
// Its texts plain: no placeholder, no formula; the designer keeps them true to the design.
//
// The Cut list: a block a kind of part (fronts, strips, plinths …) or a board (carcass,
// drawerBox …: every other part of the board of that use), in the file's order; a row the
// same parts (one name, size, banding, lacquer): its label (KO-16-07: the block's code, the
// room's location, the row's number: unique in the house), its name (a front's: what
// it does, the file's words), its sizes (the longer first, its edges turned with it; a front:
// width × height), how many finished edges along each (0, 1, 2: banded, or lacquered), its m²,
// how many, its banding (the banded edges' length × how many), its cuts (a block of boards cut
// to size: (length + width) × how many), its cut-outs (CS 680×420 @ 110x20: its code, its size,
// its left back corner (round: its centre) from the left end and the back), where (K12, G1[7];
// ' ×2' for two there); a sum a block. Over the blocks: the title, the file's note, the legend
// (the labels, each cut-out's kind and size, the notation).
//
// The Estimate: the parameters (the waste, the sheet; each a cell the formulas refer to), then
// a category a row with its sum, its things numbered: name, spec, what for, how many, unit,
// price, value (how many × price, to 0.01; no price: none), the shops' links;
// the sums of the furniture and of the appliances, the reserve (a share of the furniture), the
// total; what is not included. A quantity counted (Quantity): one shape, its parts the file's:
// the sum of its terms, times its factors, times 1 + its allowance, over its per, rounded up to
// its digits; each term a source of the room (a block's m², cuts, banding, length; a count of
// the cabinets; the tiles' area; a setting), a rate, a parameter or a number. Its value and its
// formula from the same terms: in the formula a block's m², cuts, banding are the Cut list's
// sums, the waste and the sheet the Estimate's cells; the rest their values.
//
// The Notes: a section a row (A. B. …), its notes numbered on through the sections: topic,
// description (with its links), what is assumed, what is to decide. A note stands on its own:
// it says what it is about in its words (the sink, its trap); nothing refers to it, it refers
// to nothing of the file (a reference not kept true is lost).
//
// Rules:
//   - mm; an area in m², banding and cuts in m; money in zł (PLN), to 0.01.
//   - a price not known: no value, out of the sums (never 0).
//   - what the file names and the room has not (a block, a source, a rate, a product):
//     a fault, its cell NaN (shown –); the sheets still made.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Check } from '../core/hierarchy';
import type { Sheet } from '../core/sheet';
import type { Catalog, Options } from '../library/catalog';
import type { Room } from './assembly';
import type { CabinetsFile, Use } from './cabinets';

/* ================= THE DOCS FILE ================= */

/** a front's name on the cut list: the first of these of its component's type and one of its
    tags (none: any); none of them: its type */
export interface FrontName {
  readonly type: string;
  readonly tags?: readonly string[];
  readonly name: string;
}

/** a block of the cut list: its id (a kind's: fronts, strips, plinths, frontPanels, wallPanels,
    worktops, endPanels, plaster; else a use, its board's parts), its code (FR), its title, its
    heads over the name, the sizes, how many (none: Part, Length, Width, Qty), cut to size */
export interface Block {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly heads?: readonly [string, string, string, string];
  readonly cut?: true;
}

/** a term: a source, a rate, a parameter (see Quantity), a number; or the product of these */
export type Term = string | number | readonly (string | number)[];

/** how many, counted: (the sum of) its terms, times each factor, times 1 + its allowance, over
    its per, rounded up to its digits (none: as counted). A source: a block's m2, cut, edge,
    length ('carcass.m2'); a count of the cabinets ('count.placed.hinge', 'count.drawers.drawer',
    'count.tags.bins'; 'count.runners.350': the drawers of board by their runners' length); the
    tiles' area ('tiles.floor', 'tiles.walls'); a
    setting ('setting.plasterboard.layers'); a rate ('rate.confirmatsPerCarcass'); a parameter
    ('waste', 'sheet') */
export interface Quantity {
  readonly of: readonly Term[];
  readonly times?: readonly Term[];
  readonly allowance?: Term;
  readonly per?: Term;
  readonly up?: number;
}

/** a thing to buy: its id, its product (its options) or the board of a use (then its name and
    spec its own), its spec added to its product's, what it is for, how many (a number: given) */
export interface Item {
  readonly id: string;
  readonly product?: string;
  readonly options?: Options;
  readonly material?: Use;
  readonly name?: string;
  readonly spec?: string;
  readonly use?: string;
  readonly quantity: number | Quantity;
}

/** a category: its name, of the appliances (none: of the furniture), its things */
export interface Category {
  readonly name: string;
  readonly appliances?: true;
  readonly items: readonly Item[];
}

/** a note: its topic, its description, what is assumed, what is to decide, its links */
export interface DocsNote {
  readonly topic: string;
  readonly description?: string;
  readonly assumed?: string;
  readonly decide?: string;
  readonly links?: readonly { readonly name: string; readonly url: string }[];
}

/** room/<id>.docs.json: the Estimate's page (its heading, its info, what is not included), the
    parameters (the waste, the sheet's area and its label, the reserve), the rates, the fronts'
    names, the Cut list's title and note, its blocks, the categories, the notes by section */
export interface DocsFile {
  readonly page: { readonly heading: string; readonly info: string;
    readonly excluded: readonly string[] };
  readonly params: { readonly waste: number; readonly sheet: number; readonly sheetLabel: string;
    readonly reserve: number };
  readonly rates: { readonly [name: string]: number };
  readonly fronts: readonly FrontName[];
  readonly cutList: { readonly title: string; readonly note: string };
  readonly blocks: readonly Block[];
  readonly categories: readonly Category[];
  readonly notes: readonly { readonly name: string; readonly notes: readonly DocsNote[] }[];
}

/* ================= THE MODULE ================= */

/** a room's sheets: Estimate, Cut list, Notes; the faults of its docs file */
export interface RoomSheets {
  readonly sheets: readonly Sheet[];
  readonly faults: readonly string[];
}

export interface RoomDocs {
  /** a room's docs file read and checked (its format, its version, every field of its kind) */
  read(url: URL): Promise<DocsFile>;
  /** a room's sheets, of its design as assembled in it (none assembled: none, a fault); its
      location (the house's: houses.location) in its labels */
  sheets(room: Room, design: CabinetsFile, docs: DocsFile, catalog: Catalog, location: string):
    RoomSheets;
  /** the check of rooms' docs files (one room, or the house's): each fault, 'room: fault' */
  check(rooms: readonly { readonly id: string; readonly faults: readonly string[] }[]): Check;
}
