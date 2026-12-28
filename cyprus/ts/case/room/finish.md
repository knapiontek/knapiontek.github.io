# room/finish: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## finishes.metals

- `room/finish.js:23` `export function metalsOf(catalog) {`
- `app/finish.js:35` `metal: done.scene.metal ?? null, metals: metalsOf(catalog), boards, tiles,`

## finishes.standIns

- `room/finish.js:35` `export function standIns(catalog, key) {`
- `app/finish.js:27` `options: standIns(catalog, from).map(k => ({ k, name: name(k) })) })).filter(b => b.options.length > 1);`

## finishes.finish

- `room/finish.js:65` `export function finishOf(files, choice, catalog) {`
- `app/finish.js:111` `const empty = !Object.keys(c).length, said = await host.show(this.id, empty ? null : finishOf(this.files, c, C));`

## finishes.check

- `room/finish.js:95` `export function finishChecks(files, catalog) {`
- `app/finish.js:36` `checks: finishChecks(done, catalog).filter(c => c.items.length)`

## finishes.exports

- `room/finish.js:115` `export function exportsOf(id, files, finished) {`
- `app/finish.js:124` `const out = exportsOf(this.id, this.files, finishOf(this.files, CHOICES.get(this.id) || {}, C));`

## Not as in the prototype, on purpose

- The products named found where the files name them (the scene's fixtures, lamps and tiles;
  the cabinets' hardware, appliances, a group's runner, the boards), the prototype's by a walk
  of every object with a product (JSON.parse's reviver); an option offered asked of the
  catalog (catalog.product with it), the prototype's read from the product's options.
- The tiles chosen as the scene names them: their axis (lengthAlong), each surface's start
  (starts, by its surface), the prototype's dir and offset.
- One check (Check), the prototype's a list of one.
- The patterns to choose: room/tiles' (tiles.patterns), the prototype's re-exported here; the
  room's files read by room/assembly and room/cabinets, the prototype's readFiles here.
- A product's metal as the library has it (products v7: metal, as the prototype's), the colour
  it is sold in.
