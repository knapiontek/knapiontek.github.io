# app

The app: what joins the page (`index.html`) to the modules, its modes and its settings.

| File | What |
|---|---|
| `app.js` | joins the page (`index.html`) to the modules: the page's Alpine part; the house in 3D, its layers and floors from the panel; the rest still a sketch with stand-in data |
| `view3d.js` | `createView3d()`: the 3D view (three.js from its CDN), in our axes as they are (x East, y North, h up: right-handed; the camera's up is h), as the prototype drew it: a branch of a hierarchy, its boxes and prisms welded (`core/surfaces.js`), one mesh per group (layer and floor) and material, edges from the topology; other forms (cylinders) apart; the materials' generated surfaces (plaster, concrete, grass, paving, boards); the sky, by night the stars; layers, floors and finishes switched; the cameras Front / Garden / Above, the sun |
| `view2d.js` | `planOf(H, view, catalog, settings)`: the 2D mode: the house's plan, one sheet per floor (a floor: its sheet), the garden at the top: what the cut meets (`app.json` `view.plan`), the stair, under the roof its clear heights and windows, the inner doors open, the openings' labels, the rooms, the dimensions; a room cut out of the house with its furniture seen from above; whatever the panel shows. Drawn by `core/plan.js`; `footprint(part, frame)`: a detail seen from above; its screen (the wheel zooms, a drag moves) |
| `docs.js` | the Documents mode: the book of what is shown (the house's or a room's sheets, then Elements: the hierarchy with its sizes, and Test: the checks); its screen (tabs, the table, inputs the formulas follow, links into the book) and its XLSX (SheetJS from its CDN) |
| `app.json` | the app's settings (format `app`, version 1): `layers`, the layers of the View: a block of the panel at its top level; a layer its name, or its name and the layers under it; the Floors block: the floors a node is on (`floor`); the others: what a node is (`layer`); `view`: the edges, the light, the cameras (the house's, each floor's), the plan (`cut`: a floor's cut over its level; `clearHeights` under the roof; `note`), the walk |
