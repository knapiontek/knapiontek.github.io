# ts

The app in TypeScript, built contract first. Every change of the project is made here.

```
ts/
  project.md          this
  tsconfig.json       one for all of ts/: strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes
  api/                the contracts, the user's: types only, no code. A change here is a decision: `git diff ts/api`
    core/geometry.ts
    core/…            hierarchy, tools, surfaces, walk, plan, sheet, estimate, ui
    library/…         catalog, shapes
  src/                the implementations, each at its contract's path: src/core/geometry.ts gives a Geometry
  test/               the use cases, each at its contract's path, its data beside it (test/core/<module>.json)
    uses.ts           what every use case uses: Check, near, same, throws
    run.ts            (with the first implementation) every use case run against src/
```

Rules:
- `api/` imports only `api/`; it holds `export interface` and `export type` only.
- `src/` imports `api/` (types) and `src/`; an implementation is typed by its contract (`export const geometry: Geometry`), so tsc
  fails when the two part.
- `test/` imports `api/` (types) and `test/uses.ts` only: a use case is given its module as an argument and knows no
  implementation. Only `test/run.ts` imports `src/`.
- Between modules, the project's direction: `core` ← `library` ← `room`, `house` ← `app`.
- No `any`, no `as`, no `@ts-ignore`, no `null`: nothing is `[]` or `0`, a single thing that may not be is `| undefined`.
