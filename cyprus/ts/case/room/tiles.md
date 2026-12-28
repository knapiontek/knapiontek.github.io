# room/tiles: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The prototype's u, v of a surface are its x, y here; its pointOf takes them into the room's.

## tiles.surfaces

- `room/assembly.js:50` `const surfaces = tiledSurfaces({ rects, height: C, slopes: room.slopes || [], walls: room.walls, doorways: roo`

## tiles.outlines

- `room/assembly.js:67` `for (const r of s.rects) { const poly = under(r, s.lines); if (poly) parts.push({ form: 'face', points: poly.m`

## tiles.lay

- `room/assembly.js:63` `const { count, pieces } = layTiles(s.rects, T, { dir: t.dir, pattern: t.pattern, offset, under: s.lines });`

## tiles.edgeCuts

- `room/assembly.js:64` `laidSurfaces.push({ id: s.id, name: s.name, offset, cuts: edgeCuts(pieces) });`

## tiles.pointOf

- `room/assembly.js:67` `for (const r of s.rects) { const poly = under(r, s.lines); if (poly) parts.push({ form: 'face', points: poly.m`

## tiles.rowShift

- `room/assembly.js:56` `const look = { product: t.product, tile: { size: [U, V], joint: T.joint, shift: SHIFT[t.pattern] || 0, along: `

## tiles.patterns

- `room/tiles.js:24` `export const PATTERNS = Object.keys(SHIFT);`
- `app/finish.js:8` `import { PATTERNS, exportsOf, finishChecks, finishOf, metalsOf, readFiles, standIns } from '../room/finish.js';`
