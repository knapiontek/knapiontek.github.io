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

The goal: one question, one place with its answer. A change is made in one place, and the test of that place checks it.
The flow: the input (the JSON files) → the transformation (`assembleHouse`: the house, its rooms, their cabinets and tiles)
→ the outputs (3D, 2D, the documents, the Cabinet and Finish editors). Computed when asked; what is computed is passed on, not
thrown away and computed again; no state of the whole. A big file that is one thing, with one way in, stays whole
(`room/cabinets.js`, `app/view3d.js`). The functions take data and give data: no getters, no setters.

Done: the writers beside their readers (`cabinetsText`, `sceneText`, one `jsonText`, `PATTERNS` from `SHIFT`); the rooms'
contracts in `types.js` (the cabinets' outcome, the tiles as laid, the finish's choice and files).

### D. One answer to each question (first: the knowledge written twice, and the edges it makes)
- [x] D1. One reader of a room's files: their names, formats and versions in one function in `room/`. Today in four places: `room/assembly.js`, `room/docs.js`, `app/app.js` twice (Cabinet, Finish). Done: `room/assembly.js` reads a room's scene and cabinets file, and gives them back (`rooms`, each an `AssembledRoom`); the editors take a copy; `docs.json`: `room/docs.js`, its one reader.
- [x] D2. The cabinets built once: `assembleRooms` builds them (`cabinetsOf`), keeps the problems and throws the rest away; `room/docs.js` reads the file and builds them again. Returned beside the problems; the documents take them. Done: `roomSheets(room, catalog, assembled, laid)`.
- [x] D3. One `partsOf(node, catalog)`: the rule "its parts, else its product's shape" is written twice (`app/view2d.js` `partsOf`, `app/view3d.js` the shapes' map). Computed when drawn, as now. Done: `shapeOfNode(node, catalog)` in `library/shapes.js`; both views call it, the 3D view keeps it while it draws.
- [x] D4. Finish through `room/finish.js`: today `app/finish.js` takes from four modules of `room/` (finish, tiles, assembly, cabinets). Done: `room/finish.js` gives Finish the export (`exportsOf`), the floor's origin (`originOf`) and its patterns.
- [x] D5. `turned` in `core/geometry.js`: geometry takes `core/hierarchy.js` for it alone (and `app/view3d.js` too); the hierarchy then takes it from the geometry. Done: `core/geometry.js` takes nothing; the hierarchy takes `turned` from it.
- [x] D6. A flow diagram made from the code (`doc/svg/flow.mjs`); its hand-written feeds dropped in D8: one diagram, the files through the modules into `app/app.js` and the outputs.
- [x] D8. A module reads the files beside it and hands its result on; it is given only what it is to do. `room/cabinets.js` reads its cabinets files (`readCabinets`), `room/assembly.js` its scenes (`readScene`); the Cabinet editor and Finish read a room's files themselves (`app/app.js` carries none); the house hands each room its node (`assembleRoom`: what stands in it added under it there; the room sees no house). `doc/flow.svg` from the code alone (the hand-written feeds gone). Checked: the whole output identical.
- [x] D7. The files' formats in `types.js`: `CabinetsFile`, `SceneFile`, `DocsFile` (moved from `room/docs.js`), `Files` of them; the readers, writers, the engine, the drafts and the editors take them in place of `any`. `Board` and `Tile` kept: the catalog's test takes them. What the types found: a room with no metal would have had every metal product said to be in another (`finishChecks`); the export compared a finish's cabinets that may be none.
- [x] D9. Knowledge written twice, found on the way. The clear space round a module (the boards lying flat under and over it): worked out by the engine once, kept on the module (`space`), the documents read it (`room/docs.js` had its own list of the boards and its own reckoning). A room's files ("its cabinets when the scene places them"): `readFiles` in `room/assembly.js`, the room and Finish take it. Checked: the whole output identical (the modules carry their space now).

### L. The library: data and code
- [x] L1. The data give a product's parameters, the code its family's form (`library/shapes.js`): `towelRail`, `wcFrame`, `showerCorner`, `showerSet`, `floorTap` (each the same solids as before, from a few sizes), `bath` and `wcBowl` (lofted: their profile in the code as insets from the outline; the bath no more drawn in the room's coordinates and moved back by a matrix). `shaped` for the simple solids only (the access hatch, the pipes, the riser); boxes and cylinders, nothing else. Checked: the whole output identical but the bath's mesh (the same points, in its own axes).
- [x] L2. Variants share one shape: what a family's members share is written once, in their file's `families` (the towel rail's shape, once for gold, chrome and black; the bath tap's; the basin taps', the runners', the edge banding's common fields); a member gives its own (metal, name, price, links). The catalog gives each product its family's fields under its own. Checked: the whole output identical.

### M. Mechanisms written twice, and what the rules say
- [ ] M1. One 2D geometry: `core/geometry.js` (`clipHalf`, `rectMinus`, `mergeRects`, `area2`, `Line {a, s}`) beside `room/tiles.js`'s (`under`, `rectsMinus`, `areaOf`, `Line {p, q, c}`) and `room/assembly.js` `minus`. One geometry, one line (a half-plane), in `core`. The vectors (`sub3`, `dot3`, `cross3`) from `core/surfaces.js` to `core/geometry.js`.
- [ ] M2. No code for the tests only (rule 9). `geometry.volume` and `mergeRects` are called by tests alone; `Envelope`s are made by every shape and read by none. Some 30 exports are only for the tests (`tiles.wallsOf`, `doorHalves`, `rectsMinus`, `cabinet.designOf`, `fileOf`, `finish.panelOf` …): tested through the function that uses them, or rule 10 says that a test may take a module's inside.
- [ ] M3. Rule 1 as written: data frozen once read. `assembleHouse` writes into what it read (`layer`, `floor`, `parts`, a room's facts); nothing is frozen. Those on nodes of its own, then `readFormat` freezes what it reads: a draft that changes the repo's data fails at once.

### C. Generalisation (they change the data's format; after D, L and M)
Order: C6 (cheap); C2 and C1 (the lining, with the house); C8. Was §5: 3 is M1; 7 is L1.
- [ ] C1. One lining: a layer of a depth over surfaces, holes for the openings, who runs on at a corner, a pattern on its face. Today twice: the house's EPS and facade by hand (`model.json` `finishes`, `house/shapes.js`), the room's tiles computed (`room/tiles.js` `tiledSurfaces`).
- [ ] C2. The room guesses what the house knows: `room/tiles.js` rebuilds the walls (`wallsOf`) and guesses an opening (thinner than 600; a door at the floor ±50). The house should give a room its walls as segments with their openings.
- [x] C5. One right-handed system everywhere: products drawn with their back at y 0 and their front at −y (`library/shapes.js`, the shaped products' data converted once); the cabinets engine gives its boxes, pieces' holes and movers right-handed, depths in `cabinets.json` kept as distances from the wall (`fromWall`). The mirror (`pointToModel`, `partToModel`, `moverToModel`, `shapeToModel`) gone from `core/tools.js`; no reflection anywhere, the hierarchy only offsets and quarter turns. Checked: the whole output identical to before but the pieces' y (flipped, as meant).
- [ ] C6. Two ways to place a product: cabinets by its `anchor`, the scenes' fixtures by its zero and `front`. One `place(product, point, front)`.
- [ ] C8. A material as a string language (`board:<key>`, `tile:<p>:<img>:<UxV>`, `grout:#hex`, `metal`), made everywhere, parsed by `view3d.js`. A material as an object, or one resolver.
- [ ] C9. One check by a format's spec: the scene is checked by throwing in `assembleRoom`, beside `tilesFaults` and `faultsOf`. One list of faults per file.
