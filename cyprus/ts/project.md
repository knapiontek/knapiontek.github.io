# ts

The app in TypeScript, built contract first. Every change of the project is made here.

```
ts/
  project.md            this
  tsconfig.json         strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes
  api/core/geometry.ts  the contract: types only, the user's; a change is seen in `git diff ts/api`
  src/core/geometry.ts  the implementation: export const geometry: Geometry = { … }
  test/core/geometry.ts the use cases: stories of the house, each line a call and what it gives
  test/core/geometry.txt  their output, kept: `git diff` shows when what the code gives changes
  test/core/geometry.md  the audit: each operation and the prototype's calls it stands for
  test/show.ts          how a use case tells its story: story(), show(), thrown()
  data/library/…        the app's data (see below)
  test/data/library.ts  the check of the data the module owns; .txt its output, kept
```

Every module the same three files, at its path in the project (core/hierarchy:
api/core/hierarchy.ts, src/core/hierarchy.ts, test/core/hierarchy.ts).

Two kinds of tests, apart:
- a use case (`test/<module>.ts`): how the contract is used, on small data written in it, so
  each number it shows comes from what is in front of the reader;
- a data check (`test/data/<folder>.ts`): the data the module owns, whole, read into its types
  at run time.

Rules:
- `api/` imports only `api/`; it holds `export interface` and `export type` only, each with a
  line saying what it is or does.
- `core` knows no project: its contracts and code speak of points, boxes, regions and solids,
  never of the house. The house is in the use cases: each story says, in a `// prototype:` line,
  which places of the prototype it stands for (removed when the rewrite is done).
- A contract without stories is not accepted: every operation is called in a story. The module
  comes into its stories through covered(); their output ends with told(): ✓, or which are not.
- An operation without a caller is not accepted: test/<module>.md lists, for each operation,
  the calls of the prototype it stands for, file:line and the line as it is.
- `src/` imports `api/` (types) and `src/`. An implementation is typed by its contract, so tsc fails
  when the two part.
- `test/` imports `api/` (types), `src/` and `test/show.ts`. The implementation is typed by the
  contract, so a use case sees the contract only.
- Between modules, the project's direction: `core` ← `library` ← `room`, `house` ← `app`.
- A type has one owner, the module that says what it means; others import it from its `api/`,
  never copy it. A type two modules need that do not stand on each other goes down to the
  lowest module both stand on. An opaque type is made by its owner only.
- Names by the usual conventions; the code reads plainly:
  - a type is a noun; an operation a verb, a getter or a question (`isEmpty`);
  - a name says what a thing is or what it does; no short words but the usual ones;
  - one letter only where a convention gives a reason: the axes `x`, `y`, `h`, a loop's `i`,
    `j`, `k`;
  - one name, one idea in the whole project; a local name does not hide another.
- No `any`, no `as`, no `@ts-ignore`, no `null`: nothing is `[]` or `0`, a single thing that may not
  be is `| undefined`. Lines of 100 characters at most; a step a named variable.

`data/`: the app's data, at the project's paths (`data/library/products/boards.json`): copied
from the prototype and put right here, the prototype's own files untouched. A file whose shape
changes takes the next version of its format. A file holds only what the code reads, in a
shape a type can take: its reader knows every key, and a key it does not know is a fault. A
file's types live in the implementation of the module that reads it (`src/<module>.ts`),
never in `api/`: the module gives the others its contract, not its files. Files are written
as `json.fileText` writes them: keys in natural order.

Use cases run in Node (tsx). One that reads the disk names Node's types itself
(`/// <reference types="node" />`, from `@types/node`), so `src/` never sees them.

Run a module's use cases, a data check, and keep their output:
`npx tsx ts/test/core/geometry.ts > ts/test/core/geometry.txt`
`npx tsx ts/test/data/library.ts > ts/test/data/library.txt`
