# core/paint: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## paints.paint

- `app/view3d.js:462` `function tiled(pieces) {`
- `app/view3d.js:405` `draw(F.conform(tiled(F.piecesOf(still))));   // the tiles' pieces welded to their neig`
- `house/shapes.js:110` `/** a facade rule splits each piece into what it covers (its material) and the rest; a later`

## Not as in the prototype, on purpose

- One way for every finish with no thickness: tiles and the facade's plaster are both coats,
  the prototype's tiles a texture on a face and its facade a solid split by the finishes.
- The facade's finish lies where it is said to lie, on the EPS facing the air: what touches a
  face (the lawn, the paving) leaves it finished; the prototype's bared a face under another
  solid.
- A coat's region is the geometry's (plane, region), its pattern's start a point in x, y, h
  (offset), the prototype's a polygon of points and its tiles' start (uvAt).
