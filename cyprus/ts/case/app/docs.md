# app/docs: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The prototype's app/docs.js gives the book of what is shown (the house's sheets or a room's,
Elements, Test), its screen and its XLSX; the contract gives the book and its XLSX, the screen
is the app's (its port).

## appDocs.bookOf

- `app/docs.js:56` `export const bookOf = (H, node, title, checks, problems = [], own = []) => ({ sheets: [...own, elementsSheet(H,`
- `app/docs.js:27` `export function elementsSheet(H, node, title) {`
- `app/docs.js:39` `export function testSheet(title, checks) {`
- `app/app.js:148` `if (this.scope === 'house' && CATALOG) own = houseSheets(/** @type {any} */ (node), CATALOG, /** @type {any} *`
- `app/app.js:150` `try { own = await roomSheets(/** @type {any} */ (node), CATALOG, ROOMS[this.state.room], LAID); }`

## appDocs.saveXlsx

- `app/docs.js:68` `export async function saveXlsx(book, file) {`

## The screen

The pieces docs and sheet and the part sheetView run in the browser only: here their lines.

- `app/docs.js:143` `part('docs', ...)`: the same piece: the book of what is shown, when there is one.
- `app/docs.js:144` `part('sheet', ...)`: the same piece: the title, the tabs (a sheet each), the table.
- `app/docs.js:154` `component('sheetView', sheetView);`
- `app/docs.js:40` `({ name: 'Test', tree: 'open', ...`: a tree's rows open at first (Sheet.tree), else closed.
- `app/docs.js:176` `if (d.ready) d.ready({ set: ..., restore: ..., xlsx: ... })`: the screen given to the page
  (DocsScreen: set, xlsx).
- `app/docs.js:226` `go(name, row) {`: a link into the book (the Estimate's to the Notes): its sheet, its row in view, flashed.

## Not as in the prototype, on purpose

- The sheets are their modules' (house/docs, room/docs: with Excel's formulas, each with its
  value); here only Elements, Test, the screen and the XLSX.
- The house's book has Products (the library); its Estimate is each room's.
- The Test: the checks it is given and the cabinets' and the docs files' (each by its
  module); it checks nothing itself (the prototype's writes the cabinets' check,
  app/docs.js:57). The house's: every room's docs file against its room.
- Marks ✓ and ✗ (green, red), the prototype's 'ok' and 'fail'.
- The XLSX: SheetJS by import ('xlsx', the import map's CDN), the prototype's by a script tag
  (app/docs.js:60); a percentage with the format 0%.
- The screen read only: no cell to type into; to try other numbers, the XLSX; no Restore data
  (app/docs.js:235, app/app.js:200): nothing to restore. A link into the book opens its sheet
  at its row (app/docs.js:226 go).
- Elements: a room's from its node in the house's tree (the prototype's the same); under each
  node its boards (each as the cut list names it, its board, its corner and size in the node's
  axes), the prototype's none. A tree's rows made as they are opened, not made once and hidden.
