# room/docs: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The prototype's room/docs.js makes the cut list, the estimate and the notes as it writes the
sheets (its docs file's formulas and placeholders: {nodes:hinge}, {n:drawersD}); the contract
gives them as data, counted, for the views' sheets (app/docs), the room's and the house's.

## roomDocs.cutList

- `room/docs.js:53` `export function cutList(parts) {`
- `room/docs.js:181` `const blockRows = (/** @type {string} */ id) => {`
- `room/docs.js:172` `const longFirst = (/** @type {CutRow[]} */ rows) => rows.map(row => (row.a >= row.b ? row : { ...row, a: row.b`
- `room/docs.js:175` `const frontFunction = (/** @type {Front} */ f) => COST.labels.fronts.find((/** @type {any} */ e) => e.type ===`
- `room/docs.js:197` `function blockTotals() {`

## roomDocs.read

- `room/docs.js:109` `const docs = await readFormat(new URL(`${room.id}.docs.json`, import.meta.url), 'docs', DOCS, `room: ${room.id`

## roomDocs.estimate

- `room/docs.js:118` `export function docsOf({ cabinets, file, docs, catalog, laid }) {`
- `room/docs.js:136` `const ITEMS = COST.categories.flatMap(c => c.items).map(item => {`
- `room/docs.js:138` `return { ...item, id: /** @type {string} */ (item.id), qty: item.qty, use: item.use, refs: item.refs, name: it`
- `room/docs.js:245` `if (prefix === 'nodes') return counts.fittings[rest] || 0;`

## roomDocs.notes

- `room/docs.js:143` `const NOTES = COST.notes.flatMap(section => section.notes);`
- `room/docs.js:301` `COST.notes.forEach((section, i) => {`

## roomDocs.check

- none: the prototype's notes are text with placeholders, nothing to check

## Not as in the prototype, on purpose

- Every piece in a block: the blocks by the pieces' kinds and boards, their codes and order the
  module's (FR, LI, CO, PA, PS, KO, SZ, PL, BL, PK, GK); the prototype's from its docs file
  (room/docs.js:182: a block it does not list leaves its pieces out).
- A front's name by what it does (door, drawer, dummy front, front on an appliance door …),
  from how it opens; the prototype's from its docs file's words (room/docs.js:175).
- Every product standing in the room counted, with its options, where each stands; the
  prototype counts what its docs file names, by role or node ({nodes:…}, {n:…}).
- The docs file v3: plain data (the banding of each board, the cutting, the rules' products
  and how many a thing, the extras, the notes in plain text with their references); no formula, no
  placeholder, no waste, no reserve, no edge allowance (room/docs.js:194, 308: the prototype's
  quantities are formulas of its sheets, with waste 15% and an edge allowance 10%).
- A thing bought whole: a sheet, a piece, a pack; a measure (m, m²) as counted; the boards of
  several rooms together, then whole (the house's estimate). The prototype rounds each item of
  each room up (ROUNDUP, room/docs.js:40).
- The cutting: every sheet's cuts; the prototype's the carcasses' and the drawers' only.
- A note's references checked (a carcass, a place, a node, a product): not found, marked; the
  prototype's notes are text with placeholders of the model's numbers.
- A row's m², banding and cutting counted here (to 0.001), every row's cutting too; the
  prototype's are formulas of the sheet, cutting only where its docs file says (block.cut).
