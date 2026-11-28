# core

General code for any project: it knows no house, no room, no product. Everything it needs comes from its caller.

| File | What |
|---|---|
| `ui.js` | the screen on Alpine: `page()` (a page's Alpine part, its state kept in the browser), the pieces (`x-part`: nav, modes, dock, panel, layers, sun, help, corner), the layers as a collapsible tree (a layer: its name, or its name and the layers under it), light or dark, the panel's » « |
| `ui.css` | the look of the screen, light and dark |
| `geometry.js` | exact operations on convex polygons and prisms along x (a box cut by lines h = a + s·y): clip, intersect, subtract, split at a height; rectangles; the compass sides in the project's axes |
| `surfaces.js` | `createSurfaces()`: the surfaces of solids ready to draw: welded points, a face against its own group gone, against another group a contact piece (raw), no T-junctions |
| `hierarchy.js` | `createHierarchy(root)`: the hierarchy of nodes, spatial and arbitrary: a child placed by its offset (and quarter turns) from its parent; built from the root down (`add`: a branch under a node in it): a node by its path, its place (the offsets and turns added up: `place`, `toRoot`, `fromRoot`, `turnOf`), its box, a setting from the nearest node up, its refs, its layer and its floor (its own, or else its parent's), a walk, the checks (`checks(known)`: also a layer or a floor no one knows) |
| `tools.js` | how numbers are written (`fmt`); a file of a format read and checked (`readFormat`, `checkFormat`: the house's model, the library's files, a room's scene and cabinets); from the design's axes (zero at the wall, x from the left as one sees the front, y from the wall toward the front, h up: left-handed, as a person designs) to the model's (right-handed: y toward the wall): `pointToModel`, `boxToModel`, `partToModel`, `shapeToModel`, the one mirror y → −y |
| `estimate.js` | `estimate(spec)`: the sheet Estimate of any page: items by category (quantity × unit price, the viewer may change both; a quantity a formula of other items' and of the parameters), the sums by group, a reserve, the total, what is not included |
| `plan.js` | `planDrawer(materials)`: a 2D plan as SVG in its own coordinates (u right, v down, mm): the cut in the materials' plan colours or hatches, what is seen from above (the lower first, over the cut dashed, a figure of rectangles one outline), doors open, labels, rooms, borders, chains of dimensions, sheets side by side; `outline(pieces)` |
| `sheet.js` | the spreadsheet of Documents, no project, no browser: a book of sheets and their cells (text, numbers, inputs, links, formulas as in Excel), `evaluator(book)` (the formulas computed as the inputs change), `worksheet(sheet, value)` (a sheet as the XLSX's: formulas live, links, widths, outline), `shown`, `linkText`, `target`, `letter` |
