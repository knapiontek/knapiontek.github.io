# room/assembly: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
read stands for readScene and readFiles' scene; assemble for assembleRoom, its shell for what
house/assembly.js tells a room (roomFacts) and its result for what the house reads of it.

## rooms.read

- `room/assembly.js:168` `const scene = draft.scene ?? await readScene(id);`
- `app/finish.js:76` `try { this.files = await readFiles(id); } catch { this.files = null; }`

## rooms.stringify

- `room/finish.js:117` `if (sceneText(finished.scene) !== sceneText(files.scene)) out.push({ file: `${id}.scene.json`, text: sceneText`

## rooms.assemble

- `house/assembly.js:58` `const R = await assembleRoom(room, catalog, drafts[room.id]);`

## rooms.solids

- `room/assembly.js:253` `for (const p of N.parts || shapeOfNode(N, catalog)?.parts || []) {`
- `room/assembly.js:254` `const S = solidOf(p, frame), layer = p.layer ?? H.layer(n) ?? '';`

## rooms.check

- `app/app.js:144` `const checks = !CATALOG ? [] : this.scope === 'house' ? [...SITE.checks({ layers: Object.keys(ABOVE).filter(k `
- `room/assembly.js:279` `export function roomChecks(H, room, catalog) {`

## Not as in the prototype, on purpose

- A lamp is a product of the library (data/library/products/lighting.json), drawn by its shape
  (library/shapes), not by the room (room/assembly.js:141): its kind is its product's, a pendant
  given its shade's height in the scene, the prototype's 1750 written in the data.
- A fixture's shape is asked of its kind by what the scene gives it: a hand, a glass door;
  else a fixture in its size (a shower screen too: its door opens out, the maker's rule).
- A group the scene does not place is not drawn, and no problem (room/assembly.js:232 tells
  one); a group placed that the design has not throws (the prototype's a problem).
- A group stands on the floor: its offset [x, y]; the cabinets are assembled under the room's
  ceiling (the prototype makes a hood's chimney as tall as the room's height over it,
  room/assembly.js:235).
- A scene's faults: the first throws, saying where (the prototype gathers them all,
  room/assembly.js:188).
- The scene file v2: lists with an id in each (fixtures, casings, lamps, the groups by number),
  a tiling's starts a list of { surface, from }, dir as lengthAlong, builtIns as casings and
  their cuts as niches, a fixture's length, depth and height as its size.
- The solids of a room: given by the room (solids, where the room is and named from where the
  check looks); the prototype walks the tree under a node (room/assembly.js:247). Whether two
  overlap: core/geometry (solid.overlaps), asked by the room's check and the house's alike; the
  prototype's meetings, in room/assembly, the house's check borrowing it (house/assembly.js:164).
  The room's rule (not two of one product, nor a casing and what it hides) stays the room's. A
  room's own check: of the room assembled, in its axes.
- A part as a solid: a box, an extrusion along x (library/shapes: solid), in a node turned any
  quarter; the prototype's prisms only turned by none or a half (core/geometry.js:152).
- Two solids meet when their common part is no nothing (core/geometry: thinner than 1 is
  nothing): 1 or more each way, as the prototype's 1 mm each way and 1 mm³
  (room/assembly.js:268).
- A check: one, not a list of one (room/assembly.js:281).
