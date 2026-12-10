# app

The page's modes over the house as built (`house/assembly.js`), and the app's settings.

| File | What |
|---|---|
| `app.js` | the junction: the page's Alpine part; the house or a room of it; the menu, the panel, the modes; hands each output what it needs |
| `view3d.js` | 3D (three.js): what the panel shows, the cameras, the sun, the movers (a click opens), the walk; what covers a room seen from above (`coversOf`: switched off when it is picked, and left off) |
| `view2d.js` | 2D: a sheet a floor, cut over its level, seen from above |
| `docs.js` | Documents: the book of the house or a room, its formulas live; the XLSX (SheetJS) |
| `cabinet.js` | Cabinet: a room's cabinets file in tables, its fronts drawn, its faults; Show in 3D, Export |
| `finish.js` | Finish (the panel): a room's metal, boards, floor and wall tiles; shown at once; Export |
| `app.json` | the panel's layers; the sun as it starts, edges, light, plan cuts, the walker |

- **Drafts:** Cabinet and Finish put their files in place of the repo's (`assembleHouse(catalog, drafts)`) until a reload; nothing is kept in the browser. Export downloads the file as the repo writes it.
- **Redrawing keeps the camera** (a Finish change, a draft shown).
- **Finishes** (Facade, the tiles): a texture on what they cover (their carrier: EPS; a wall, a floor's slab, a casing), layers of their own: drawn only where the carrier is shown; off, the carrier's own material.
- **Groups:** a block of the panel after Floors, its layers none in `app.json`: the open room's cabinet groups, all on again when the room changes; a mesh shows when its layer, its floor and its cabinet group are on.
- **The walk:** the eye 1.6 m over what one stands on; a step up to 300 (tiles, a tread); walls, windows, the balustrade, furniture and closed doors block, open doors pass; Space opens a door ahead or stoops to 1.2 m under a slope; Esc ends.
