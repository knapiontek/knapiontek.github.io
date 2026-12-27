# house/shapes: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
doorLine stands for the door line the prototype's drawing leaves on an opening's node; shapes for
the parts and movers it leaves on each node drawn.

## houseShapes.doorLine

- `house/shapes.js:161` `o.node.doorLine = plane.at((D.depth[0] + D.depth[1]) / 2);   // its door line: where its leaf stands (its midd`
- `house/shapes.js:190` `n.doorLine = plane.at(F.depth / 2);   // its door line: where its frame stands (its middle), across the wall`
- `house/shapes.js:226` `o.node.doorLine = middle;   // its door line: where its leaf stands (its middle), across the wall; the rooms o`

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

## Not as in the prototype, on purpose

- One rule, asked: not a field the drawing leaves on the node for the room to read. A gate is no
  passage (the prototype's type has no passage), nor a window.
- A glazed door's plane: on its own wall (the element it is an opening of), not the host found
  by meeting (house/shapes.js:139).
- What is drawn: given back, by node id, for house/assembly to put on its nodes; the prototype
  writes it onto the nodes it is given (house/shapes.js:265, 246).
- A part: a solid of convex pieces (core/geometry), one for each look of a cut; the prototype
  gives each convex prism a part of its own (house/shapes.js:265). The same volumes (the parity).
- A glazed frame's inner outline: the outline inset by the frame's width all round
  (core/geometry: inset), every opening having a sill (the prototype's types: glazed.sill true
  on both, house/shapes.js:170).
- A part's raw under a facade finish: its type's raw; the finish's layer (the prototype's
  finish: 'facade', house/shapes.js:119) is no part's: the view's.
