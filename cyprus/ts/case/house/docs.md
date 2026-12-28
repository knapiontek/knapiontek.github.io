# house/docs: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The prototype's four sheets (roomsSheet, tilesSheet, doorsSheet, notesSheet) are the data of
the contract's operations, written as sheets; the contract gives the data, the views' sheets
are app/docs'.

## houseDocs.readDocs

- `room/docs.js:109` `const docs = await readFormat(new URL(`${room.id}.docs.json`, import.meta.url), 'docs', DOCS, `room: ${room.id`

## houseDocs.rooms

- `house/docs.js:26` `export function roomsSheet(house) {`

## houseDocs.tiles

- `house/docs.js:46` `export function tilesSheet(house, catalog, laid) {`

## houseDocs.doors

- `house/docs.js:70` `export function doorsSheet(house, catalog, H) {`

## houseDocs.estimate

- `app/app.js:150` `try { own = await roomSheets(/** @type {any} */ (node), CATALOG, ROOMS[this.state.room], LAID); }`

## houseDocs.notes

- `house/docs.js:92` `export const notesSheet = house => ({ name: 'Notes', cols: [{ width: 120, share: 1, max: 140 }],`

## Not as in the prototype, on purpose

- Data, not sheets: no formula and no number to change, every number counted here (a sum to
  0.01, a tile's value its area × its price); the prototype writes Excel's formulas ({ f }) and
  prices the viewer changes ({ v, input }) (house/docs.js:34, 57). The sheets are the views'.
- The house's estimate: the prototype has none, only each room's (app/app.js:150); here every
  room's together (the boards bought whole once), the doors in it.
- Rooms: no Note column; no room of the model has a note (house/docs.js:32).
- Doors: no door to choose; every inner door has its product (house/assembly checks it;
  house/docs.js:81).
- Tiles: the product as the scene chose it (its options), as the room lays it; the prototype
  asks the library for the product alone (house/docs.js:54); no scene chooses options now.
- A price not known: its value empty too, out of the sum (the prototype's formula gives 0,
  house/docs.js:57): nothing pretended.
- A link of a product with no address is no link of its cell; every link of the library has
  one now.
- The doors: by the model's floors and walls, in their order; the prototype walks the tree
  (house/docs.js:76): the same order.
