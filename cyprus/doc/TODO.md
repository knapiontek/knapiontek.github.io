# To do

One step at a time: a module's API and examples first, then its code and test; every step ends with `tsc`, the tests in the
browser and a look at the page (rule 20). The app first (what could go wrong in the workshop or on site, then the model, then
the viewing), then the architecture.

# The app

### 1. The model and the documents
- [ ] The ring beam round every load-bearing wall, the slab within it. Today `slab` holds its ring beam and `ringBeam` only the pieces over the portal wing: the concrete counted may be off.
- [ ] Notes against rule 6 (a person's only, in a cabinets file): the house's 7 in `model.json`, every room's in its `docs.json`: drop them, or change the rule.
- [ ] Bathroom 7's shower screen, made to measure (976 between the tiles; glass 376 + door 600): a glazier's quote.

### 2. The tiles (a step of its own)
- [ ] How a layout is laid and managed: an origin per surface (each wall, a casing's face, the floor), the rows round a room, the floors' joints through the doors (the expansion joints from the chimney); then Finish over it. Patterns later: wood-look planks at a quarter, controlled chaos.

### 3. Viewing
- [ ] Browsing without going through anything: the camera stopped by what is shown (`core/walk.js`), each move tested along its way.
- [ ] The rest of the movers: the entrance's leaf, the gate, the windows.
- [ ] The site in the House view.
- [ ] Bathroom 5: with the tiles off, the riser's top and the casing's top in one plane flicker (both 1188): the riser ends lower.
- [ ] Wardrobes, carcasses and fronts off: 2 short lines at the corners (a back 1 mm short of the side wall), 3 at one carcass.

### 4. The model's form
- [ ] `size` only where it means something: a group (house, floor, room, cabinet group) and an element drawn from its box (wall, slab, window). A node whose parts give its shape has none; its box, where needed, from its parts; neither: a fault.
- [ ] The model exported as JSON (the hierarchy, or a branch); its format to settle.
- [ ] 2D: a prism turned a quarter (`solidOf` gives null: not drawn in the cut). None in the model yet.
- [ ] Sizes drawn in code, not in the product (rule 4): the lamps' shapes (`room/assembly.js`), the fridge's inside (`library/shapes.js`).
- [ ] A pipe (a cylinder) in nothing solid: the check "no solid in another" takes boxes and prisms only (a riser through a casing's tiles went unseen).

### 5. Last: the products, checked when the kitchen is ordered (one not confirmed yet is said to be so)
- [ ] The makers' data against their drawings: Blum's hinge plate and arm; Häfele's ball runners' holes (37, 229, 421) and full extension; MOVENTO's holes; the bins' place in the drawer.
- [ ] The fridge's doors as movers, the front on them (KIS86AFE0's opening angle from Bosch); no front or handle meets another.
- [ ] The wardrobes' 10 mm off the wall (3 of it the back): checked on site.

# The architecture

The rules that keep it: `project.md`, Rules.

- [ ] T7. The diagrams (`doc/svg/`): their notes are read from the `project.md` tables (rule 17: no code reads the `.md` files); a type's maker in `types.svg` is found by searching the code's text for the type's name.
