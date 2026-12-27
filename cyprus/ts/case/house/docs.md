# house/docs: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The calls of the prototype's four sheets (roomsSheet, tilesSheet, doorsSheet, notesSheet) are
its houseSheets'; the contract gives the four together.

## houseDocs.sheets

- `app/app.js:148` `if (this.scope === 'house' && CATALOG) own = houseSheets(/** @type {any} */ (node), CATALOG, /** @type {any} *`
- `house/docs.js:96` `export const houseSheets = (house, catalog, H, laid) => [roomsSheet(house), tilesSheet(house, catalog, laid), `
- `house/docs.js:26` `export function roomsSheet(house) {`
- `house/docs.js:46` `export function tilesSheet(house, catalog, laid) {`
- `house/docs.js:70` `export function doorsSheet(house, catalog, H) {`
- `house/docs.js:92` `export const notesSheet = house => ({ name: 'Notes', cols: [{ width: 120, share: 1, max: 140 }],`

## Not as in the prototype, on purpose

- No formula and no number to change: every number counted here, a sum of the rows above it
  (to 0.01: the values shown), a tile's value its area × its price; the prototype writes Excel's
  formulas ({ f }) and prices the viewer changes ({ v, input }), counted on the screen
  (house/docs.js:34, 57). A document shows what was counted; one who counts further does it in
  a spreadsheet. An empty cell undefined, not null or ''; a category's row 'category', not
  'cat'; a column's format `format`, not `z` (house/docs.js:71).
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
