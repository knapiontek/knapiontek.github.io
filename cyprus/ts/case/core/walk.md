# core/walk: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## walks.map

- `core/walk.js:20` `export function walkMap(solids) {`
- `app/view3d.js:661` `if (WALK) WALK.block = walkMap(SOLIDS.filter(s => shown(GROUPS.get(/** @type {string} */ (s.group)) || {})));`

## walks.groundAt

- `core/walk.js:55` `export function groundAt(map, w, x, y, feet, open) {`
- `app/view3d.js:932` `const px = W.x + (x - W.x) * i / n, py = W.y + (y - W.y) * i / n, f = groundAt(W.map, walker, px, py, feet, isOpen);`

## walks.blockedAt

- `core/walk.js:71` `export function blockedAt(map, w, x, y, feet, head, open) {`
- `app/view3d.js:974` `else if (!blockedAt(W.block, walker, W.x, W.y, W.feet, W.feet + walker.eye + walker.head, isOpen)) W.eye = walker.eye;`

## Not as in the prototype, on purpose

- Any solid of the geometry, the prototype's prisms along x: where one stands from the solid's
  column at the point (solid.columnAt), what is in the way from its section at each height
  within reach (solid.section): a solid with a hollow (a stair under a slab) stands one on the
  top within a step, the prototype's on its prism's highest top only.
- The moving parts open as a set of their keys, the prototype's a function.
- A point as [x, y]; no floor: undefined, the prototype's null.
