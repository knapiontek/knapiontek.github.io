# To do

One step at a time; each module: its API and examples first, then the code and its test. Two lists: the app (what the house,
the rooms and the screens still need: what could go wrong in the workshop or on site first, then the model, then the viewing)
and the architecture (the code's own order: its modules, their contracts, their files). Every step ends with `tsc`, the tests
in the browser and a look at the page (rule 11).

# The app

### 1. The kitchen, before ordering and fitting
- [ ] The makers' data against their drawings: Blum's hinge plate outline and arm (Blum gives no sizes); Häfele's ball runners' holes (37, 229, 421) and whether they run out all the way; MOVENTO's holes; the bins' place in the drawer.
- [ ] The fridge's doors as movers, the front on them: KIS86AFE0's opening angle from Bosch; then that no front or handle meets another.

### 2. The model and the documents
- [ ] The ring beam round every load-bearing wall, the slab within it. Today `slab` holds its ring beam, and `ringBeam` is only the pieces over the portal wing; the concrete counted may be off.
- [ ] Notes against rule 12 (a person's only, in a cabinets file): the house's 7 in `model.json` and every room's in its `docs.json` (their Notes sheets): drop them, or change the rule.
- [ ] Bathroom 7's shower screen, made to measure (976 between the tiles; glass 376 + door 600): a glazier's quote (no stock door in brass whose range holds 976).

### 3. Viewing
- [ ] Browsing without going through anything: the camera stopped by what is shown (`core/walk.js`), each move tested along its way.
- [ ] The rest of the movers: the entrance's leaf (about its hinge) and the gate (up), the windows.
- [ ] The site in the House view.

### 4. The model's form
- [ ] `size` only where it means something: a group (house, floor, room, cabinet group) and an element drawn from its box (wall, slab, window). A node whose parts give its shape has none; its box, where needed, from its parts; neither: a fault.
- [ ] The model exported as JSON (the hierarchy, or a branch); its format to settle.
- [ ] 2D: a prism turned a quarter (`solidOf` gives null: not drawn in the cut). None in the model yet.

# The architecture

What is left; the rules that keep it: `project.md`, Architecture.

### A. The junction
- [ ] A1. `app/app.js` only the junction: it still holds data (`SKETCH`: the house's name, its outline, the sun: into `model.json` or `app.json`) and answers of its own (`placesOf`: the floors and rooms, a question to the house; `coversOf`: what covers a room seen from above, a question to the hierarchy or the 3D view; the list of checks for Documents: the documents'). Each to the module that owns the question.

### M. Mechanisms written twice, and what the rules say
- [ ] M1. One 2D geometry: `core/geometry.js` (`clipHalf`, `rectMinus`, `mergeRects`, `area2`, `Line {a, s}`) beside `room/tiles.js`'s (`under`, `rectsMinus`, `areaOf`, `Line {p, q, c}`) and `room/assembly.js` `minus`. One geometry, one line (a half-plane), in `core`. The vectors (`sub3`, `dot3`, `cross3`) from `core/surfaces.js` to `core/geometry.js`.
- [ ] M2. No code for the tests only (rule 9). `geometry.volume` and `mergeRects` are called by tests alone; `Envelope`s are made by every shape and read by none. Some 30 exports are only for the tests (`tiles.wallsOf`, `doorHalves`, `rectsMinus`, `cabinet.designOf`, `fileOf`, `finish.panelOf` …): tested through the function that uses them, or rule 10 says that a test may take a module's inside.
- [ ] M3. Rule 1 as written: data frozen once read. `assembleHouse` writes into what it read (`layer`, `floor`, `parts`, a room's facts); nothing is frozen. Those on nodes of its own, then `readFormat` freezes what it reads: a draft that changes the repo's data fails at once.

### C. Generalisation (they change the data's format; after A and M)
Order: C6 (cheap); C2 and C1 (the lining, with the house); C8.
- [ ] C1. One lining: a layer of a depth over surfaces, holes for the openings, who runs on at a corner, a pattern on its face. Today twice: the house's EPS and facade by hand (`model.json` `finishes`, `house/shapes.js`), the room's tiles computed (`room/tiles.js` `tiledSurfaces`).
- [ ] C2. The room guesses what the house knows: `room/tiles.js` rebuilds the walls (`wallsOf`) and guesses an opening (thinner than 600; a door at the floor ±50). The house should give a room its walls as segments with their openings.
- [ ] C6. Two ways to place a product: cabinets by its `anchor`, the scenes' fixtures by its zero and `front`. One `place(product, point, front)`.
- [ ] C8. A material as a string language (`board:<key>`, `tile:<p>:<img>:<UxV>`, `grout:#hex`, `metal`), made everywhere, parsed by `view3d.js`. A material as an object, or one resolver.
- [ ] C9. One check by a format's spec: the scene is checked by throwing in `assembleRoom`, beside `tilesFaults` and `faultsOf`. One list of faults per file.
