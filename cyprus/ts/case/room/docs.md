# room/docs: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## roomDocs.read

- `room/docs.js:25` `export const DOCS = 1;   // of the format docs`
- `room/docs.js:109` `const docs = await readFormat(new URL(`${room.id}.docs.json`, import.meta.url), 'docs', DOCS, `room: ${room.id`

## roomDocs.sheets

- `room/docs.js:106` `export async function roomSheets(room, catalog, assembled, laid = []) {`
- `room/docs.js:118` `export function docsOf({ cabinets, file, docs, catalog, laid }) {`
- `room/docs.js:53` `export function cutList(parts) {`
- `room/docs.js:181` `const blockRows = (/** @type {string} */ id) => {`
- `room/docs.js:172` `const longFirst = (/** @type {CutRow[]} */ rows) => rows.map(row => (row.a >= row.b ? row : { ...row, a: row.b`
- `room/docs.js:173` `const sortRows = (/** @type {CutRow[]} */ rows) => rows.sort((x, y) => x.name.localeCompare(y.name) || y.a - x`
- `room/docs.js:175` `const frontFunction = (/** @type {Front} */ f) => COST.labels.fronts.find((/** @type {any} */ e) => e.type ===`
- `room/docs.js:164` `const edgeCounts = (/** @type {CutRow} */ row) => {`
- `room/docs.js:152` `const cutoutLines = (/** @type {CutRow} */ row) => [...new Set(row.drillings.flatMap(({ drilling }) => drillin`
- `room/docs.js:154` `function cutoutLegend() {`
- `room/docs.js:197` `function blockTotals() {`
- `room/docs.js:73` `function cutListSheet(spec) {`
- `room/docs.js:267` `function evalQty(expr, totals, quantities) {`
- `room/docs.js:310` `const toExcel = (/** @type {string} */ expr, /** @type {import('../core/estimate.js').EstimateRef} */ ref) => `
- `room/docs.js:315` `const E = estimate({ title: COST.page.heading, info: fill(COST.page.info),`
- `core/estimate.js:45` `export function estimate(spec) {`
- `room/docs.js:301` `COST.notes.forEach((section, i) => {`

## roomDocs.check

- `app/app.js:151` `catch (e) { checks.push({ name: 'Documents: the room\'s files', about: 'Its docs\' file read and its sheets ma`

## Not as in the prototype, on purpose

- The docs file in its version 4: its texts plain (the prototype's placeholders {m:carcass},
  {s:strip.depth}, {=…} filled once, with the values of the day, by the prototype's fill); the
  designer keeps them true to the design.
- A quantity: one shape (Quantity: of, times, allowance, per, up), its terms the room's
  sources by name; no formula in the file, no parser (the prototype's evalQty: its formula as
  JavaScript, room/docs.js:267). Its value and its formula from the same terms: the same
  value, the formula's text in its own shape where it differs (17924*0.001 for 17924/1000; a
  plasterboard's sheet 3.12 for (1200*2600/1000000); ROUNDUP(…,2) for ROUNDUP(…*100,0)/100).
- The counts by the module's names (count.drawers.drawer for {n:drawersD}, count.placed.hinge
  for {nodes:hinge}, count.placed.fridgeFreezer for {nodes:fridge}); the runners by length from
  the drawers of board (count.runners.350).
- A fault of the file (a block, a source, a rate, a product the room has not): listed, the
  sheets still made, its cell NaN (–); the prototype threw on some.
- The notes stand on their own: no id, nothing refers to them (the prototype's 'see note N'
  of an item, its note's appliance), they refer to nothing of the file; a reference not kept
  true is lost (the prototype's 'see note undefined'). An appliance's links copied into its
  note's own once.
- The cut-outs' legend in a fixed order (sink, hob, basin), the prototype's its design's.
- No cell to change on the page (the workbook's): the parameters, the prices, a quantity given
  are numbers of the XLSX.
