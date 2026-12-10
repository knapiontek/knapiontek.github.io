# core

General code: it knows no house, no room, no product; every name and rule comes from its caller.

| File | What |
|---|---|
| `hierarchy.js` | the tree of nodes: a child placed by its offset (and quarter turns) from its parent; a size where it means something (a group, an element drawn from its box), else its box round its parts; settings, layers and floors inherited; the checks |
| `geometry.js` | the one geometry: the millimetre (`MM`, the least size); quarter turns about h; vectors; a slope (h = a + s · y) and the line a cut takes of it (a half-plane); exact convex polygons; rectangles and boxes less holes; a part's extent; prisms along x cut by lines. The bottom of `core`: it takes nothing |
| `surfaces.js` | solids to draw: welded points, faces against their own group gone, no T-junctions |
| `walk.js` | where a walker stands and what is in its way, among prisms |
| `tools.js` | numbers written; a file of a format read and checked, and written as the repo writes it |
| `plan.js` | a 2D plan as SVG |
| `sheet.js` | the spreadsheet of Documents: cells, formulas as in Excel, the XLSX's sheets |
| `estimate.js` | the sheet Estimate: items, sums, reserve, total |
| `ui.js`, `ui.css` | the screen on Alpine: nav, modes, dock, panel, layers, sun, help; light and dark; a key in words |

**Axes.** One system, right-handed, everywhere: x East, y North, h up. A thing stood against a wall (a product, a group of
cabinets) has its zero at the wall (its back), at its left end as one faces it, at its bottom: x from the left, h up, y
toward the wall, so what stands before the wall is at negative y. Where it stands: an offset and quarter turns
(`hierarchy.js`); never a mirror. A depth measured from the wall (a carcass's offset and depth) is a distance, positive; as a
coordinate it is negative.
