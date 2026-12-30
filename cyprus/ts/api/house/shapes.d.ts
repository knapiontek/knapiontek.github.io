// ts/api/house/shapes.d.ts: the contract of house/shapes: what is drawn of the house, and the
// house's check of its solids.
//
// What is drawn: every element a solid cut by the roof, by what it names in its cuts and by the
// openings, split between the floors at the house's split, the facade's finishes over its EPS;
// the roof's two slopes less what cuts it and the roof windows; the windows and the outer doors
// (frames, bars, glass, leaves with their grooves and handles), the inner doors (frame, leaf,
// handles, the leaf on its hinge); the stair's treads; the site's lawn round the house's
// footprint (the box round its elements) and its surfaces on the lawn. Each part given to its
// node, in the node's own axes: the node's shape, by the node's id.
//
// The house's model in 3D: the house's tree, each node with what is drawn of it (the house's
// shapes, its rooms' cabinets, products, casings, tiles), its layer and floor as it lies, the
// rooms' fittings in the room's metal: what the views show.
//
// The house's own check: no solid of the house in another, nor in what stands in a room.
//
// The model (model.json) is house/assembly's: its types, the house assembled from it (its tree,
// its rooms); the shapes are drawn of it, a node's by its id (the tree knows no shape).
//
// Rules:
//   - mm, in the house's axes (house/assembly), but a part: in its node's.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Range, Solid } from '../core/geometry';
import type { Check } from '../core/hierarchy';
import type { CoatPart, Model3d, Mover } from '../library/shapes';
import type { House, ModelFile, RoofFaces } from './assembly';

/** a part of the house drawn: its solid, in its node's axes; its look (a material's key), its
    cut faces' look, the floor it is drawn with; its layer (none: its node's); the facade's
    finish on its faces (coats: the EPS facing the air, a finished element's own; none: none);
    drawn without its edges (glass, a frame's bars); the moving part it moves with; the roof's:
    its faces' looks by side, its eaves (y, its axes) */
export interface HousePart {
  readonly solid: Solid;
  readonly material: string;
  readonly cap: string;
  readonly floor: string;
  readonly layer?: string;
  readonly coats?: readonly CoatPart[];
  readonly edges?: false;
  readonly mover?: string;
  readonly faces?: RoofFaces;
  readonly eaves?: Range;
}

/** a node of the house as drawn: its parts (none: an outer door, drawn by its leaves and
    windows), its moving parts (none: nothing moves) */
export interface HouseShape {
  readonly parts: readonly HousePart[];
  readonly movers: readonly Mover[];
}

/** the shapes of the site and its house, by node id: the site (its lawn, its surfaces), every
    element, opening, leaf, roof window, the roof, the stair */
export type ShapesById = { readonly [node: string]: HouseShape };

export interface HouseShapes {
  /** the shape of every node drawn: the site's, its house's */
  shapes(file: ModelFile): ShapesById;
  /** the house in 3D: its tree (house/assembly), each node with what is drawn of it: the house's
      shapes; a room's cabinets (their boards as boards, their hardware, their products), its
      products, its casings, its tiles, the parts in the fittings' metal in the room's; each
      node's layer and floor (its own, else the nearest above it); a room's groups of cabinets,
      its furniture (its groups, its products) */
  model3d(house: House, shapes: ShapesById): Model3d;
  /** the house's own check: no solid of the house (its elements, the roof, the openings, the
      stair, the site: its shapes) in another, nor in what stands in a room (a door in a
      fixture); what stands in a room against itself is the room's own check (room/assembly) */
  check(house: House, shapes: ShapesById): Check;
}
