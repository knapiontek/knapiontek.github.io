// ts/api/app/view2d.d.ts: the contract of app/view2d: the 2D view (the menu's 2D): the house's
// plan, a sheet a floor (core/plan draws), the garden at the top: what the cut meets (a floor's
// cut over its level), the stair, under the roof its clear heights, windows and the stair's
// hole, the inner doors open, the openings' labels, the rooms' areas, numbers and names, the
// furniture seen from above, the chains of dimensions. The house as its file gives it (its
// floors, rooms, openings, roof, stair), what is drawn of it as its model in 3D gives it. The
// plan's u is the house's −y, its v the house's −x (a turn, not a mirror).
//
// Rules:
//   - mm, the house's axes.
//   - its screen: the piece 'plan' and the part planView, added on import: the plan's note over
//     the sheet; the wheel zooms about the cursor (the point under it stays, 1 to 8), a drag
//     moves the sheet. The page gives plan: a Plan, or none.
//   - every operation has a caller: an operation the project does not call is not here.

import type { Hierarchy } from '../core/hierarchy';
import type { ModelFile } from '../house/assembly';
import type { Catalog } from '../library/catalog';
import type { Model3dNode } from '../library/shapes';

/** the plan's settings (app.json: view.plan): each floor's cut over its level (by the floor's
    level: ground, upper), the clear heights drawn under the roof, a note */
export interface PlanSettings {
  readonly cut: { readonly [level: string]: number };
  readonly clearHeights?: readonly number[];
  readonly note?: string;
}

/** the plan: its SVG (none: no floor), its note (the cuts, the settings' note) */
export interface Plan {
  readonly svg: string;
  readonly note: string;
}

export interface Views2d {
  /** the house's plan: a sheet each floor with rooms, the lowest first */
  plan(file: ModelFile, model: Hierarchy<Model3dNode>, catalog: Catalog, settings: PlanSettings):
    Plan;
}
