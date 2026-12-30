# To do

One step at a time: a contract in words, agreed, then the code.

## How the work is checked

- **Cases** (`ts/case/`): the contracts' use cases on small data; the documentation of the code.
- **Code checks** (`ts/test/`): the layers, the library's data whole, and the records
  (`*.record.ts`): each module's results on the real data against its `*.record.json`. A ✗ is
  a change: a fault, or meant (then `RECORD=1 npx tsx <test>` records it anew, the diff read
  before the commit).
- **Reality checks**: the house as it will be built, in Documents, Test: no solid in another,
  the holes, the cabinets files' faults, the room's metal, the layers, the notes. Each finding a
  ✗, the designer's call.

## Open

1. **Wardrobes**: one tag for the carcass's style, its rules in the code: the top board on the
   sides, drawers with inset fronts (white board 16), the runners set back behind them.
2. **The developer's page** (`test.html`, not the app): tabs Tests (each case's and test's
   result) and Diagrams (`doc/*.svg`: a drag pans, the wheel zooms at the cursor, a double
   click fits).
3. **Joints**: made only when the layer is on (today about 0.3 s at every redraw).
4. **`ts/project.md`**: the project's rules, gone through one by one, and the domain in words
   (the axes; a node's layer and floor; what the house tells a room; the cabinets' tree, a
   piece, a fault; drafts; the walk; a product in the library); the run commands as they are.
5. **`proto/` goes**, after 2 and 4 and after its checks and its tests' expectations that are
   rules (not values) are gone through: what we lack, listed, chosen. Then `git tag
   proto-last`, `git rm -r proto`; the cases' `// prototype:` lines and the audits' file:line
   lists out.
6. **Reality checks**:
   - lines: two edges of a cabinets file's rectangles nearly on one line (0 < difference
     < 10 mm), a ✗ naming both;
   - the rules of building (`doc/cabinets.md`, `doc/products.md`, `doc/tiles.md`) against the
     code, rule by rule: where each is kept, or that it is not.
7. **`test/project/rules`**: no `any`, `as`, `@ts-ignore`, `null`; no default for an option
   that no maker and no user gave; lines of 100 at most.
8. **Tiles**: a floor's expansion joint under every door (the floors of two rooms apart).
9. **Movers**: the entrance's leaf, the gate, the windows.
