# core/json: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The operations of a value of a file (json.*) stand for the prototype's reading of its files by
hand: a field taken, its type checked, its fault said.

## read

- `library/catalog.js:28` `return readFormat(new URL(path, import.meta.url), format, VERSION, `library: ${path}`);`
- `house/assembly.js:32` `const { format, version, ...root } = structuredClone(await readFormat(new URL('model.json', import.meta.url), `
- `room/assembly.js:161` `const readScene = id => readFormat(new URL(`${id}.scene.json`, import.meta.url), 'scene', VERSION, `room: ${id`
- `room/cabinets.js:300` `export const readCabinets = id => readFormat(new URL(`${id}.cabinets.json`, import.meta.url), 'cabinets', CABI`
- `room/docs.js:109` `const docs = await readFormat(new URL(`${room.id}.docs.json`, import.meta.url), 'docs', DOCS, `room: ${room.id`

## file

- `room/cabinets.js:310` `checkFormat(file, 'cabinets', CABINETS, 'cabinets');`

## fileText

- `room/cabinets.js:48` `export const cabinetsText = file => jsonText(file, (k, v) => k === 'settings' || (Array.isArray(v) && ['groups`
- `room/assembly.js:84` `export const sceneText = scene => jsonText(scene, (k, v) => Array.isArray(v)`

## json.required

- `room/assembly.js:47` `const t = /** @type {any} */ (tiles[k]), own = /** @type {any} */ (tileOf(catalog.product(t.product), t.size))`
- `room/assembly.js:119` `try { p = catalog.product(t.product); } catch { /* below */ }`

## json.optional

- `room/assembly.js:95` `for (const [id, f] of Object.entries(scene.fixtures || {})) {`
- `room/assembly.js:121` `if (t.size !== undefined && !tileOf(p, t.size)) faults.push(`tiles.${k}: size: one of ${formatsOf(p).map(f => `
- `room/assembly.js:126` `if (t.joint !== undefined && !(Number.isFinite(t.joint) && t.joint > 0)) faults.push(`tiles.${k}: joint: mm > `

## json.fail

- `room/assembly.js:124` `const point = (/** @type {any} */ p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);`
- `room/assembly.js:127` `if (!(typeof t.grout === 'string' && /^#[0-9a-f]{6}$/i.test(t.grout))) faults.push(`tiles.${k}: grout: a colou`
- `room/assembly.js:128` `const extra = Object.keys(t).filter(a => !['product', 'size', 'dir', 'pattern', 'joint', 'offset', 'grout'].in`

## json.string

- `room/assembly.js:127` `if (!(typeof t.grout === 'string' && /^#[0-9a-f]{6}$/i.test(t.grout))) faults.push(`tiles.${k}: grout: a colou`

## json.number

- `room/assembly.js:126` `if (t.joint !== undefined && !(Number.isFinite(t.joint) && t.joint > 0)) faults.push(`tiles.${k}: joint: mm > `

## json.boolean

- `library/shapes.js:549` `return A.texture ? { finish: 'decor', texture: A.texture, ...core } : { finish: A.lacquered ? 'lacquer' : 'mat`
- `room/cabinets.js:470` `const lacquered = use => Boolean(/** @type {any} */ (C.catalog.product(materials[use])).lacquered);`

## json.oneOf

- `room/assembly.js:100` `for (const [id, l] of Object.entries(scene.lamps || {})) if (!['downlight', 'pendant'].includes(l.kind) || !(A`
- `room/assembly.js:122` `if (!['x', 'y'].includes(t.dir)) faults.push(`tiles.${k}: dir: x or y`);`
- `room/assembly.js:123` `if (!PATTERNS.includes(t.pattern)) faults.push(`tiles.${k}: pattern: ${PATTERNS.join(', ')}`);`

## json.array

- `room/assembly.js:124` `const point = (/** @type {any} */ p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);`

## json.entries

- `room/assembly.js:95` `for (const [id, f] of Object.entries(scene.fixtures || {})) {`
- `room/assembly.js:100` `for (const [id, l] of Object.entries(scene.lamps || {})) if (!['downlight', 'pendant'].includes(l.kind) || !(A`

## What the prototype has and the contract leaves

- `frozen` (core/tools.js:19): the data is readonly in its types and nothing casts, so nothing
  can write into it; nothing to freeze.
- `fmt` (core/tools.js:8): a number as text, for what is shown (core/ui.js:175, 292;
  core/plan.js:91); it comes with the first of those, written there.
- `checkFormat` (core/tools.js:14): `file`, which gives the data less its format and version.

## Not as in the prototype, on purpose

- A file's faults: the prototype gathers a scene's faults and throws them all at once
  (room/assembly.js:188, 189); here a read throws at the first. A module that skips a wrong part
  and goes on (a cabinets file's component: room/cabinets.js:232) catches that part's read.
- The order of a file's keys: the prototype writes them as the data has them (core/tools.js:41);
  here in natural order, the format and version first, so a change is a small diff. A file of
  the repo, the first time it is written, comes back once in that order.
- The format and version: `fileText` writes them from its arguments, `file` and `read` take them off;
  a module's types hold its data only.
