// ts/api/room/docs.d.ts: the contract of room/docs: a room's Documents, counted from the room
// as assembled (room/assembly), never written down: its cut list (the pieces of board its
// cabinets are cut from, the same pieces together, a block for each kind or board), its
// estimate (each thing bought: how many, counted from what, where it stands, its price), its
// notes. One estimate for a room or for many: the house's is its rooms' together (house/docs),
// each board bought whole once for them all. Its cabinets or its scene changed, its Documents
// follow: a carcass more, its pieces, its hinges, its screws more.
//
// What the room does not know is its docs file's (room/<id>.docs.json): which edge banding goes
// with which board, who cuts the sheets, which product each counted rule buys and how many a
// thing (18 confirmats a carcass), what is bought beyond the model (a plug, a duct), the notes.
// Plain data: no formula, no placeholder; a note's text is plain text, its refers the things it
// is about (a carcass, a place, a product), checked: one not in the room, the note marked.
//
// Rules:
//   - mm; an area in m², a length of banding or cutting in m (all of a row's pieces).
//   - an estimate's quantity as counted, in the product's unit; a pack (1000 screws) bought
//     whole: the things counted up to whole packs; a measure (m², m) as counted, to 0.01: no
//     waste, no reserve. A price not known: no value, out of the sums.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Check } from '../core/hierarchy';
import type { Vec2 } from '../core/geometry';
import type { Catalog, Product } from '../library/catalog';
import type { Room } from './assembly';
import type { Cutout, Edge, Piece } from './cabinets';

/** a row of the cut list: the same pieces together (one name, board, size, finished edges,
    lacquer): its name (a front: what it does: a door, a drawer front …), its board (none: a
    plasterboard), its size (the longer first, its edges turned with it; a front: width ×
    height), its finished edges, its lacquer; how many, where (a carcass, a place; ' ×2' for
    two there), the cut-outs in them; their area, their banding, their cutting (each piece's
    length and width) */
export interface CutRow {
  readonly name: string;
  readonly board?: string;
  readonly size: Vec2;
  readonly edges: readonly Edge[];
  readonly lacquer?: Piece['lacquer'];
  readonly count: number;
  readonly where: readonly string[];
  readonly cutouts: readonly Cutout[];
  readonly area: number;
  readonly banding: number;
  readonly cutting: number;
}

/** a block of the cut list: what it holds (fronts, strips, plinths, front panels, wall panels,
    worktops, end panels, plasterboard; else every other piece of one board, named by the first
    use of that board: carcass, drawerBox, backPanel …), its board (none: of several, or a
    plasterboard), its code (FR, KO …: a row's label is FR-01), its rows (fronts by what they
    do; others by name, the longest first), its sums */
export interface CutBlock {
  readonly id: string;
  readonly board?: string;
  readonly code: string;
  readonly rows: readonly CutRow[];
  readonly count: number;
  readonly area: number;
  readonly banding: number;
  readonly cutting: number;
}

/* ================= THE DOCS FILE ================= */

/** a rule of counting: what it counts from (each the room's, its cabinets', its cut list's) */
export type Rule =
  | 'confirmats' | 'carcassBrackets'         // the carcasses
  | 'drawerScrews' | 'drawerOpeners'         // the drawers, every kind
  | 'hangers'                                // the carcasses hung on the wall
  | 'wallBrackets' | 'wallAnchors' | 'bracketScrews'   // the wall brackets of the back strips
  | 'backScrews'                             // the backs' m²
  | 'jointScrews' | 'insideScrews'           // the joints' m: screwed, from inside
  | 'dummyBrackets'                          // the dummy fronts
  | 'plinthClips'                            // the legs placed
  | 'cutleryTrays'                           // the inner drawers
  | 'worktopJoints'                          // the end panels
  | 'udProfiles' | 'cdProfiles'              // the plasterboard casing's profiles' m
  | 'cornerBead' | 'seal'                    // the casing's outer edges' m
  | 'plasterboard';                          // the casing's m² (its cut list's)
/** a rule's product, how many of it a thing it counts (assumed: shown so) */
export interface Rate {
  readonly product: string;
  readonly per: number;
}
/** a thing bought the model does not hold: its product, how many, what for */
export interface Extra {
  readonly product: string;
  readonly quantity: number;
  readonly use: string;
}
/** a note: its topic, what to know, what is assumed, what is to decide (each plain text), the
    things it is about (a carcass K25, a place G1[7], a product's key) */
export interface DocsNote {
  readonly topic: string;
  readonly description?: string;
  readonly assumed?: string;
  readonly decide?: string;
  readonly references?: readonly string[];
}
/** room/<id>.docs.json: the edge banding of each board, the service cutting the sheets, the
    rules' products, the extras, the notes by group */
export interface DocsFile {
  readonly banding: { readonly [board: string]: string };
  readonly cutting?: string;
  readonly rates: { readonly [rule in Rule]?: Rate };
  readonly extras: readonly Extra[];
  readonly notes: readonly { readonly name: string; readonly notes: readonly DocsNote[] }[];
}

/* ================= THE ESTIMATE, THE NOTES ================= */

/** a room and its docs file (none: a room with no cabinets: its products, its tiles counted) */
export interface EstimateRoom {
  readonly id: string;
  readonly room: Room;
  readonly docs?: DocsFile;
}
/** a thing bought: its product (its name and spec, its group), what for, how many in its unit,
    its price, its value (none: no price known); how its quantity was counted, a line a source
    ('room_356: the model: 31 placed', 'room_356: cut list KO: 35.98 m²', 'bathroom_5: assumed:
    12 a thing × 2 drawers', 'the house: the docs file'); where each placed stands (its room,
    its node's path: 'bathroom_5/downlight1'; none: counted, not placed) */
export interface EstimateItem {
  readonly product: Product;
  readonly use?: string;
  readonly quantity: number;
  readonly unit: string;
  readonly price?: number;
  readonly value?: number;
  readonly basis: readonly string[];
  readonly where: readonly string[];
}
/** a group of the library's (boards, hardware …): its items, the sum of their values */
export interface EstimateCategory {
  readonly name: string;
  readonly items: readonly EstimateItem[];
  readonly sum: number;
}
/** an estimate: its categories in the library's order, its total; the items with no price */
export interface Estimate {
  readonly categories: readonly EstimateCategory[];
  readonly total: number;
  readonly unpriced: number;
}
/** a note as the room has it: each thing it refers to, found in the room or not */
export interface Note {
  readonly topic: string;
  readonly description?: string;
  readonly assumed?: string;
  readonly decide?: string;
  readonly references: readonly { readonly id: string; readonly found: boolean }[];
}
/** a group of notes */
export interface NoteGroup {
  readonly name: string;
  readonly notes: readonly Note[];
}

export interface RoomDocs {
  /** a room's docs file */
  read(url: URL): Promise<DocsFile>;
  /** a room's cut list: its cabinets' pieces, a block for each kind or board (none: no
      cabinets) */
  cutList(room: Room): readonly CutBlock[];
  /** the estimate of rooms (one, or the house's), and what else is bought (the house's doors):
      their boards (by the cut lists: m², a sheet's share, metres; all the rooms' together,
      then whole), their banding and cutting, every product standing in them, the rules
      counted, their tiles as laid, their extras */
  estimate(rooms: readonly EstimateRoom[], extras: readonly Extra[], catalog: Catalog): Estimate;
  /** a room's notes, each thing they refer to checked: a carcass, a place, a node of the room,
      a product of its estimate */
  notes(room: Room, docs: DocsFile, estimate: Estimate): readonly NoteGroup[];
  /** the check of rooms' notes (one room, or the house's): each thing referred to and not
      found, 'room: topic: id' */
  check(rooms: readonly { readonly id: string; readonly notes: readonly NoteGroup[] }[]): Check;
}
