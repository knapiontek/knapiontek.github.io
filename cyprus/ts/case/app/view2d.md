# app/view2d: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## views2d.plan

- `app/view2d.js:43` `export function planOf(H, catalog, settings) {`
- `app/app.js:134` `this.plan = planOf(/** @type {any} */ (SITE), CATALOG, PLAN);`

## The screen

The piece plan and the part planView run in the browser only: here their lines.

- `app/view2d.js:262` `part('plan', ...)`: the same piece: the plan's note over the sheet.
- `app/view2d.js:264` `component('planView', () => {`: the wheel zooms about the cursor (1 to 8), a drag
  moves the sheet.

## Not as in the prototype, on purpose

- The house as its file gives it (its floors, rooms, openings, roof, stair), what is drawn of it
  as its model in 3D gives it (house/shapes: model3d); the prototype reads its hierarchy's nodes
  (n.area, n.label, n.outer, n.type, the roof's node).
- What the cut meets: each solid's section, its pieces (core/geometry); the prototype's each
  prism's y range at the cut. The same areas, split elsewhere.
- A footprint (a detail seen from above) is the module's own: the prototype exports it for its
  test only.
- The furniture: a product in a top's or a built-in's layer (an inspection hatch in a casing)
  is neither, as the prototype's (its own parts only).
- The plan's screen (its zoom, its drag): the app's (stage 4), not the view's.
