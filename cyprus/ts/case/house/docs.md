# house/docs: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## houseDocs.readDocs

- `room/docs.js:109` `const docs = await readFormat(new URL(`${room.id}.docs.json`, import.meta.url), 'docs', DOCS, `room: ${room.id`

## houseDocs.sheets

- `house/docs.js:96` `export const houseSheets = (house, catalog, H, laid) => [roomsSheet(house), tilesSheet(house, catalog, laid), `
- `house/docs.js:26` `export function roomsSheet(house) {`
- `house/docs.js:46` `export function tilesSheet(house, catalog, laid) {`
- `house/docs.js:70` `export function doorsSheet(house, catalog, H) {`
- `house/docs.js:92` `export const notesSheet = house => ({ name: 'Notes', cols: [{ width: 120, share: 1, max: 140 }],`

## Not as in the prototype, on purpose

- Products: the whole library, a group a category (in capitals), each product as bought a row
  (its options each in turn: catalog.variants), its links in a column of their own; the
  prototype has none.
- Rooms without the Note column (no room has a note).
- A tile, a door's thing with no price: no value, out of the sums (the prototype's formula
  gives 0).
- The docs files read once for the house (the app, at its start), the prototype's each time
  a room's sheets are made.
