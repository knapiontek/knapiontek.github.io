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
- Collision checks (meetings, roomChecks) are the house's, with its rooms: not here.
