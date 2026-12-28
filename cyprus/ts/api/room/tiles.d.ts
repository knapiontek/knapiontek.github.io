// ts/api/room/tiles.d.ts: the contract of room/tiles: a room's surfaces to tile and the tiles laid
// on them, counted.
//
// A surface is flat: its tiles are laid in its own x, y, the room's axes with the one across it
// left out (a wall along x: the room's x, h; a wall along y: the room's y, h; a level one: the
// room's x, y), nothing turned, nothing mirrored, so a point the scene gives a surface is the
// room's own numbers. pointOf takes a point of a surface into the room's axes (x, y, h) where it
// is placed. The tiles have no thickness: a surface lies on the face it covers. The point tiles
// are laid from may lie anywhere, in the room or not: rooms laid from one point meet in their
// doorways tile to tile. Knows no house: what the house tells a room comes in, as TileRoom;
// draws nothing.
//
// Rules:
//   - mm; nothing thinner than 1 is tiled; a level limit over a wall along x is in whole mm,
//     down.
//   - a surface's id names it in the scene: f the floor; w1… the walls, in the room's order;
//     b1s0… a casing's faces, b1t its top, b1c1s0… a niche's sides, b1c1f its floor, b1c1t its
//     top.

import type { Box, HalfPlane, Polygon, Rect, Slope, Vec2, Vec3 } from '../core/geometry';
import type { TileModule } from '../library/catalog';

/** an axis of the room */
export type Axis = 'x' | 'y' | 'h';

/** a row's shift along the tiles' length: none, a half, a third, a quarter of a tile */
export type Pattern = 'grid' | 'half' | 'third' | 'quarter';

/** an opening through a wall: its box in the room's axes, its kind (door, window…) */
export interface Opening {
  readonly box: Box;
  readonly kind: string;
}

/** a wall of a room, as the house tells it: along x (at a y) or along y (at an x), the way into
    the room on the other axis, from … to along it, its openings */
export interface RoomWall {
  readonly along: 'x' | 'y';
  readonly at: number;
  readonly inward: 1 | -1;
  readonly from: number;
  readonly to: number;
  readonly openings: readonly Opening[];
}

/** what is built before the tiles: a casing, its box, its niches (boxes in it) */
export interface Casing {
  readonly box: Box;
  readonly niches: readonly Box[];
}

/** a room as its tiles see it: its floor, its ceiling's height, the roof's slopes over it, its
    walls, its doorways (its part of each door, to the door's line), its casings, what is set
    into its floor (its tiles end round it) */
export interface TileRoom {
  readonly floor: readonly Rect[];
  readonly ceilingHeight: number;
  readonly slopes: readonly Slope[];
  readonly walls: readonly RoomWall[];
  readonly doorways: readonly Rect[];
  readonly casings: readonly Casing[];
  readonly setInFloor: readonly Box[];
}

/** a surface to tile: its id in the scene, its name for a person, whose tiles it takes (the
    floor's, the walls'); where it lies: the room's axis it faces along (y: a wall along x; x: a
    wall along y; h: a level one), its place on that axis, the way it faces; in its own x, y:
    what is tiled (rectangles, none over another), what it stays under (the ceiling, the roof's
    slopes) */
export interface Surface {
  readonly id: string;
  readonly name: string;
  readonly tiling: 'floor' | 'walls';
  readonly facesAlong: Axis;
  readonly at: number;
  readonly facing: 1 | -1;
  readonly areas: readonly Rect[];
  readonly limits: readonly HalfPlane[];
}

/** how tiles are laid over a surface, in its x, y: the axis their length runs along, the
    pattern, the point laid from */
export interface Laying {
  readonly lengthAlong: 'x' | 'y';
  readonly pattern: Pattern;
  readonly from: Vec2;
}

/** a piece of a tile laid, in the surface's x, y: its rectangle; the tile it is cut from (its
    row, its column, counted from the point laid from) and that tile's corner; whether all of
    that tile is laid; its outline where a limit cuts it */
export interface TilePiece {
  readonly rect: Rect;
  readonly row: number;
  readonly column: number;
  readonly corner: Vec2;
  readonly whole: boolean;
  readonly outline?: Polygon;
}

/** a surface's tiles counted: what they cover (m², to 0.01), the tiles begun, whole, cut */
export interface TileCount {
  readonly area: number;
  readonly tiles: number;
  readonly whole: number;
  readonly cut: number;
}

/** the smallest piece at each edge of what is tiled, its size across that edge (a whole tile
    there: its own), at the low end and the high end of the surface's x and y */
export interface EdgeCuts {
  readonly low: Vec2;
  readonly high: Vec2;
}

export interface Tiles {
  /** a room's surfaces to tile: its walls (from the floor up to the ceiling or the roof, less
      their openings and what is built against them), its casings' faces toward the room, their
      tops and niches; its floor (with its doorways, less what is built on it or set into it) */
  surfaces(room: TileRoom): readonly Surface[];
  /** what a surface tiles, each area under its limits: its outline, in the surface's x, y */
  outlines(surface: Surface): readonly Polygon[];
  /** the tiles over a surface, laid from the point in every direction, its rows shifted by the
      pattern, under its limits: each piece, and the count */
  lay(surface: Surface, tile: TileModule, laying: Laying):
    { readonly pieces: readonly TilePiece[]; readonly count: TileCount };
  /** for a person to judge the cuts by */
  edgeCuts(pieces: readonly TilePiece[]): EdgeCuts;
  /** a point of a surface, in the room's axes: where the tiles are placed */
  pointOf(surface: Surface, point: Vec2): Vec3;
  /** a pattern's row shift, as a part of a tile: the tiles' look */
  rowShift(pattern: Pattern): number;
  /** the patterns tiles are laid in: a finish's choice */
  patterns(): readonly Pattern[];
}
