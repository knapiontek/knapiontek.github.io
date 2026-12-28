// ts/api/app/app.d.ts: the contract of app/app: the junction: joins index.html to the modules,
// the page's Alpine part. It reads the house (house/assembly) and the app's settings (its file:
// data/app/app.json), and hands each output what it needs: the 3D and 2D views, Documents,
// Cabinet, Finish. Two states: the house, or a room of it (the menu's places: the house's). A
// room's file shown in place of the repo's (Cabinet's Show in 3D, Finish) until the page is
// loaded again: the house assembled again.
//
// The app's file is its own: its types, its reading, its check (the model's layers and floors
// known by it) are here.
//
// Rules:
//   - its page: the part 'sketch' (index.html: x-data="sketch"), added on import.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Hierarchy, Check } from '../core/hierarchy';
import type { LayerTree, Sun } from '../core/ui';
import type { Model3dNode } from '../library/shapes';
import type { PlanSettings } from './view2d';
import type { Edges, Light, Sight, Walk } from './view3d';

/** a block of the panel's layers: its name, its layers */
export interface LayerSet {
  readonly name: string;
  readonly layers: LayerTree;
}
/** the views' settings: the sun as it starts, how edges are drawn, the light, the plan's cuts,
    the camera's sight, the walker */
export interface ViewSettings {
  readonly sun: Sun;
  readonly edges: Edges;
  readonly light: Light;
  readonly plan: PlanSettings;
  readonly sight: Sight;
  readonly walk: Walk;
}
/** the app's file (data/app/app.json): the panel's layers, its blocks by id (the floors', the
    groups': filled by the room open), the views' settings */
export interface AppFile {
  readonly layers: { readonly [block: string]: LayerSet };
  readonly view: ViewSettings;
}

export interface Apps {
  /** the app's file read and checked (its format, its version, every field of its kind) */
  read(url: URL): Promise<AppFile>;
  /** the check of a model by the app's file: every node's and part's layer one of its layers,
      every floor one of its floors (its block 'floors') */
  check(file: AppFile, model: Hierarchy<Model3dNode>): Check;
}
