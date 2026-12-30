// ts/api/app/view3d.d.ts: the contract of app/view3d: the 3D view (the menu's 3D): a branch of a
// model in 3D (library/shapes: Model3d) in three.js. Every solid of the branch (its parts as
// solids: a box, an extrusion along x, a solid already made) is welded with the rest
// (core/surfaces): a face against a face of its own group is gone, what lies against another
// group is its raw material, seen while that group is hidden; the pieces batched into a mesh a
// group and look; edges from the topology: no line on a seam, a corner always. The other forms
// (a cylinder, a tube, a text) are meshes of their own. The tiles a texture on what they lie on.
// The moving parts turn or slide; the walk goes where one may stand (core/walk); the lamps light
// at night. Knows no house and no room: what the model says. Without a canvas it builds the
// scene only (a test).
//
// Rules:
//   - mm in the model; three.js in metres, its axes ours (x East, y North, h up: three's z).
//   - a group: a layer, a floor, a group of cabinets (its path), the room a furniture stands in
//     (its path); a mesh, a line, a light of one group shows while its group shows.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Group, LineSegments, Mesh, PerspectiveCamera } from 'three';
import type { Hierarchy } from '../core/hierarchy';
import type { Sun } from '../core/ui';
import type { Walker } from '../core/walk';
import type { Catalog } from '../library/catalog';
import type { Model3dNode, Mover, Slide, TileLook } from '../library/shapes';

/* ================= THE SETTINGS (app.json: view) ================= */

/** the view's light: exposure; the sun (its shadow's reach, m); the sky (its gradient, top to
    bottom); the fog (mm); the clouds' factors of the sun, the sky and the shadow's blur at full
    cloud */
export interface Light {
  readonly exposure: number;
  readonly sun: { readonly intensity: number; readonly color?: string; readonly reach?: number };
  readonly sky: {
    readonly intensity: number; readonly color: string; readonly groundColor: string;
    readonly gradient?: readonly (readonly [number, string])[];
  };
  readonly fog: { readonly color: string; readonly near: number; readonly far: number };
  readonly clouds: { readonly sun: number; readonly sky: number; readonly blur: number };
}
/** how edges are drawn */
export interface Edges {
  readonly color: string;
  readonly opacity: number;
}
/** the camera's sight up and down (°: the narrowest, as it starts, and the widest); how fast it
    widens or narrows: walking, Ctrl and an arrow (° a second); Shift and the wheel (° a notch) */
export interface Sight {
  readonly fov: readonly [number, number];
  readonly zoom: number;
  readonly wheel: number;
}
/** the walk's walker (core/walk), its pace (mm a second) and its turn (° a second) */
export interface Walk extends Walker {
  readonly speed: number;
  readonly turn: number;
}

/* ================= WHAT IS DRAWN ================= */

/** what shows and hides together: a layer, a floor, a group of cabinets (its path), the room a
    furniture stands in (its path) */
export interface ViewGroup {
  readonly layer?: string;
  readonly floor?: string;
  readonly cabinets?: string;
  readonly room?: string;
}
/** a look as drawn: a material of the catalog (a colour over it); a product's (a board's, its
    bare core, its photo turned a quarter; tiles laid of it, the joints in its colour) */
export interface ViewLook {
  readonly material?: string;
  readonly color?: string;
  readonly product?: string;
  readonly tile?: Omit<TileLook, 'product' | 'from' | 'grout'>;
  readonly bare?: true;
  readonly turned?: true;
}
/** a mesh drawn: of one group and one look */
export interface ViewMesh {
  readonly mesh: Mesh;
  readonly group: ViewGroup;
  readonly look: ViewLook;
}
/** a set of edges drawn, of one group: each set of groups that, all shown, hides it; the
    surface's (drawn without the joints: no edge where pieces meet flush), else the pieces'
    outlines (drawn with the joints) */
export interface ViewLines {
  readonly lines: LineSegments;
  readonly group: ViewGroup;
  readonly hideWhen: readonly (readonly ViewGroup[])[];
  readonly surface?: true;
}
/** a moving part drawn: its key (its owner's path # its id), what it does, how far open (0 … 1)
    and where it goes; its pivot (on its axis, the branch's axes) and the group of what moves
    with it */
export interface ViewMover {
  readonly key: string;
  readonly mover: Mover | Slide;
  readonly progress: number;
  readonly goal: number;
  readonly pivot: Group;
  readonly inner: Group;
}
/** what is drawn: the pieces of faces, the meshes, the sets of lines, the parts of a form not
    drawn */
export interface ViewCount {
  readonly pieces: number;
  readonly meshes: number;
  readonly lines: number;
  readonly skipped: number;
}

/** the menu's cameras: from the front (West), from the garden (East), from above (North up) */
export type Camera = 'front' | 'garden' | 'above';

/* ================= THE VIEW ================= */

export interface View3d {
  /** a branch drawn (the node at path, in its axes); the camera to the front, or where it is
      (keep: the same model drawn again); around: the node (a path) the cameras frame when on
      no node */
  show(model: Hierarchy<Model3dNode>, path: string,
    options?: { readonly keep?: boolean; readonly around?: string }): void;
  /** what shows: a group while its layer, its floor and its group of cabinets are on (on: a
      key's; none: on) and, a room picked, it is no other room's furniture; a finish's layer
      off, its raw material; a line also hides while all the groups of one of its sets show */
  visible(on: (key: string | undefined) => boolean): void;
  /** the edges drawn or not; joints: each piece's own outline (a board, a node's solids),
      where two pieces meet flush too (two boards side by side, a wall and its chimney), else
      the surface's edges only (where it bends); each edge once */
  edges(on: boolean, joints: boolean): void;
  /** the room picked (its path): only its furniture shown; none: the house, all of it */
  room(path: string | undefined): void;
  /** the camera on what is shown, or on a node (focus: its path), from a side or above */
  view(camera: Camera, focus?: string): void;
  /** the sun as the panel sets it; by night the lamps lit, the night sky */
  sun(sun: Sun): void;
  /** the canvas's size taken again */
  resize(): void;
  /** all drawn let go */
  dispose(): void;
  readonly camera: PerspectiveCamera;
  meshes(): readonly ViewMesh[];
  lines(): readonly ViewLines[];
  count(): ViewCount;
  movers(): readonly ViewMover[];
  /** a moving part opened (on), closed (off) or switched (none): one behind a closed one opens
      that one first; closing one closes what is behind it */
  toggle(mover: ViewMover, on?: boolean): void;
  /** every moving part opened or closed */
  toggleAll(on: boolean): void;
  /** the moving part under a point of the canvas (pixels from its top left); none: none */
  moverAt(x: number, y: number): ViewMover | undefined;
  /** the walk begun where the camera looks, or ended: walking */
  walk(on: boolean): boolean;
  walking(): boolean;
  /** walking: a move to a point (mm, the branch's axes), made if nothing shown is in its way */
  walkTo(x: number, y: number): boolean;
  /** walking: where the walker stands (mm: x, y, its feet); none: not walking */
  walker(): readonly [number, number, number] | undefined;
}

export interface Views3d {
  /** the view: on a canvas (none: the scene only), in its light, its edges, its sight, its
      walk */
  create(options: {
    readonly catalog: Catalog; readonly canvas?: HTMLCanvasElement; readonly light?: Light;
    readonly edges?: Edges; readonly sight: Sight; readonly walk: Walk;
  }): View3d;
  /** what covers a room seen from above: the floors over its floor (floors: the panel's, from
      the ground up); on its floor, the layers whose every node lies over the room's top */
  coversOf(model: Hierarchy<Model3dNode>, path: string, floors: readonly string[]):
    readonly string[];
}
