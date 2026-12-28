# app/finish: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The screen (the piece finish, the part finishPanel) runs in the browser only: here its lines.

## finishPanels.panelOf

- `app/finish.js:22` `export function panelOf(files, choice, catalog, laid) {`
- `app/finish.js:83` `this.rows = this.files && C ? panelOf(this.files, CHOICES.get(this.id) || {}, C, host.laid(this.id)) : null;`

## The screen

- `app/finish.js:40` `part('finish', ...)`: the same piece: the metal, the boards, each layout of tiles, its
  surfaces' points, the check, Export and Back to the files.
- `app/finish.js:66` `component('finishPanel', (/** @type {Host} */ host) => ({`

## Not as in the prototype, on purpose

- A layout's direction: its length along (lengthAlong), a surface's point its start (the scene
  v2's starts); the prototype's dir and offset.
- A surface's least pieces: at its low and high edge along x and y (EdgeCuts: low, high); the
  prototype's x0, x1, y0, y1.
- The room's files read here (room/assembly, room/cabinets: read); Export: the files to put in
  data/room/.
