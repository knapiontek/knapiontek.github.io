# To do

One step at a time; each module: its API and examples first, then the code and its test. Open items by importance: what
could go wrong in the workshop or on site first, then the model, then the viewing, then the code's own order.

## Open

### 1. The kitchen, before ordering and fitting
- [ ] The makers' data against their drawings: Blum's hinge plate outline and arm (Blum gives no sizes); Häfele's ball runners' holes (37, 229, 421) and whether they run out all the way; MOVENTO's holes; the bins' place in the drawer.
- [ ] The fridge's doors as movers, the front on them: KIS86AFE0's opening angle from Bosch; then that no front or handle meets another.

### 2. The model and the documents
- [ ] The ring beam round every load-bearing wall, the slab within it. Today `slab` holds its ring beam, and `ringBeam` is only the pieces over the portal wing (as the prototype had it); the concrete counted may be off.
- [ ] Notes against rule 11 (a person's only, in a cabinets file): the house's 7 in `model.json` and every room's in its `docs.json` (their Notes sheets): drop them, or change the rule.
- [ ] Bathroom 7's shower screen, made to measure (976 between the tiles; glass 376 + door 600): a glazier's quote (no stock door in brass whose range holds 976).

### 3. Viewing
- [ ] Browsing without going through anything: the camera stopped by what is shown (`core/walk.js`), each move tested along its way.
- [ ] The rest of the movers: the entrance's leaf (about its hinge) and the gate (up), the windows.
- [ ] The site in the House view.

### 4. The model's form
- [ ] `size` only where it means something: a group (house, floor, room, cabinet group) and an element drawn from its box (wall, slab, window). A node whose parts give its shape has none; its box, where needed, from its parts; neither: a fault.
- [ ] The model exported as JSON (the hierarchy, or a branch); its format to settle.
- [ ] 2D: a prism turned a quarter (`solidOf` gives null: not drawn in the cut). None in the model yet.

### 5. Generalisation: mechanisms written twice, to make one
After the prototype is carried over. Order: 3, 9, 6 (cheap); 2 and 1 (the lining, with the house); 7, 8, 5 (they change the data's format).
- [ ] 1. One lining: a layer of a depth over surfaces, holes for the openings, who runs on at a corner, a pattern on its face. Today twice: the house's EPS and facade by hand (`model.json` `finishes`, `house/shapes.js`), the room's tiles computed (`room/tiles.js` `tiledSurfaces`).
- [ ] 2. The room guesses what the house knows: `room/tiles.js` rebuilds the walls (`wallsOf`) and guesses an opening (thinner than 600; a door at the floor ±50). The house should give a room its walls as segments with their openings.
- [ ] 3. One 2D geometry: `core/geometry.js` (`clipHalf`, `rectMinus`, `mergeRects`, `area2`, `Line {a, s}`) beside `room/tiles.js`'s (`under`, `rectsMinus`, `areaOf`, `Line {p, q, c}`) and `room/assembly.js` `minus`. One geometry, one line (a half-plane).
- [ ] 5. Two axes (the design's left-handed, the model's right-handed): `partToModel` mirrors y and turns the triangles; the data have mirrors of their own (the bath drawn inside out). One right-handed system, a mirror only where data come in. The biggest and riskiest.
- [ ] 6. Two ways to place a product: cabinets by its `anchor`, the scenes' fixtures by its zero and `front`. One `place(product, point, front)`.
- [ ] 7. Products drawn by code (`library/shapes.js`, some 25 functions) beside 13 shaped in their data; the lamps not products at all. A parametric shape in the data; code only for makers' rules (hinge, runners, trap).
- [ ] 8. A material as a string language (`board:<key>`, `tile:<p>:<img>:<UxV>`, `grout:#hex`, `metal`), made everywhere, parsed by `view3d.js`. A material as an object, or one resolver.
- [ ] 9. One check by a format's spec: the scene is checked by throwing in `assembleRooms`, beside `tilesFaults` and `faultsOf`. One list of faults per file.

## Done

- **Base:** ES modules, Caddy, `types.js`, the test page, one test per module at its path; the UI on Alpine (nav, modes, View / Finish, layers tree, dock, sun, help, light / dark); the layout (`index.html` and `types.js` at the root, the app in `app/`, notes in `doc/`).
- **Axes:** x East, y North, h up (right-handed) in the model; the design's axes (left-handed) mirrored in once (`core/tools.js`).
- **Library:** products, materials, shops, textures as JSON (`openCatalog`); a product as parts (`shapeOf`); the makers' rules asked of `library/shapes.js`; `lookOf`.
- **Hierarchy:** built from the root down; places from offsets and quarter turns, settings, refs, layers and floors, checks (`core/hierarchy.js`).
- **House:** `model.json` from the prototype, checked against `doc/archon.md`; `house/shapes.js` (cuts, roof, floors, facade, windows, doors, stair); floors Ground, Upper, Attic; an opening's leaf a child node at its offset, a window beside a leaf a child `window`.
- **3D:** welded faces, meshes by group and material, edges from the topology, generated surfaces, sky and stars, the sun, every form of a part; movers (doors, drawers, appliances; a click opens, Open / Close all); a room picked: what covers it switched off, the camera on it; redrawn with the camera kept; the walk (`core/walk.js`: eye 1.6 m, Space a door or stooping to 1.2 m, a step 300, stopped by everything solid up to the head).
- **2D:** the whole house cut per floor, the stair, furniture seen, doors open, labels, rooms, dimensions, clear heights and windows under the roof; Save SVG (`core/plan.js`).
- **Cabinets:** layout, tree and bodies (`room/cabinets.js`); appliances, sink, hob, tap, trap, handles, legs, grilles; hinges, posts, bumpers, shelf pins, system drawers, bins, inner drawers, drawers of board; every room's cabinets and scenes; the pieces to cut as the prototype's, checked piece by piece (the CNC's cut list the same to the mm); bare edges in the core, the decor's grain; the holes' checks (`holeProblems`); no solid in another (but crossing plinths and K13's shelf at its hinge post, accepted).
- **Corrections to the prototype:** the lowest TANDEMBOX drawer 35 over the bottom board's top (it was 18 lower); the wardrobes' and bedroom's runners GTV H45 PRO (real lengths 250 – 750, GTV's holes; 500 and 600 had a hole past their end); a hinge moved over a shelf also clear of the shelf pins' holes; the cabinets on the floor's tiles.
- **Tiles:** in the scenes; laid on floors and walls from their offset, to the middle of the doors, under the slope, corners meeting, casings tiled; slabs through the house's surfaces; counted.
- **Documents:** the book and its formulas, the XLSX (`core/sheet.js`); the house's Rooms, Tiles, Doors, Notes; a room's Estimate, Cut list, Notes; Elements, Test.
- **Cabinet mode:** the file in tables, the fronts drawn, Export (a download), Show in 3D until a reload.
- **Finish:** metal, boards, floor tiles shown at once, nothing kept in the browser; Export of the files changed; Fit the origin.
- **Docs:** the rules in words (`doc/cabinets.md`, `doc/products.md`, `doc/tiles.md`); the diagrams `doc/project.svg`, `doc/flow.svg`, `doc/types.svg` (generated outside the repo by ELK: the imports and reads, the tree as `assembleHouse` builds it, the typedefs). Quality pass: one `Check` (core/hierarchy.js), `ShapeOf` (unused) gone, the walker in `app.json` `view.walk`, its unused cameras gone.
