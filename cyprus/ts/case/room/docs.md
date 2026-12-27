# room/docs: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The prototype's room/docs.js makes the cut list and counts the products (its docs file's
placeholders: {nodes:hinge}, {n:drawersD}) as it writes the sheets; the contract gives them as
they are counted, for the room's sheets and the house's.

## roomDocs.cutList

- `room/docs.js:53` `export function cutList(parts) {`
- `room/docs.js:181` `const blockRows = (/** @type {string} */ id) => {`
- `room/docs.js:172` `const longFirst = (/** @type {CutRow[]} */ rows) => rows.map(row => (row.a >= row.b ? row : { ...row, a: row.b`
- `room/docs.js:175` `const frontFunction = (/** @type {Front} */ f) => COST.labels.fronts.find((/** @type {any} */ e) => e.type ===`
- `room/docs.js:197` `function blockTotals() {`

## roomDocs.products

- `room/docs.js:245` `if (prefix === 'nodes') return counts.fittings[rest] || 0;`

## Not as in the prototype, on purpose

- Every piece in a block: the blocks by the pieces' kinds and boards, their codes and order the
  module's (FR, LI, CO, PA, PS, KO, SZ, PL, BL, PK, GK); the prototype's from its docs file
  (room/docs.js:182: a block it does not list leaves its pieces out).
- A front's name by what it does (door, drawer, dummy front, front on an appliance door …),
  from how it opens; the prototype's from its docs file's words (room/docs.js:175).
- Every product in the room counted by its key, where each stands; the prototype counts what
  its docs file names, by role or node ({nodes:…}, {n:…}).
- A row's m², banding and cutting counted here (to 0.001), every row's cutting too; the
  prototype's are formulas of the sheet, cutting only where its docs file says (block.cut).
