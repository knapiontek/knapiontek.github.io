# core/plan: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The prototype's core/plan.js is one function, planDrawer, giving its pieces; the 2D view
(app/view2d.js) calls them.

## plans.drawer

- `core/plan.js:39` `export function planDrawer(materials) {`
- `app/view2d.js:45` `const P = planDrawer(materials), S = P.SIZE, house = /** @type {Node} */ (H.node('house')), zero = H.place(house);`

## drawer.rect, drawer.line, drawer.text

- `core/plan.js:49` `const rect = (q, attr) => `<rect x="${r1(q[0])}" y="${r1(q[2])}" width="${r1(q[1] - q[0])}" height="${r1(q[3] - q[2`
- `core/plan.js:51` `const line = (a, b, attr) => `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" ${attr}/>`;`
- `core/plan.js:53` `const text = (at, text, attr) => `<text x="${r1(at[0])}" y="${r1(at[1])}" ${attr}>${esc(text)}</text>`;`

## drawer.floorArea, drawer.cut, drawer.seen, drawer.doors, drawer.labels, drawer.rooms, drawer.borders

- `core/plan.js:56` `const floorArea = rects => rects.map(q => rect(q, `fill="${FLOOR_FILL}"`)).join('');`
- `core/plan.js:58` `const cut = sections => sections.map(s => `<polygon points="${pts(s.poly)}" fill="${fill(s.material)}"/>`).join('')`
- `core/plan.js:63` `function seen(shapes, h) {`
- `core/plan.js:71` `const doors = list => list.map(d => {`
- `core/plan.js:77` `function labels(list) {`
- `core/plan.js:86` `const rooms = list => list.map(r => {`
- `core/plan.js:94` `const borders = lines => lines.map(([a, b]) => line(a, b, `stroke="${OVER}" stroke-width="${S.line.thin}" stroke-da`

## drawer.chain, drawer.sheets

- `core/plan.js:100` `function chain(box, side, row, points) {`
- `core/plan.js:125` `function sheets(list) {`

## Not as in the prototype, on purpose

- A rectangle as the project's Rect ({ x, y }: u's range, v's), the prototype's [u0, u1, v0,
  v1]; a polygon as its points, the prototype's { poly }.
- A material's hatch as the library has it (hatch: [ground, line]), the prototype's
  { plan: { hatch } }; the plan knows the colours only (PlanColour), not the library.
- A sheet gives its drawing, the prototype's a function drawing it (draw()): drawn at once.
- Not here: fill, dims and outline (the prototype's planDrawer gives them; no view calls them:
  fill and outline are the drawer's own).
- Over the cut, a thing seen is not drawn: the furniture and the products over it (a mirror, a
  radiator, a shower's set) are left out; what of the building is over it (a window, the stair,
  the hole) its caller dashes, every dashed line 0.75 of its full line's width. The prototype
  dashes every outline over the cut, at the full width (core/plan.js:63).
- No dashed line where a solid one already is (the same line, to 2 mm): the solid
  lines of a sheet are the sections' edges, what is seen under the cut, the stair under it and
  the doors' leaves (solid); a dashed path is drawn as its runs off them. The prototype draws
  both, one over the other.
