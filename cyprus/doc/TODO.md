# To do

Kept so nothing is lost when the prototype (`proto/`) goes. One step at a time: a contract in
words, agreed, then the code.

## Three kinds of checking

- **Cases** (`ts/case/`): the contracts' use cases on small data; the documentation of the code.
- **Code checks** (`ts/test/`): what the cases cannot show about the code: the layers
  (`project/layers`), the library's data whole (`library/catalog.data`), the code's rules, and
  the records (`*.record.ts`): each module's results on the real data against its
  `*.record.json`, made when they agreed with the prototype. A ✗ is a change: a fault, or meant
  (then `RECORD=1 npx tsx <test>` records it anew, and the diff of the `.json` is read).
- **Reality checks**: the house as it will be built, not the code: what the workshop cuts (the
  CNC's boards, every hole), what is ordered (counts), what fits where. Part of the program: run
  with the house in the page, shown in Documents, Test: no solid in another, the holes, the
  cabinets file's faults, the room's metal, the layers, the notes.

## 1. Reality checks (first)

Each finding a red ✗ in Test, nothing more: what is a warning, what an error, is the
designer's call, never the program's.

- [ ] **Lines (collinearity)**: every rectangle of a cabinets file (fronts, plinths, panels,
      worktops, strips: every component), in all its groups together: two edges nearly on one
      line, 0 < difference < 10 mm, a ✗ naming both. Heights across every group of the room; x
      among the groups on one wall plane. Where: the module that places the groups in the room.
- [ ] **The rules of building, held to**: `doc/cabinets.md`, `doc/products.md`, `doc/tiles.md`
      (the designer's rules in words) gone through rule by rule against the code: each rule
      where it is kept (the code, a setting of the file, a product's maker data), or not kept;
      what is not kept, listed, chosen. Section 9 (Checks) gets the lines' rule.
- [ ] The prototype's checks in the program and its tests' expectations that are rules (not
      values) gone through: what we lack, listed, chosen.

## 2. Code checks

- [ ] `test/project/rules`: no `any`, `as`, `@ts-ignore`, `null`; lines of 100 at most (today
      by hand).
- [x] The parity tests retired: records in their place, nothing read from `proto/`.

## 3. Words

- [ ] `ts/project.md`: the project's rules from `proto/project.md` (the repo the truth, no
      exceptions per element, real products only, the data parameters and the code the form, a
      person's file keeps the person's measures, English, the notes a person's, one question one
      place, the cabinets to the millimetre, proved before delivery), agreed one by one.
- [ ] `ts/project.md`: the domain in words from the prototype's folders' `project.md` (the axes;
      a node's layer and floor; what the house tells a room; the cabinets' tree, a piece, a
      fault; drafts; the walk; a product in the library).

## 4. Diagrams

- [ ] The SVGs in the browser: a drag pans, the wheel zooms at the cursor, a double click fits
      (a script `render.ts` puts in each).

## 5. The prototype goes

- [ ] `git tag proto-last`; `git rm -r proto`.
- [ ] The cases' `// prototype:` lines out; the audits' file:line lists out, their "Not as in
      the prototype, on purpose" kept as the module's decisions.
- [x] `case/app/app.ts` without `proto/app/app.json`.
- [ ] `ts/project.md` and the run script without the prototype.

## From the prototype's TODO, still open

- [ ] The tiles: the floors' joints through the doors (the expansion joints from the chimney).
- [ ] Viewing: the rest of the movers: the entrance's leaf, the gate, the windows.
