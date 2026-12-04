# core

General code: it knows no house, no room, no product; every name and rule comes from its caller.

| File | What |
|---|---|
| `hierarchy.js` | the tree of nodes: a child placed by its offset (and quarter turns) from its parent; settings, layers and floors inherited; the checks |
| `geometry.js` | quarter turns about h; exact convex polygons and prisms along x (cut by lines h = a + s·y); rectangles. The bottom of `core`: it takes nothing |
| `surfaces.js` | solids to draw: welded points, faces against their own group gone, no T-junctions |
| `walk.js` | where a walker stands and what is in its way, among prisms |
| `tools.js` | numbers written; a file of a format read and checked, and written as the repo writes it; the design's axes into the model's |
| `plan.js` | a 2D plan as SVG |
| `sheet.js` | the spreadsheet of Documents: cells, formulas as in Excel, the XLSX's sheets |
| `estimate.js` | the sheet Estimate: items, sums, reserve, total |
| `ui.js`, `ui.css` | the screen on Alpine: nav, modes, dock, panel, layers, sun, help; light and dark; a key in words |

**Axes.** The model: x East, y North, h up (right-handed). The design (what a person measures from a wall): zero at the wall,
x from the left as one faces it, y from the wall into the room, h up (left-handed). One mirror between them, y → −y
(`tools.js`), where design data comes in.
