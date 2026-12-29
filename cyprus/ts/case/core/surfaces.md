# core/surfaces: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## surfaces.create

- `core/surfaces.js:44` `export function createSurfaces() {`
- `app/view3d.js:332` `const h = hierarchy, F = createSurfaces();`

## surface.weld

- `app/view3d.js:471` `const to3 = (/** @type {number[]} */ q) => { const v = [0, 0, 0]; v[a] = q[0]; v[b] = q[1]; v[w] = d; return CURRENT.weld(v); };`

## surface.pieces

- `core/surfaces.js:142` `const piecesOf = (/** @type {Cell[]} */ cells) => conform(visiblePieces(cells.flatMap(cellFaces)));`
- `app/view3d.js:405` `draw(F.conform(tiled(F.piecesOf(still))));`

## surface.conform

- `core/surfaces.js:114` `function conform(pieces) {`
- `app/view3d.js:405` `draw(F.conform(tiled(F.piecesOf(still))));`

## Not as in the prototype, on purpose

- Any solid of the geometry, its faces (solid.faces), the prototype's prisms along x; a face
  cut by the geometry's regions (plane.region, region.minus), the prototype's own polygons:
  a piece is convex (a face may be several), the areas the same (test/core/surfaces.record).
- A welded point as { id, position }, the prototype's an array with its id on it; pieces made
  again by conform, the prototype's changed in place.
- A face's texture along x and up its slope from its normal, for any face; the prototype's from
  its prism's edge. The same on a prism's faces.
- A cell's owner (its node) not kept: no one reads it.
