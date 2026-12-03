# app

The page's modes over the house as built (`house/assembly.js`), and the app's settings.

| File | What |
|---|---|
| `app.js` | the page's Alpine part: the house or a room of it; the menu, the panel, the modes. A room picked: what covers it switched off (and left off), the cameras framed on it |
| `view3d.js` | 3D (three.js): what the panel shows, the cameras, the sun, the movers (a click opens), the walk |
| `view2d.js` | 2D: a sheet a floor, cut over its level, seen from above |
| `docs.js` | Documents: the book of the house or a room, its formulas live; the XLSX (SheetJS) |
| `cabinet.js` | Cabinet: a room's cabinets file in tables, its fronts drawn, its faults; Show in 3D, Export |
| `finish.js` | Finish (the panel): a room's metal, boards, floor tiles; shown at once; Export |
| `app.json` | the panel's layers, the view's edges, light, plan cuts, the walker |

- **Drafts:** Cabinet and Finish put their files in place of the repo's (`assembleHouse(catalog, drafts)`) until a reload; nothing is kept in the browser. Export downloads the file as the repo writes it.
- **Redrawing keeps the camera** (a Finish change, a draft shown).
- **The walk:** the eye 1.6 m over what one stands on; a step up to 300 (tiles, a tread); walls, windows, the balustrade, furniture and closed doors block, open doors pass; Space opens a door ahead or stoops to 1.2 m under a slope; Esc ends.
- `app.js` keeps stand-ins (`SKETCH`): the house's name, its outline for the sun's compass, the sun's start.
