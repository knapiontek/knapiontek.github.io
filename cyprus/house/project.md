# house

The site and the house as built, checked against archon's drawings (`doc/archon.md`, `test/house/assembly.js`).

| File | What |
|---|---|
| `model.json` | the site and the house as a tree of nodes; the types of its elements; the rooms |
| `assembly.js` | `model.json` as the hierarchy; what it tells each room (ceiling, slopes, walls and their openings, doorways); each room with a scene handed its node (`room/assembly.js`); the floors and their rooms (`placesOf`); its check, no solid in another (`houseChecks`) |
| `shapes.js` | what is drawn: every element a prism, cut by the roof, its `cuts` and its openings; each door's line (`doorLine`: where its leaf or frame stands) |
| `docs.js` | the house's Documents: rooms, tiles, doors, notes |

## model.json

- **Axes:** archon's: x East, y North, h up, zero at the front-right (South-West) corner at ±0.00. The house stands on the site by its offset.
- **A node** is drawn at its offsets, by its type (`geometry.types`: material, thickness, layer). A wall's openings are its children; an opening's leaf and a window beside it are its children too (`leaf`, `window`), each at its own offset.
- **Layer and floor:** a node's own, else its type's, else its parent's. Floors: what one stands on and touches there: `foundation` (the footings, the foundation walls, the site: lawn, terraces, paving), `ground` (the ground slab, its walls), `upper` (the slab over Ground and its ring beams, its walls), `attic` (its ceiling, the roof: its walls). What runs over both floors (facade, roof, stair) is split at `split` when drawn.
- **Rooms:** places in their floor (`area`: rectangles); `number` and `archonArea` as archon gives them; `files`: the room's scene, cabinets, docs.
