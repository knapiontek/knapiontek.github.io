# To do

One step at a time; each module: its API and examples first, then the code and its test. Two lists: the app (what the house,
the rooms and the screens still need: what could go wrong in the workshop or on site first, then the model, then the viewing)
and the architecture (the code's own order: its modules, their contracts, their files). Every step ends with `tsc`, the tests
in the browser and a look at the page (rule 20).

# The app

### 1. The kitchen, before ordering and fitting
- [ ] The makers' data against their drawings: Blum's hinge plate outline and arm (Blum gives no sizes); Häfele's ball runners' holes (37, 229, 421) and whether they run out all the way; MOVENTO's holes; the bins' place in the drawer.
- [ ] The fridge's doors as movers, the front on them: KIS86AFE0's opening angle from Bosch; then that no front or handle meets another.

### 2. The model and the documents
- [ ] The ring beam round every load-bearing wall, the slab within it. Today `slab` holds its ring beam, and `ringBeam` is only the pieces over the portal wing; the concrete counted may be off.
- [ ] Notes against rule 6 (a person's only, in a cabinets file): the house's 7 in `model.json` and every room's in its `docs.json` (their Notes sheets): drop them, or change the rule.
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

What is left; the rules that keep it: `project.md`, Rules.

### T. Types and merges (first; one step at a time, each agreed)
- [ ] T5. The room's slopes as slopes (`{a, s}`: h = a + s·y), the house's to say; the geometry makes its lines where it cuts.
- [ ] T6. `under`: no tolerance of the tiles' in `core/` (each caller gives its own).
- [ ] T7. The diagrams' notes: not read from the `.md` files (rule 17); a type's maker not found by searching the code for its name.
- [ ] T8. `view.subtitle` ("archon.pl, as built"): the model's (where the house comes from), not the app's settings.
- [ ] T9. A function that asks what type it was given: `parseTags` (the tags an array, from a file, or a text, from the editor's cell); `room/docs.js` columns (a width a number, or a string coded `s2n9m36`: a share, its least, its most); `core/ui.js` menus (groups, or groups by mode). Not counted: a value in a sheet a number or a formula (`core/estimate.js`), the JSON writer (`core/tools.js`).

### C. Generalisation (they change the data's format)
Order: C6 (cheap); C2 and C1 (the lining, with the house); C8.
- [ ] C1. One lining: a layer of a depth over surfaces, holes for the openings, who runs on at a corner, a pattern on its face. Today twice: the house's EPS and facade by hand (`model.json` `finishes`, `house/shapes.js`), the room's tiles computed (`room/tiles.js` `tiledSurfaces`).
- [ ] C2. The room guesses what the house knows: `room/tiles.js` rebuilds the walls (`wallsOf`) and guesses an opening (thinner than 600; a door at the floor ±50). The house should give a room its walls as segments with their openings.
- [ ] C6. Two ways to place a product: cabinets by its `anchor`, the scenes' fixtures by its zero and `front`. One `place(product, point, front)`.
- [ ] C8. A material as a string language (`board:<key>`, `tile:<p>:<img>:<UxV>`, `grout:#hex`, `metal`), made everywhere, parsed by `view3d.js`. A material as an object, or one resolver.
- [ ] C9. One check by a format's spec: the scene is checked by throwing in `assembleRoom`, beside `tilesFaults` and `faultsOf`. One list of faults per file.
