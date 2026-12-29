# ts

The app in TypeScript, built contract first. Every change of the project is made here.

The prototype, in JavaScript, is in `../proto/` (its own page, its tests at `/proto/test/`),
only read: the audits cite its lines (file:line from `proto/`); the records
(`test/*.record.json`) keep what the modules gave when they agreed with it, so the tests no
longer read it. Until the engine here takes over, `../index.html` sends the page to it.

```
ts/
  project.md                     this
  tsconfig.json                  strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes
  build.json                     src/ compiled to ../js/: `npx tsc -p ts/build.json`
  show.ts                        how a use case or a check tells its story: story(), show(),
                                 thrown(), covered(), told()
  api/<module>.d.ts              the contract: types only, the user's; seen in `git diff ts/api`
  src/<module>.ts                the implementation, typed by its contract
  case/<module>.ts               the use cases: stories on small data written in them
  case/<module>.out              their output, kept: `git diff` shows when what the code gives
                                 changes
  case/<module>.md               the audit: each operation and the prototype's calls it stands for
  test/<module>.<check>.ts       a check of a module: its data whole, its rules against the
                                 prototype's; .out its output, kept
  test/project.<check>.ts        a check of the whole project (none yet)
```

Beside `ts/`, in the project's root:

```
data/<folder>/…                  the app's data, by its owner's folder: library, room, house
                                 (see below)
js/                              the app in JavaScript: ts/src compiled, the same paths
                                 (js/core/geometry.js); never edited, compiled again
```

A module is a path (core/geometry, library/catalog), the same in `api/`, `src/` and `case/`: the
three are one to one (a contract of types only would be its `api/` alone). `test/` holds
checks at the path of the module they check, only where there is something to check beyond the
use cases. Checks need nothing of `src/` beyond what the project has: no helper is put in the
code for a check.

Two kinds of stories, apart:
- a use case (`case/<module>.ts`): how the contract is used, on small data written in it, so
  each number it shows comes from what is in front of the reader;
- a check (`test/<module>.<check>.ts`): what the use cases cannot show; now:
  - `data`: the data the module owns, whole, read into its types at run time;
  - `record`: the module's results on the real data against its record (`<module>.record.json`,
    made when they agreed with the prototype); a ✗ is a change, a fault or meant (then
    `RECORD=1` records it anew, and the record's diff is read).

Rules:
- `api/` imports only `api/`; it holds `export interface` and `export type` only, each with a
  line saying what it is or does.
- `core` knows no project: its contracts and code speak of points, boxes, regions and solids,
  never of the house. The house is in the use cases: each story says, in a `// prototype:` line,
  which places of the prototype it stands for (removed when the rewrite is done).
- A contract without stories is not accepted: every operation is called in a story. The module
  comes into its stories through covered(); their output ends with told(): ✓, or which are not.
- An operation without a caller is not accepted: case/<module>.md lists, for each operation,
  the calls of the prototype it stands for, file:line and the line as it is.
- `src/` imports `api/` (types) and `src/`, each path ending `.js` as the browser loads it
  (`'../core/json.js'`). An implementation is typed by its contract, so tsc fails when the two
  part. A contract is a `.d.ts`: tsc compiles none of it, so `js/` holds `src/` only.
- `case/` and `test/` import `api/` (types), `src/` and `show.ts`. The implementation is typed
  by the contract, so a use case sees the contract only. A `record` check imports `js/` instead:
  what the browser runs is what is held to its record, seen through the contract.
- Between modules, the project's direction: `core` ← `library` ← `room`, `house` ← `app`.
  Inside `library`: `catalog` ← `shapes`; only the catalog draws a shape, as a room asks its
  product's kind.
- A type has one owner, the module that says what it means; others import it from its `api/`,
  never copy it. A type two modules need that do not stand on each other goes down to the
  lowest module both stand on. An opaque type is made by its owner only.
- Names by the usual conventions; the code reads plainly:
  - a type is a noun; an operation a verb, a getter or a question (`isEmpty`);
  - a name says what a thing is or what it does; no short words but the usual ones;
  - one letter only where a convention gives a reason: the axes `x`, `y`, `h`, a loop's `i`,
    `j`, `k`;
  - one name, one idea in the whole project; a local name does not hide another.
- A message for the user (an issue, a check's finding): a list in it, however short, an item a
  line after a dash (`\n– item`), never items after commas.
- No `any`, no `as`, no `@ts-ignore`, no `null`: nothing is `[]` or `0`, a single thing that may not
  be is `| undefined`. Lines of 100 characters at most; a step a named variable.

`data/`: the app's data, at the project's paths (`data/library/products/boards.json`): copied
from the prototype and put right here, the prototype's own files untouched. A file whose shape
changes takes the next version of its format. A file holds only what the code reads, in a
shape a type can take: its reader knows every key, and a key it does not know is a fault. A
file's types live in the implementation of the module that reads it (`src/<module>.ts`),
never in `api/`: the module gives the others its contract, not its files. Files are written
as `json.stringify` writes them: keys in natural order, an object a field a line, as deep as
the data goes; a list with no object in it on its line.

Libraries, as Alpine and Three are, at a pinned version: Valibot 1.6.0 (the schemas a file is
checked by), SheetJS 0.18.5 (the Documents as an XLSX file, read on the first export). `src/`
imports them by name (`import * as v from 'valibot'`, `import('xlsx')`); the page that runs
`js/` maps the names to the CDN (jsDelivr) in its import map:
`{"imports": {"valibot": "https://cdn.jsdelivr.net/npm/valibot@1.6.0/+esm",
"xlsx": "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm"}}`.
tsc and the use cases find it in a `node_modules/` beside the project, never committed.

Layers: the modules stand in layers, the lowest first: core, library, room, house, app. A module
uses only one of a lower layer or of its own, never one above it (a room knows no house, the
library no room, core no project), and no modules use each other round a circle.
`test/project/layers.ts` checks both on every import of `api/` and `src/` (a type imported is a
dependency too) and says each import against the rule, each circle, where it is.

Diagrams: `doc/project.svg` (the folders, the modules, what each reads and imports),
`doc/flow.svg` (the data from the files through the operations to their ends) and
`doc/types.svg` (the house's tree as assembled, the contracts' types), made again by `npx tsx
ts/diagram/make.ts` and committed with the code they draw. Nothing in them is written by hand:
the TypeScript compiler (typescript 5.9.3) reads `api/` and `src/` (each module's note, its
operations, their types, whom each calls, the formats each reads), the tree is the house
assembled from `js/`; ELK (elkjs 0.10.0) lays them out. Both from the same `node_modules/`;
`ts/diagram/tsconfig.json` checks the diagrams' code (`tsc -p ts/diagram`).

Use cases run in Node (tsx). One that reads the disk names Node's types itself
(`/// <reference types="node" />`, from `@types/node`), so `src/` never sees them.

Run a module's use cases, a check, and keep their output:
`npx tsx ts/case/core/geometry.ts > ts/case/core/geometry.out`
`npx tsx ts/test/library/catalog.data.ts > ts/test/library/catalog.data.out`
`npx tsx ts/test/library/catalog.record.ts > ts/test/library/catalog.record.out`
`RECORD=1 npx tsx ts/test/library/catalog.record.ts` (a meant change: the record made anew)
