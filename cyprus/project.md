# Cyprus

The house "Dom w papawerach 5 (G)" (archon.pl), as built: its model in 3D and 2D, its documents, its cabinets, its finish.
What the code says is in the code; these files hold what it does not: what each folder is for, the rules and their reasons.

| Folder / file | What |
|---|---|
| `index.html` | the page: a shell the app fills |
| `app/` | the page's modes: 3D, 2D, Documents, Cabinet, Finish; the app's settings |
| `core/` | general code: no house, no room, no product |
| `house/` | the site and the house: the model, as built |
| `room/` | what stands in the rooms: scenes, cabinets, tiles |
| `library/` | the outside world: products as sold, materials, shops |
| `archon/` | the source: archon's drawings |
| `doc/` | the rules in words, the diagrams, `TODO.md` |
| `test/` | one test per module, at its path |
| `types.js` | the contracts between modules (types only) |

Served by Caddy (`toggle-caddy.sh`): `http://localhost:8080/` the page, `/test/` the tests. The type check: `npx tsc -p jsconfig.json`.

## Diagrams

`doc/project.svg` (modules, who imports whom, what each reads), `doc/flow.svg` (the files, each where it
is read, through the modules into `app/app.js` and the outputs), `doc/types.svg` (the hierarchy's node types as built, the
contracts of `types.js`). Every word from the repo: the graph from the code (imports, reads, exports, CDN addresses, the house
as built, the typedefs), the notes from the `project.md` tables. Made, never drawn:
`npm i --prefix /tmp/elk elkjs`, then `ELK=/tmp/elk/node_modules/elkjs/lib/elk.bundled.js node doc/svg/make.mjs`. Again after a
change to the modules, the types or the model.

## Architecture

The flow: the files → one transformation (`assembleHouse`) → the outputs (3D, 2D, Documents, Cabinet, Finish). To keep it:

1. **One question, one place.** Before writing code, find where the answer lives; use it or extend it there. Knowledge written twice is a fault: one place answers, the other calls it.
2. **A module reads the files beside it, and no others**; it hands on its result. No module carries another's file.
3. **A module is given only what it is to do**: a room its node, never the house; an editor its room's id. Nothing reaches up the tree or into a neighbour.
4. **Dependencies one way: `core` ← `library` ← `room` ← `house` ← `app`.** No import against it; an output (`app/*.js`) imports no other output and no `house/`.
5. **`app/app.js` is the junction**: it calls the transformation and hands each output what it needs. It holds no data and answers no question of its own.
6. **What crosses a module's edge is typed in `types.js`**, the files' formats too. No `any` at an edge.
7. **The data give parameters; the code gives a family's form.** No solids, no coordinates of another place in the data; a variant writes only what is its own (`families`).
8. **One coordinate system**: right-handed, mm; a thing's zero at its back (the wall), its front at −y; placed by offsets and quarter turns, never a mirror. A distance from a wall in a file is positive, turned into a coordinate once, where it is read.
9. **Computed when asked and passed on**; no state of the whole, no getters, no setters: data in, data out.
10. **A file that is one thing, with one way in, stays whole.** Split only to remove an edge, never for size.
11. **Every change proved**: the whole output (the house, the rooms, their pieces, the sheets, the products' shapes) the same before and after, or each difference stated; then `tsc`, the tests, the page (Rules, 11). The diagrams made again: a new edge in them is explained or removed.

## Rules

1. **The repo is the truth; the app never writes it.** Data is plain JSON, frozen once read. An edit in the app (Cabinet, Finish) is a draft until a reload; an export is a download, put in the repo by hand.
2. **No exceptions per element.** An element is a node drawn at its offsets, by its type; no `if` for one door, one room, one cabinet. What differs is in the data, as a node of the hierarchy, never as a rule in the code.
3. **No invented types or names.** A new type, field or name is agreed first.
4. **Real products only.** A product is one a maker sells, with the maker's sizes and rules (from its catalogue, its drawings); nothing guessed. None in the size needed: made to measure, marked so.
5. **The cabinets to the millimetre.** The pieces the workshop cuts (CNC: boards only; holes drilled by hand) are checked piece by piece in the tests; a change to one is deliberate and stated.
6. `core` knows no project: every name and rule comes from its caller.
7. `types.js` holds only what one module counts on from another; a module takes a type by `import('…/types.js')` in a comment.
8. Libraries from their CDN only; nothing installed for the page.
9. No dead code: code comes in when something uses it. No code that checks the `.md` files.
10. Tests by use cases: each module's API as the project uses it, on its own data and the project's; every export called in one.
11. Before every delivery: `tsc` strict, the tests (in the browser), a look at the page.
12. English in code and data; Polish only for proper and trade names. Notes are a person's only: the designer's, in a cabinets file.
