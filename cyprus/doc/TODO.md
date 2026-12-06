# To do

One step at a time; each module: its API and examples first, then the code and its test. Two lists: the app (what the house,
the rooms and the screens still need: what could go wrong in the workshop or on site first, then the model, then the viewing)
and the architecture (the code's own order: its modules, their contracts, their files). Every step ends with `tsc`, the tests
in the browser and a look at the page (rule 20).

# The app

### 1. The model and the documents
- [ ] The ring beam round every load-bearing wall, the slab within it. Today `slab` holds its ring beam, and `ringBeam` is only the pieces over the portal wing; the concrete counted may be off.
- [ ] Notes against rule 6 (a person's only, in a cabinets file): the house's 7 in `model.json` and every room's in its `docs.json` (their Notes sheets): drop them, or change the rule.
- [ ] Bathroom 7's shower screen, made to measure (976 between the tiles; glass 376 + door 600): a glazier's quote (no stock door in brass whose range holds 976).

### 2. Viewing
- [ ] Browsing without going through anything: the camera stopped by what is shown (`core/walk.js`), each move tested along its way.
- [ ] The rest of the movers: the entrance's leaf (about its hinge) and the gate (up), the windows.
- [ ] The site in the House view.

### 3. The model's form
- [ ] `size` only where it means something: a group (house, floor, room, cabinet group) and an element drawn from its box (wall, slab, window). A node whose parts give its shape has none; its box, where needed, from its parts; neither: a fault.
- [ ] The model exported as JSON (the hierarchy, or a branch); its format to settle.
- [ ] 2D: a prism turned a quarter (`solidOf` gives null: not drawn in the cut). None in the model yet.

### 4. Last: the products, checked when the kitchen is ordered (a product not confirmed yet is said to be so)
- [ ] The makers' data against their drawings: Blum's hinge plate outline and arm (Blum gives no sizes); Häfele's ball runners' holes (37, 229, 421) and whether they run out all the way; MOVENTO's holes; the bins' place in the drawer.
- [ ] The fridge's doors as movers, the front on them: KIS86AFE0's opening angle from Bosch; then that no front or handle meets another.

# The architecture

What is left; the rules that keep it: `project.md`, Rules.

### T. Types and merges (first; one step at a time, each agreed)
- [ ] T7. The diagrams' notes: not read from the `.md` files (rule 17); a type's maker not found by searching the code for its name.

### Tiles (a step of its own)
- [ ] The tiles' engine: how a layout is laid and managed (a floor's point for a whole storey, the walls' per wall), then Finish over it. A pattern later: controlled chaos (wood-look planks at random but controlled).
- [ ] A pipe (a cylinder) in nothing solid: the check "no solid in another" takes boxes and prisms only (a riser through a casing's tiles went unseen).
