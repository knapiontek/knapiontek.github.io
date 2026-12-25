# library/catalog: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## open

- `app/app.js:212` `const catalog = await openCatalog(), { hierarchy: site, problems, laid, rooms } = await assembleHouse(catalog)`
- `test/snapshot.mjs:48` `const catalog = await openCatalog(), { hierarchy: H, problems, laid, rooms } = await assembleHouse(catalog);`

## catalog.product

- `room/cabinets.js:207` `try { p = /** @type {any} */ (catalog.product(String(key), chosen)); } catch { return [`${at}: no product ${ke`
- `room/assembly.js:200` `const A = catalog.product(f.product, f.chosen), size = bodyOf(A, { width: f.length, depth: f.depth, height: f.`
- `app/view3d.js:250` `const L = lookOf(catalog.product(/** @type {string} */ (product)));`

## catalog.productKeys

- `room/finish.js:38` `return catalog.products('boards').filter(j => {`
- `app/finish.js:28` `const products = catalog.products('tiles').map(k => ({ k, name: /** @type {any} */ (catalog.product(k)).name }`

## catalog.materialKeys

- `app/view2d.js:44` `const materials = Object.fromEntries(catalog.materials().map(k => [k, catalog.material(k)]));`
- `room/finish.js:24` `return catalog.materials().map(k => ({ k, m: /** @type {any} */ (catalog.material(k)) })).filter(x => x.m.fini`

## catalog.material

- `app/view3d.js:265` `const def = look.product ? productLook(look) : { ...catalog.material(/** @type {string} */ (look.material)), .`
- `room/finish.js:24` `return catalog.materials().map(k => ({ k, m: /** @type {any} */ (catalog.material(k)) })).filter(x => x.m.fini`

## catalog.texture

- `app/view3d.js:191` `catalog.texture(d.decor).then(T => loadImage(T.faces[0], im => {`
- `app/view3d.js:209` `catalog.texture(d.key).then(T => loadImage(T.faces[0], im => {`

## product.shape

- `room/assembly.js:201` `const offset = zeroAt(f.offset, shapeOf(A, size, options).anchor, FRONT[f.front]);   // the scene's point its `
- `room/cabinets.js:497` `const A = /** @type {any} */ (C.catalog.product(key, chosen)), S = shapeOf(A, undefined, options), [x, y, h] =`

## product.holes

- `room/cabinets.js:498` `const holes = holesOf(A, options).map(o => ({ ...o, at: o.at.map((v, k) => v + point[k]) }));`

## product.kind

- `room/cabinets.js:316` `const thickness = use => boardOf(catalog.product(materials[use])).thickness;`
- `room/assembly.js:120` `if (!p || !tileOf(p)) { faults.push(`tiles.${k}: product: not a tile (${t.product})`); continue; }`
- `room/cabinets.js:727` `const cut = cutoutOf(A);`

## tile.module

- `room/assembly.js:47` `const t = /** @type {any} */ (tiles[k]), own = /** @type {any} */ (tileOf(catalog.product(t.product), t.size))`
- `room/assembly.js:121` `if (t.size !== undefined && !tileOf(p, t.size)) faults.push(`tiles.${k}: size: one of ${formatsOf(p).map(f => `

## hinge.heights

- `room/cabinets.js:531` `const hinges = hingeHeights(Hg, f.h0, f.h1, boards.shelves.map(b => (b[4] + b[5]) / 2), t, pins);`

## drawerSystem.drawerBox

- `room/cabinets.js:554` `systemDrawer(W, false, width, tb).boards.forEach((b, j) => board(to, 'drawerBox', [innerX0 + b[0], innerX0 + b`
- `room/cabinets.js:559` `const bottomH = m.h0 + (m.h0 === c.h0 ? t : 0) + systemDrawer(S, m.h0 === c.h0, width, tb).lift;`

## drawerSystem.innerLift

- `room/cabinets.js:565` `const I = C.hardware('innerDrawer'), h = bottomH + innerOver(S, I), inner = draft('innerDrawer', 'Inner drawer`

## trap.layout

- `room/cabinets.js:864` `const fits = trapFit(C.appliance('trap'), y), drain = drainOf(C.appliance('sink'));`

## basin.hole

- `room/cabinets.js:871` `const at = [xc, -(worktop.y0 + basinCut.fromBack), worktop.h1], tap = holeOf(C.appliance('basin'), 'tap');`

## appliance.heights

- `room/cabinets.js:842` `else { d.children.push(appliance(m.type, [(m.x0 + m.x1) / 2, -carcassFront, floor], m.type, { feet })); m.fit `
- `room/cabinets.js:948` `const f = fitOf(A, options);`
