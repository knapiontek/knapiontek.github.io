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

## Considered

Not decided: whether, and in what form.

1. **Hinges fixed, shelves placed**: hinges 100 from the front's bottom and top, the others
   evenly between, never moved; each carcass's shelf heights in its cabinets file, no rule; a
   shelf on a hinge's plate a fault. Perhaps a System 32 hole row (5 mm, every 32, 37 from the
   front edge) drilled by the CNC.
2. **Shelves that do not slide out**: locking supports, not a press fit (M-HM SAFETY 545, to be
   asked what it is; or angled 5 mm supports screwed to the shelf).
3. **Backs**: board 8–10 mm, the carcass's full size, screwed to its edges (today HDF 3, inset
   1): holes drilled by the CNC (4.5 through, countersunk, 9 from the edge, every 150), screws
   4 × 30 into the 18 edge; the colour (M-HM 10 mm: U740, W960; U708 to be asked).
4. **Fasteners**: confirmat 6.4 × 50 in the 16 drawer boxes too; none in a 10 mm board.
5. **Narrow end doors** (kitchen K10; K29 and the column above it): the hinge on the run's inner
   side, the open leaf out of the walkway.
6. **Kitchen K13**: its door meets K23's front and handle at about 100°: the hinge on its
   other side, or a 95° stop.
7. **Kitchen column 5**: hinges on mixed sides in one column.
8. **Kitchen tall units in three levels.**
9. **Fridge K27**: the fronts stay 720 (the standard). Bosch KIS86AFE0 (flat hinge, the front
   fixed to its door) wants the fronts' joint in its door gap (702–733 over the niche's
   bottom); at 720 it is at 699–702, the freezer door shows over its front. Another fridge,
   door-on-door, whose installation drawing takes a lower front of 720 (Liebherr 178 with 3
   freezer drawers: lower front 695 + 15, to be checked against its drawing).
10. **Bedroom 6**: the tall upper carcasses split at 1706.
11. **Upper plan**: the stair void's outline; the clear-height lines over the hole.
