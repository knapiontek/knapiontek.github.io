# To do

One step at a time; each module: its API and examples first, then the code and its test. Open items by importance: what
could go wrong in the workshop or on site first, then the model, then the viewing, then the code's own order.

## Open

### 1. The kitchen, before ordering and fitting
- [ ] The makers' data against their drawings: Blum's hinge plate outline and arm (Blum gives no sizes); Häfele's ball runners' holes (37, 229, 421) and whether they run out all the way; MOVENTO's holes; the bins' place in the drawer.
- [ ] The fridge's doors as movers, the front on them: KIS86AFE0's opening angle from Bosch; then that no front or handle meets another.

### 2. The model and the documents
- [ ] The ring beam round every load-bearing wall, the slab within it. Today `slab` holds its ring beam, and `ringBeam` is only the pieces over the portal wing; the concrete counted may be off.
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
Order: 3, 9, 6 (cheap); 2 and 1 (the lining, with the house); 7, 8, 5 (they change the data's format).
- [ ] 1. One lining: a layer of a depth over surfaces, holes for the openings, who runs on at a corner, a pattern on its face. Today twice: the house's EPS and facade by hand (`model.json` `finishes`, `house/shapes.js`), the room's tiles computed (`room/tiles.js` `tiledSurfaces`).
- [ ] 2. The room guesses what the house knows: `room/tiles.js` rebuilds the walls (`wallsOf`) and guesses an opening (thinner than 600; a door at the floor ±50). The house should give a room its walls as segments with their openings.
- [ ] 3. One 2D geometry: `core/geometry.js` (`clipHalf`, `rectMinus`, `mergeRects`, `area2`, `Line {a, s}`) beside `room/tiles.js`'s (`under`, `rectsMinus`, `areaOf`, `Line {p, q, c}`) and `room/assembly.js` `minus`. One geometry, one line (a half-plane).
- [ ] 5. Two axes (the design's left-handed, the model's right-handed): `partToModel` mirrors y and turns the triangles; the data have mirrors of their own (the bath drawn inside out). One right-handed system, a mirror only where data come in. The biggest and riskiest.
- [ ] 6. Two ways to place a product: cabinets by its `anchor`, the scenes' fixtures by its zero and `front`. One `place(product, point, front)`.
- [ ] 7. Products drawn by code (`library/shapes.js`, some 25 functions) beside 13 shaped in their data; the lamps not products at all. A parametric shape in the data; code only for makers' rules (hinge, runners, trap).
- [ ] 8. A material as a string language (`board:<key>`, `tile:<p>:<img>:<UxV>`, `grout:#hex`, `metal`), made everywhere, parsed by `view3d.js`. A material as an object, or one resolver.
- [ ] 9. One check by a format's spec: the scene is checked by throwing in `assembleRooms`, beside `tilesFaults` and `faultsOf`. One list of faults per file.
