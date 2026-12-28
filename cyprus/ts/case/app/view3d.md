# app/view3d: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## views3d.create

- `app/view3d.js:104` `export function createView3d({ catalog, canvas, light, edges, sight, walker }) {`
- `app/app.js:221` `PLOT = createView3d({ catalog, canvas, light: view.light, edges: view.edges, sight: view.sight, walker: view.wa`

## views3d.coversOf

- `app/view3d.js:86` `export function coversOf(H, path, floors) {`
- `app/app.js:124` `if (SITE && this.focus) for (const k of coversOf(SITE, this.focus, Object.keys(this.layerBlocks.find((/** @typ`

## show, visible, edges, room, view, sun

- `app/view3d.js:330` `function show(hierarchy, node, options = {}) {`
- `app/app.js:231` `PLOT.show(site, /** @type {any} */ (site.root), { around: 'house' });`
- `app/view3d.js:656` `function visible(on) {`; `app/app.js:245` `PLOT.visible(k => this.on(k));`
- `app/view3d.js:665` `function showEdgesOf(on) { showEdges = on; visible(ON); }`; `app/app.js:246`
- `app/view3d.js:667` `function pickRoom(path) { ROOM = path; visible(ON); }`; `app/app.js:233`
- `app/view3d.js:675` `function view(name, focus) {`; `app/app.js:129` `PLOT.view('front', this.focus);`
- `app/view3d.js:1023` `function setSun(s) {`; `app/app.js:232` `PLOT.sun(sun.state);`

## resize, dispose, camera

- `app/view3d.js:1012` `function resize() {`
- `app/view3d.js:1042` `function dispose() { clear(); controls?.dispose(); renderer?.dispose(); for (const m of MATERIALS.va`

## meshes, lines, count (what a test reads)

- `app/view3d.js:1049` `meshes: () => MESHES.map(g => g.mesh),`
- `app/view3d.js:1051` `lines: () => LINES.map(l => l.mesh),`
- `app/view3d.js:1053` `count: () => ({ pieces: pieceCount, meshes: MESHES.length, lines: LINES.length, skipped }),`

## movers, toggle, toggleAll, moverAt

- `app/view3d.js:1055` `movers: () => [...MOVERS.values()],`
- `app/view3d.js:736` `function toggle(v, on) {`
- `app/view3d.js:744` `function toggleAll(on) { for (const v of MOVERS.values()) v.goal = on ? 1 : 0; go(); }`
- `app/app.js:198` `[{ name: this.opened ? 'Close' : 'Open', pressed: this.opened, go: () => { this.opened = !this.opened; PLOT?.toggl`
- `app/view3d.js:746` `function moverAt(x, y) {`; `app/app.js:227` `const v = PLOT?.moverAt(e.offsetX, e.offsetY);`

## walk, walking, walkTo, walker

- `app/view3d.js:948` `function walk(on) {`
- `app/app.js:197` `'3d': [[{ name: 'Walk', cls: 'walk', go: () => { if (PLOT) PLOT.walk(!PLOT.walking()); } }],`
- `app/view3d.js:1062` `walkTo: (/** @type {number} */ x, /** @type {number} */ y) => !!WALK && stepTo(x, y),`
- `app/view3d.js:1064` `walker: () => (WALK ? [WALK.x, WALK.y, WALK.feet] : null),`

## Not as in the prototype, on purpose

- What is drawn: a model in 3D (library/shapes: Model3d), its nodes' parts, layers and floors as
  given; the prototype reads a hierarchy's nodes (their parts, else their product's shape, the
  setting metal, a node's type: cabinetGroup, product, a room's area). The view knows no house
  and no room.
- A mesh, a set of lines: given with their group and look (ViewMesh, ViewLines); the
  prototype's in three's userData. A moving part's mesh found by its pivot, not by userData.
- A drawer slides by its runners (library/shapes: Slide, its direction and distance, the mover
  it opens after); the prototype's mover with slide, its axis and travel, behind.
- The lamps' lights: spots (library/shapes: Light); the prototype's a pendant's point too.
- three.js by the import map ('three', 'three/addons/'); the prototype's from its CDN's URL.
- The forms drawn: those of library/shapes (no disc, sphere, torus, plane: a ring, a rectangle).
