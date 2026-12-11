// ts/library/catalog.ts: the library as the other modules see it: one object, asked by key.
// The products' own types (a hinge's cup, a trap's ranges …) stay inside: a room never reads a product's fields, it asks.
// Every product is checked when the library opens: a product its drawing cannot draw throws there, not later.

import type { Box, Shape, Vec } from './shapes';

/** a product's key, a material's, a texture's, a shop's: as the JSON names them */
export type Key = string;
/** what is chosen of a product: an option's value by its field (metal: 'brass', length: '450') */
export type Chosen = Record<string, string>;
export type Group = 'appliances' | 'boards' | 'building' | 'fasteners' | 'hardware' | 'sanitary' | 'services' | 'tiles';

/** a product as sold: what the documents and the estimate show */
export interface Item {
  key: Key;
  group: Group;
  name: string;
  code?: string;
  decor?: string;
  spec?: string;
  unit: string;
  /** zł gross per unit; null: not known */
  price: number | null;
  /** YYYY-MM */
  priced?: string;
  shop?: Key;
  madeToMeasure: boolean;
  links: { name: string; url: string }[];
}

/** how a material or a product's face looks */
export interface Look {
  color?: string;
  /** a texture's key: a decor's, a tile's photo */
  texture?: Key;
  roughness: number;
  metalness: number;
  opacity: number;
  /** 2D: its fill */
  plan?: string;
}

/** a photo: the mm it covers [x, y], its faces as data URLs */
export interface Texture { size: [number, number]; faces: string[] }

/** what the room decides where it places a product; the library throws, naming the field, when its drawing needs one not given */
export interface Place {
  hand?: 'left' | 'right' | 'lying';
  /** the room's sizes over the maker's, and the space a fitting fits in */
  width?: number;
  depth?: number;
  height?: number;
  /** a door's gap before the carcass, a hinge's edge, an oven's feet, the worktop under a hood */
  gap?: number;
  edge?: number;
  feet?: number;
  worktop?: number;
  /** a shower door */
  opens?: 'in' | 'out';
  /** a trap under its drain */
  drop?: number;
  reach?: number;
  toWall?: number;
}

/** a board as the cabinets cut it */
export interface Sheet { thickness: number; depth: number; frameWidth: number; lacquered: boolean; factoryEdges: string[] }

/** a tile as laid: len ≥ wid; the sizes it is made in */
export interface TileSize { len: number; wid: number; joint: number; formats: [number, number][] }

/** an appliance in its place, heights from its anchor */
export interface Fit { bodyH0: number; bodyH1: number; fasciaH0?: number; fasciaH1?: number; doorH0?: number; doorH1?: number }

export interface Library {
  /* lists */
  groups(): Group[];
  products(group: Group): Key[];
  materials(): Key[];

  /* by key */
  item(key: Key, chosen?: Chosen): Item;
  material(key: Key): Look;
  /** a board's, a tile's face */
  look(key: Key, chosen?: Chosen): Look;
  texture(key: Key): Promise<Texture>;
  shop(key: Key): { name: string };

  /* geometry */
  shape(key: Key, chosen?: Chosen, place?: Place): Shape;
  /** [width, depth, height]: the room's sizes over the maker's */
  body(key: Key, chosen?: Chosen, place?: Place): Vec;

  /* the makers' rules */
  sheet(key: Key): Sheet;
  /** none: its own size */
  tile(key: Key, size?: [number, number]): TileSize;
  appliance(key: Key, place?: Place): Fit;
  /** the hole in the worktop for a sink, a hob; a sink's drain from its anchor */
  cutout(key: Key): { width: number; depth: number; drain?: Vec };
  /** a basin's hole, from its anchor */
  basinHole(key: Key, chosen: Chosen | undefined, kind: 'tap' | 'drain'): Vec;
  /** a trap under a drain y from the wall; null: the drain too near the wall */
  trap(key: Key, y: number): Place | null;
  /** where the hinges of a door go, clear of the shelves and the pins' holes; null: a door higher than the maker's last row */
  hinge(key: Key, door: { h0: number; h1: number }, shelves: { at: number[]; thickness: number }, pins: Vec[]):
    { heights: number[] | null; post: number; angle: number };
  /** a drawer of a system: the lift of its bottom, its boards (bottom, back) for an inside width */
  drawer(key: Key, onBottom: boolean, width: number, boards: number): { lift: number; boards: [Box, Box]; length: number; innerGap?: number };
  /** runners, a pull-out shelf's: as long as they, their gap each side */
  runners(key: Key, chosen?: Chosen): { length: number; gap: number };
}

/** the library, its files read and every product checked */
export declare function openLibrary(): Promise<Library>;
