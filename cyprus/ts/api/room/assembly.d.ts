// ts/api/room/assembly.d.ts: the contract of room/assembly: a room assembled from its scene.
//
// A room's scene (its file, edited by Finish) says where its things stand: each group of its
// cabinets (room/cabinets assembles them; they know no room), each fixture (a product of the
// library: a WC, a mirror, a shower), what the owner builds (a casing: a box less its niches),
// its lamps (products too), the room's one metal and its tiles (laid by room/tiles). The house
// tells a room its shell: its floor, its walls and their openings, its ceiling, the roof's
// slopes over it, its doorways. Assembled, a room is its nodes (under its own node, in its axes),
// its cabinets (assembled once: the documents take them), its tiles laid and counted, and the
// problems found.
//
// A room's axes: right-handed, h up, zero at its floor's corner as the house gives it. A thing's
// offset: from the room's zero; its turn: quarter turns by the way it faces (Facing).
//
// A fixture is asked of its product by what the scene gives it: a hand, as a glass door; else
// as a fixture, in its size. A lamp: a shade's height, as a pendant; else as a downlight.
//
// Rules:
//   - mm. A scene's sizes as written.
//   - a fault in the scene (a product not in the library or not of its kind, a surface tiled
//     that the room has not or one not given its point, a group placed that the design has not)
//     throws, saying where. A fault in the cabinets' components is a problem (room/cabinets).
//     A group of the design the scene does not place is not drawn.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Box, Frame, Solid, Vec2, Vec3 } from '../core/geometry';
import type { Check, TreeNode } from '../core/hierarchy';
import type { Catalog, ProductRef, Product } from '../library/catalog';
import type { Hand, Part, Shape, Size } from '../library/shapes';
import type { CabinetNode, Cabinets, CabinetsFile, Problem } from './cabinets';
import type { EdgeCuts, Pattern, TileCount, TileRoom } from './tiles';

/* ================= WHAT THE HOUSE TELLS A ROOM ================= */

/** a room's shell, in its axes: its id; its floor, its ceiling's height, the roof's slopes over
    it, its walls with their openings, its doorways (its part of each door, to the door's line) */
export interface RoomShell extends Omit<TileRoom, 'casings' | 'setInFloor'> {
  readonly id: string;
}

/* ================= THE SCENE ================= */

/** the way a thing faces: its fronts toward the room's south (−y), east (+x), north (+y), west
    (−x); its turn 0, 1, 2, 3 quarter turns */
export type Facing = 'S' | 'E' | 'N' | 'W';

/** a group of the room's cabinets placed: its number in the design; its zero (at the wall, its
    left end, on the floor) offset from the room's on the plan, the way its fronts face */
export interface GroupPlacement {
  readonly group: number;
  readonly offset: Vec2;
  readonly front: Facing;
}

/** a product standing in the room: its id in the room, its product; its anchor's offset from
    the room's zero, the way it faces, its layer; its size over its maker's (a casing's frame as
    deep as built, a pipe as long as laid); set into the floor (the floor's tiles end round it);
    a glass door's hand (none: not a glass door) */
export interface SceneFixture extends ProductRef {
  readonly id: string;
  readonly offset: Vec3;
  readonly front: Facing;
  readonly layer: string;
  readonly size?: Partial<Size>;
  readonly inFloor?: boolean;
  readonly hand?: Hand;
}

/** a lamp: its id in the room, its product; its place on the plan (under the ceiling, or
    hanging), a pendant's shade's height from the floor (none: a downlight) */
export interface SceneLamp extends ProductRef {
  readonly id: string;
  readonly offset: Vec2;
  readonly shadeHeight?: number;
}

/** what the owner builds: its id, its name for a person, its box less its niches (boxes in it),
    in the room's axes; under the roof's slopes, cut along them; its material */
export interface SceneCasing {
  readonly id: string;
  readonly name: string;
  readonly box: Box;
  readonly niches: readonly Box[];
  readonly material: string;
}

/** where a surface's tiles are laid from: the surface's id, the point in its x, y */
export interface SurfaceStart {
  readonly surface: string;
  readonly from: Vec2;
}

/** a room's tiles on the floor or the walls: their product, their size (one of its formats;
    none: its own), the axis their length runs along, their pattern, their joint (none: the
    product's), each surface's point they are laid from (every surface tiled, none other), the
    grout's colour (#rrggbb) */
export interface Tiling extends ProductRef {
  readonly size?: Vec2;
  readonly lengthAlong: 'x' | 'y';
  readonly pattern: Pattern;
  readonly joint?: number;
  readonly starts: readonly SurfaceStart[];
  readonly grout: string;
}

/** a room's tiles: the floor's, the walls' (none: not tiled) */
export interface SceneTiles {
  readonly floor?: Tiling;
  readonly walls?: Tiling;
}

/** a room's own files: its scene, its cabinets (none: it has none) */
export interface RoomFiles {
  readonly scene: SceneFile;
  readonly cabinets?: CabinetsFile;
}

/** a room's scene file (data/room/<room>.scene.json): its metal (a material of the library: its
    fittings' and taps'), its tiles, its cabinets' groups placed, its fixtures, its casings, its
    lamps (none: none of them) */
export interface SceneFile {
  readonly metal?: string;
  readonly tiles?: SceneTiles;
  readonly cabinets?: readonly GroupPlacement[];
  readonly fixtures?: readonly SceneFixture[];
  readonly casings?: readonly SceneCasing[];
  readonly lamps?: readonly SceneLamp[];
}

/* ================= A ROOM ASSEMBLED ================= */

/** a product placed in the room (a fixture, a lamp): what it is, its name, its layer, how it is
    drawn (from its kind; a lamp's lights in it) */
export interface FixtureNode {
  readonly kind: 'fixture';
  readonly name: string;
  readonly layer: string;
  readonly product: Product;
  readonly shape: Shape;
}

/** a casing: its name, its parts (a box less its niches, cut under the slopes), in its axes */
export interface CasingNode {
  readonly kind: 'casing';
  readonly name: string;
  readonly layer: 'casings';
  readonly parts: readonly Part[];
}

/** how tiles look where they lie: their product, their size across a face (along its x, y),
    their joint, a row's shift (a part of a tile's length), the axis their length runs along,
    the grout's colour; the point they are laid from, in the room */
export interface TileLook {
  readonly product: string;
  readonly size: Vec2;
  readonly joint: number;
  readonly shift: number;
  readonly lengthAlong: 'x' | 'y';
  readonly grout: string;
  readonly from: Vec3;
}

/** a face tiled: its outline in the room, the way it faces, how its tiles look (tiles have no
    thickness: a face where they lie) */
export interface TileFace {
  readonly points: readonly Vec3[];
  readonly normal: Vec3;
  readonly look: TileLook;
}

/** a room's tiles on the floor or on the walls (the casings' too) */
export interface TilesNode {
  readonly kind: 'tiles';
  readonly name: string;
  readonly layer: 'floorTiles' | 'wallTiles';
  readonly faces: readonly TileFace[];
}

/** a node under a room: its cabinets' (a group, all in it), a fixture, a casing, its tiles */
export type RoomNode = CabinetNode | FixtureNode | CasingNode | TilesNode;

/** a surface's tiles as laid: its id, its name, the point laid from, the least piece at each
    edge */
export interface TileSurface {
  readonly id: string;
  readonly name: string;
  readonly from: Vec2;
  readonly cuts: EdgeCuts;
}

/** a room's tiles laid on the floor or the walls: the tiling, all counted, each surface */
export interface TileLaying {
  readonly where: 'floor' | 'walls';
  readonly tiling: Tiling;
  readonly count: TileCount;
  readonly surfaces: readonly TileSurface[];
}

/** a room assembled: its nodes (under its own node, in its axes), its metal, its cabinets
    (assembled once), its tiles laid, the problems found (its cabinets' components') */
export interface Room {
  readonly nodes: readonly TreeNode<RoomNode>[];
  readonly metal?: string;
  readonly cabinets?: Cabinets;
  readonly laid: readonly TileLaying[];
  readonly problems: readonly Problem[];
}

/* ================= ITS CHECK: NO SOLID IN ANOTHER ================= */

/** a solid where a check looks: what it is (its node's path from where the check looks, its
    layer), the solid there; the product it is of (none: a board, a casing; a product's parts
    meet each other, drawn as one) */
export interface RoomSolid {
  readonly what: string;
  readonly layer: string;
  readonly solid: Solid;
  readonly product?: string;
}

/* ================= THE MODULE ================= */

export interface Rooms {
  /** a scene file read and checked (its format, its version, every key known, each id once) */
  read(url: URL): Promise<SceneFile>;
  /** a scene file as its text: a field a line; each placement, fixture, casing, lamp and
      tiling an entry a line */
  stringify(scene: SceneFile): string;
  /** a room assembled: in its shell, as its scene places them, its cabinets of the design (none:
      the scene places none), the products of the catalog */
  assemble(shell: RoomShell, scene: SceneFile, design: CabinetsFile | undefined,
    catalog: Catalog): Room;
  /** what stands in a room as solids, where the room is (its frame) and named from where the
      check looks (its path there, '' at the room): what is a box or an extrusion along x
      (boards, fronts, worktops, casings, the bodies of products); not what is round or flat
      (library/shapes: solid), nor tiles (they have no thickness) */
  solids(room: Room, frame: Frame, path: string): readonly RoomSolid[];
  /** the solids that meet, 1 or more each way: each pair, 'what layer × what layer', in their
      order; not two of one product, nor a casing and what it hides (a WC's frame, the riser);
      keep: which pairs count */
  meetings<Placement extends RoomSolid>(solids: readonly Placement[],
    keep: (first: Placement, second: Placement) => boolean): readonly string[];
  /** a room's own check: no solid in another of what stands in it, each meeting listed, the
      accepted ones too (two plinths crossing in a corner, a loose shelf at a hinge post) */
  check(room: Room): Check;
}
