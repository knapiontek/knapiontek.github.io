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
```

Every module the same three files, at its path in the project (core/hierarchy:
api/core/hierarchy.ts, src/core/hierarchy.ts, test/core/hierarchy.ts); a use case's data beside
it (test/core/<module>.json).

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
- No `any`, no `as`, no `@ts-ignore`, no `null`: nothing is `[]` or `0`, a single thing that may not
  be is `| undefined`. Lines of 100 characters at most; a step a named variable.

Use cases run in Node (tsx). One that reads the disk names Node's types itself
(`/// <reference types="node" />`, from `@types/node`), so `src/` never sees them.

Run a module's use cases and keep their output:
`npx tsx ts/test/core/geometry.ts > ts/test/core/geometry.txt`
