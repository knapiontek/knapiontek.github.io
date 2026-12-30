# house/shapes: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
shapes stands for the parts and movers the prototype's drawing leaves on each node drawn; check
for the house's check of its solids.

## houseShapes.shapes

- `house/assembly.js:44` `houseShapes(built, house);`
- `house/shapes.js:36` `export function houseShapes(H, HOUSE) {`
- `house/shapes.js:115` `for (const e of ELEMENTS) {`
- `house/shapes.js:126` `const slopes = [slopeSlab(ROOF.x[0], ROOF.x[1], 0, WIDTH / 2, ROOF_UNDER[0], [0, ROOF_DEPTH]), slopeSlab(ROOF.`
- `house/shapes.js:194` `for (const o of OPENINGS) {`
- `house/shapes.js:206` `for (const w of ROOF_WINDOWS) {`
- `house/shapes.js:217` `for (const o of OPENINGS) {`
- `house/shapes.js:251` `const base = level(FLOORS[0]), rise = (level(TOP_FLOOR) - base) / ST.risers;`
- `house/shapes.js:265` `n.parts = cells.map(({ S, ...c }) => /** @type {Part} */ ({ form: 'prism', x: [S.x1 - p[0], S.x2 - p[0]], poly`

- `house/assembly.js:45` `root.parts = siteParts(built, root, house);`
- `house/assembly.js:131` `function siteParts(H, site, house) {`

## houseShapes.model3d

- `app/view3d.js:372` `(function collect(n) {`
- `app/view3d.js:378` `const parts = n.parts || shape?.parts || null;`
- `app/view3d.js:646` `function metalOf(n) {`
- `app/view2d.js:53` `H.walk(n => { if (n.area && H.chain(n).includes(house)) ROOMS.push(n); });`

## houseShapes.check

- `app/app.js:144` `const checks = !CATALOG ? [] : this.scope === 'house' ? [...SITE.checks({ layers: Object.keys(ABOVE).filter(k `
- `house/assembly.js:162` `export function houseChecks(H, site, catalog) {`

## Not as in the prototype, on purpose

- The house in 3D (model3d): the views' model, each node with its parts, lights, moving parts,
  its layer and floor (its own: a floor's level, an element's or its type's; else the floor all
  its parts are on; else its parent's); the prototype's views read its hierarchy's nodes, the
  fittings' metal by the setting metal. A room's lamps (their layers: downlights, pendants)
  none of its furniture, as the prototype's lamp type.

- The door line is the model's (house/assembly, its host): a gate is no passage (the
  prototype's type has no passage), nor a window.
- The house's check here: it needs the shapes; the house's solids (its nodes' shapes) and its
  rooms' (room/assembly: solids, where each room is), the site's lawn and surfaces among the
  house's. One check, not a list of one (house/assembly.js:165).
- The site drawn here (shapes, its node's shape), the prototype's by its assembly
  (house/assembly.js:131); the footprint the box round the house's elements, the prototype's
  round every node with parts under the house: the same box.
- A glazed door's plane: on its own wall (the element it is an opening of), not the host found
  by intersecting (house/shapes.js:139).
- What is drawn: given back, by node id; the tree (house/assembly) knows no shape. The
  prototype writes it onto the nodes it is given (house/shapes.js:265, 246).
- A part: a solid of convex pieces (core/geometry), one for each look of a cut; the prototype
  gives each convex prism a part of its own (house/shapes.js:265). The same volumes (test/house/shapes.record).
- A glazed frame's inner outline: the outline inset by the frame's width all round
  (core/geometry: inset), every opening having a sill (the prototype's types: glazed.sill true
  on both, house/shapes.js:170).
- The facade's finish: coats on an element's faces (core/paint), the element itself its raw
  (an EPS: insulation), one solid a floor; the prototype split the solid by the finishes
  (house/shapes.js:110) and bared what touched another solid. A face is coated on the
  element's outer sides (`outer`, a list: its face, its ends seen from outside) and on the
  reveals of the openings through them, as the elevation of that side has it; every other face
  bare.
