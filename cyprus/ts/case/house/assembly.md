# house/assembly: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
read stands for the model's reading in assembleHouse; readRooms for each room's files read in
room/assembly (readScene, readCabinets); assemble for assembleHouse, its shells for roomFacts;
places for placesOf.

## houses.read

- `house/assembly.js:32` `const { format, version, ...root } = structuredClone(await readFormat(new URL('model.json', import.meta.url), `

## houses.readRooms

- `room/assembly.js:168` `const scene = draft.scene ?? await readScene(id);`

## houses.assemble

- `app/app.js:58` `const { hierarchy: site, problems, laid } = await assembleHouse(CATALOG, { ...DRAFTS, [id]: next });`
- `app/app.js:212` `const catalog = await openCatalog(), { hierarchy: site, problems, laid, rooms } = await assembleHouse(catalog)`
- `house/assembly.js:46` `built.walk(n => { if (/** @type {HouseNode} */ (n).area) Object.assign(n, roomFacts(built, house, /** @type {H`
- `house/assembly.js:58` `const R = await assembleRoom(room, catalog, drafts[room.id]);`

## houses.places

- `app/app.js:218` `SITE = site; this.places = placesOf(site);`

## Not as in the prototype, on purpose

- The model v2 (data/house/model.json): named parts in place of children of any type (a house's
  foundation, floors, facade, roof, stair; a floor's elements and rooms; an element's openings;
  an outer door's leaves and windows; a void's boxes). An element's type stays data (its
  material, thickness, layer, whether it hosts openings, whether it is a ceiling to the rooms
  under it); an opening's kind is code (window, glass door, gate, entrance, inner door), each
  with its own fields. Renamed: a room's type as its use, a floor's floor as its level,
  archonArea as drawnArea, poly as section, aroundBuilding as aroundHouse, frames.doors.inner as
  innerDoor, raw and finish as facade.raw. Dropped, never read: walkable, a floor's other,
  geometry.part and body, roof.clearHeights (app.json's), the types of a leaf, a void, a roof
  window. An open end of a range: no field, not null.
- The rooms' files are read before (readRooms) and handed in: assemble reads nothing, an
  editor's draft is a room's files in place of the repo's.
- A room's ceiling: under the elements whose type is a ceiling to it (slab, ceiling), in the
  model, not by their type's key (house/assembly.js:85).
- A door's line: one rule of the model's (an opening's kind, the frames' depths, its flush
  side), here, the model's host; not a field the drawing leaves on the node for the room to
  read (house/assembly.js:94, house/shapes.js:161, 190, 226).
- The model's host: house/assembly reads it, knows its types, assembles the house; the tree
  knows no shape. What is drawn of the house is house/shapes', by node id, and so is the house's
  check (it needs the shapes): the prototype draws onto the nodes (house/assembly.js:44) and
  checks here (houseChecks). No circle: house/shapes uses house/assembly, never the other way
  (test/project/layers).
