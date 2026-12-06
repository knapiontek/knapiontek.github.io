# To do

One step at a time: a module's API and examples first, then its code and test; every step ends with `tsc`, the tests in the
browser and a look at the page (rule 20). First what could go wrong in the workshop or on site, then the model, then the
viewing.

### 1. The model and the documents
- [ ] The ring beam round every load-bearing wall, the slab within it. Today `slab` holds its ring beam and `ringBeam` only the pieces over the portal wing: the concrete counted may be off.

### 2. The tiles
- [ ] How a layout is laid and managed: an origin per surface (each wall, a casing's face, the floor), the rows round a room, the floors' joints through the doors (the expansion joints from the chimney); then Finish over it. Patterns later: wood-look planks at a quarter, controlled chaos.

### 3. Viewing
- [ ] Browsing without going through anything: the camera stopped by what is shown (`core/walk.js`), each move tested along its way.
- [ ] The rest of the movers: the entrance's leaf, the gate, the windows.
- [ ] The site in the House view.
- [ ] 2D: a door's swing (the dashed line) drawn to the wrong side.
- [ ] The doors stand on the raw floor: their frames in their doorways' tiles (the house's Test, 8): on the tiles, or the tiles to the frame.
- [ ] The house places doors 12 mm over the floor and a room uses 12mm to place tiles. This number is not synchcronized and needs a fix.

### 4. The model's form
- [ ] `size` only where it means something: a group (house, floor, room, cabinet group) and an element drawn from its box (wall, slab, window). A node whose parts give its shape has none; its box, where needed, from its parts; neither: a fault.
- [ ] The model exported as JSON (the hierarchy, or a branch); its format to settle.
- [ ] A pipe (a cylinder) in nothing solid: the check "no solid in another" takes boxes and prisms only (a riser through a casing's tiles went unseen).
