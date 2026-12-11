# To do

One step at a time: a module's API and examples first, then its code and test; every step ends with `tsc`, the tests in the
browser and a look at the page (rule 20). First what could go wrong in the workshop or on site, then the model, then the
viewing.

### 1. The tiles
- [ ] The floors' joints through the doors (the expansion joints from the chimney).

### 2. Viewing
- [ ] The rest of the movers: the entrance's leaf, the gate, the windows.

### 3. The app in TypeScript
Why: the JSDoc types followed the code instead of bounding it; `any`, casts and guessed defaults got in (`ts/library/`, the
first try, shows them). A new session, short ones, one module each; this section is what it reads first. A new language,
new rules: `project.md`'s rules are gone through one by one with the user and each kept, changed or dropped, none taken as
they are.

**How we work** (the user's):
- Answers in Polish, short. The user commits and deletes files (git); new names only when agreed.
- The user's notes (Documents, the designer's, archon's changes) are changed only with the user's yes.
- In words for the user: x, y, h; never u, v.
- The interfaces are the user's: Claude proposes one in the chat, the user picks at it till it is agreed, the user puts it in
  the interfaces' folder. Claude never edits that folder; an interface that does not fit is stopped at and said, never worked
  round in the code.

**The leash** (mechanisms, not promises):
- [ ] The interfaces in their own folder outside the project (name: the user's), connected to Claude read-only.
- [ ] Each module typed by its interface (`import type` from that folder); `tsc` fails on any difference.
- [ ] The test fails on `any`, `as`, `@ts-ignore` and an option with a default the maker or the user did not give.
- [ ] The JSON files checked against a schema when read; the type made from the schema (one place).

**The tools** (Claude's choice, to agree):
- TypeScript strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), typescript-eslint `strict-type-checked`.
- Vite: serves `.ts` as it is edited, `vite build` gives static files for GitHub Pages; it strips types, it does not check
  them: `tsc --noEmit` in the test.
- three.js and Alpine stay; no React (the panels are small, the scene is three.js); Svelte or Lit if the panels grow.
- A schema library for the JSON: valibot or zod.
- [ ] The new rules, agreed: first rule 16 (CDN only, nothing installed: Vite needs Node.js and npm) and rule 12 (`types.js`:
  the interfaces' folder instead).

**The order**: from the bottom, each interface on the agreed ones below it: `core` (geometry) → `library` → `room` → `house`
→ `app`. Per module: what the old code asks of it, listed and agreed → the interface agreed → its code and test (a later session) → `tsc`, the tests, a look at the page
(rule 20).
- [ ] `core`
- [ ] `library`: one object asked by key, its products' own types inside; the draft in `ts/library/` (18 types) to start from.
- [ ] `room`
- [ ] `house`
- [ ] `app`

**What carries over**: the data (`library/`, `house/model.json`, `room/*.json`, `archon/`); the library's checked against
the first draft's types and they hold, the house's and the rooms' not yet. The JS code: the prototype, the source of what each module must answer; read before its interface: who calls it, with what,
for what; that list agreed first, the interface made from it, not from the old signatures.
