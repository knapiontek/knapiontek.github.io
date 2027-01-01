// ts/api/core/plan.d.ts: the contract of core/plan: a 2D plan as SVG, in mm, in the plan's own
// coordinates (u to the right, v down: a point [u, v], a rectangle { x: u's range, y: v's }):
// what a cut meets filled with its material's plan colour or hatch; what lies under the cut
// seen from above (the higher over the lower), what lies over it dashed; doors open with their
// swing; the openings' labels; the rooms' names, numbers and areas; where two rooms meet with
// no wall; chains of dimensions; sheets side by side, each with its title. Knows no project and
// no hierarchy: a view (app/view2d) hands it plan coordinates.
//
// Rules:
//   - mm; a room's area in m², written to 0.01.
//   - what is drawn: SVG's text, each piece a string; an attribute given: SVG's own text.
//   - a line is solid or dashed (dotted: a fine one): what is under the cut solid, what is over
//     it dashed; a dashed line is not drawn where a solid one already is (the same line, to
//     2 mm).
//   - every operation has a caller: an operation the project does not call is not here.

import type { Polygon, Rect, Vec2 } from './geometry';

/** a straight line on the plan: its two ends */
export type Segment = readonly [Vec2, Vec2];

/** a material as a plan colours it (the library's material is one): its colour, its plan
    colour, or hatched: its ground and its lines' colours */
export interface PlanColour {
  readonly color?: string;
  readonly plan?: string;
  readonly hatch?: readonly [string, string];
}

/** what the cut meets: its outline, its material (its plan colour or hatch) */
export interface Section {
  readonly polygon: Polygon;
  readonly material: string;
}
/** a thing seen from above: its outline, its bottom and top; glass: drawn as glass; pieces: a
    figure of rectangles (a worktop) drawn as one, no joints */
export interface Seen {
  readonly polygon: Polygon;
  readonly bottom: number;
  readonly top: number;
  readonly glass?: boolean;
  readonly pieces?: readonly Polygon[];
  /** a fitting of many small details: dotted over the cut */
  readonly fine?: boolean;
}
/** an opening's label ('width/height'): where, pushed out of its wall (a unit direction) */
export interface Label {
  readonly at: Vec2;
  readonly push?: Vec2;
  readonly text: string;
}
/** a room as the plan names it: its rectangles, its number, its name, its area (m²; none: its
    rectangles') */
export interface PlanRoom {
  readonly rects: readonly Rect[];
  readonly number?: number;
  readonly name: string;
  readonly area?: number;
}
/** a door drawn open: its leaf, its hinge, its free edge closed and open, the way it swings */
export interface Door {
  readonly leaf: Polygon;
  readonly hinge: Vec2;
  readonly free: Vec2;
  readonly open: Vec2;
  readonly sweep: 0 | 1;
}
/** a side of a drawing */
export type Side = 'top' | 'bottom' | 'left' | 'right';
/** a sheet of the plan: what it draws (plan mm), its title, its drawing */
export interface PlanSheet {
  readonly extent: Rect;
  readonly title: string;
  readonly drawing: string;
}

/** the plan's sizes (mm): between the sheets and round them, the lines, the labels, the rooms'
    texts, the chains of dimensions */
export interface PlanSize {
  readonly gap: number;
  readonly margin: number;
  readonly side: number;
  readonly head: number;
  readonly foot: number;
  readonly hatch: number;
  readonly title: number;
  readonly titleAt: number;
  readonly line: {
    readonly cut: number; readonly over: number; readonly dash: string; readonly clear: string;
    readonly window: string; readonly hole: string; readonly border: string;
    readonly thin: number; readonly label: number; readonly seen: number;
    /** a dot: its size, as long as the gap after it (half filled), its line's width */
    readonly dot: number;
    /** a dashed line's width, a part of the full line's */
    readonly dashed: number;
  };
  readonly clear: { readonly font: number; readonly inset: number; readonly down: number };
  readonly label: {
    readonly push: number; readonly r: number; readonly font: number; readonly bar: number;
    readonly up: number; readonly down: number;
  };
  readonly room: {
    readonly number: number; readonly name: number; readonly area: number; readonly up: number;
    readonly nameDown: number; readonly areaDown: number;
  };
  readonly dim: {
    readonly off: number; readonly row: number; readonly font: number; readonly text: number;
    readonly tick: number; readonly over: number; readonly small: number;
  };
}

/** a plan's drawer, in its materials' plan colours */
export interface PlanDrawer {
  readonly size: PlanSize;
  /** a rectangle, a line, a text, with SVG's attributes */
  rect(rect: Rect, attributes: string): string;
  line(from: Vec2, to: Vec2, attributes: string): string;
  text(at: Vec2, text: string, attributes: string): string;
  /** the rooms' floor */
  floorArea(rects: readonly Rect[]): string;
  /** what the cut meets, each in its material's plan colour or hatch */
  cut(sections: readonly Section[]): string;
  /** a sheet's solid lines: the sections' edges, the outlines of what is seen under the cut,
      the edges of the polygons given (drawn solid by their caller) */
  solid(sections: readonly Section[], things: readonly Seen[], height: number,
    polygons: readonly Polygon[]): readonly Segment[];
  /** seen from above at the cut's height: under it the lowest first, over it dashed (a fine
      one dotted, its dots spread evenly along each run), not on the solid lines */
  seen(things: readonly Seen[], height: number, solid: readonly Segment[]): string;
  /** a dashed path (closed: a polygon) with SVG's attributes, not on the solid lines */
  dashed(path: Polygon, closed: boolean, attributes: string, solid: readonly Segment[]): string;
  /** doors open: the leaf, its swing dashed */
  doors(doors: readonly Door[]): string;
  /** the openings' labels: a circle, the width over the height */
  labels(labels: readonly Label[]): string;
  /** each room's number, name and area in its largest rectangle */
  rooms(rooms: readonly PlanRoom[]): string;
  /** where two rooms meet with no wall: a thin dash-dot line, not on the solid lines */
  borders(lines: readonly Segment[], solid: readonly Segment[]): string;
  /** a chain of dimensions, as in CAD, outside the box on a side (row 0 the nearest), through
      the points along that side (u for top and bottom, v for left and right) */
  chain(box: Rect, side: Side, row: number, points: readonly number[]): string;
  /** the sheets side by side, each its title over it: one SVG */
  sheets(sheets: readonly PlanSheet[]): string;
}

export interface Plans {
  /** a drawer in these materials' plan colours (a hatch: its ground, its lines; none: its
      colour) */
  drawer(materials: ReadonlyMap<string, PlanColour>): PlanDrawer;
}
