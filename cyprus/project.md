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

`doc/project.svg` (the modules: who imports whom, what each reads), `doc/flow.svg` (the files, through the modules, into
`app/app.js` and the outputs), `doc/types.svg` (the node types as built, the contracts of `types.js`). Made from the repo, never
drawn: the graph and every note from the code (a folder's or a file's note: a `@diagram <what>: <note>` line; `@diagram
makes:` the node types a module adds; the generator stops on one missing, so they stay). `npm i --prefix /tmp/elk elkjs`, then
`ELK=/tmp/elk/node_modules/elkjs/lib/elk.bundled.js node doc/svg/make.mjs`; again after a change to the modules, the types or the
model. Edges join one way only: those into a node join on their way (a dot where they do), those out go each its own way; a
crossing without a dot is no relation.

## Rules

The flow: the files → one transformation (`assembleHouse`) → the outputs (3D, 2D, Documents, Cabinet, Finish). Every rule keeps it.

### The data
1. **The repo is the truth; the app never writes it.** Plain JSON, frozen once read. An edit in the app (Cabinet, Finish) is a draft until a reload; an export is a download, put in the repo by hand.
2. **No exceptions per element.** A node is drawn at its offsets, by its type; no `if` for one door, one room, one cabinet. What differs is in the data, never a rule in the code.
3. **Real products only**: a maker's, with its sizes and rules; nothing guessed. None in the size needed: made to measure, marked so.
4. **The data give parameters, the code a drawing's form.** A product names its drawing (`draw`, the simplest too: a box, a pipe) and gives its sizes; it is whole, nothing shared because it is equal today; what may be chosen of it (a metal, a colour, a length) its own options.
5. **A person's file keeps the person's measures**: a cabinets file x and h as drawn, depths from the wall. The engine turns them into the model's coordinates once, where it reads them: right-handed, zero at the wall, the front at −y; placed by offsets and quarter turns, never a mirror. Every size in millimetres, and less than a millimetre is nothing: a thinner piece is none, two points nearer are one (core/geometry.js `MM`); no tolerance of a module's own.
6. **English** in code and data; Polish only for proper and trade names. **Notes are a person's, for the user**: the house's changes to archon, a room's Documents, the designer's cabinets; kept. None of the LLM's own. A note says how to make or fit it, what is assumed, what is to decide; a number in it from the model or the maker's data (`{…}`), never by hand.

### The code
7. **One question, one place.** Find where the answer lives; use it or extend it there. Knowledge written twice is a fault.
8. **A module reads the files beside it, and no others**, and hands on its result.
9. **A module is given only what it is to do**: a room its node, never the house; an editor its room's id.
10. **Dependencies one way: `core` ← `library` ← `room` ← `house` ← `app`.** `core` knows no project; an output (`app/*.js`) imports no other output and no `house/`.
11. **`app/app.js` is the junction**: it calls the transformation and hands each output what it needs; it holds no data and answers no question of its own.
12. **`types.js`: what crosses a module's edge**, the files' formats too; taken by `import('…/types.js')` in a comment. No `any` at an edge.
13. **Computed when asked and passed on**: no state of the whole, no getters, no setters.
14. **A file that is one thing, with one way in, stays whole**; split only to remove an edge.
15. **No invented types or names**: agreed first.
16. **Libraries from their CDN only**; nothing installed for the page.
17. **No dead code**: code comes in when something uses it; nothing for the tests only (a function no module calls goes; one its module calls may be exported for its test); no code that checks the `.md` files.

### Every change
18. **The cabinets to the millimetre**: the pieces the workshop cuts (CNC: boards only; holes drilled by hand) are checked piece by piece in the tests; a change to one is deliberate and stated.
19. **Tests by use cases**: each module's API as the project uses it, on its own data and the project's; every export called in one.
20. **Proved before delivery**: the whole output the same before and after, or each difference stated (`node test/snapshot.mjs`); `tsc` strict; the tests in the browser; a look at the page; the diagrams made again, a new edge in them explained or removed.
