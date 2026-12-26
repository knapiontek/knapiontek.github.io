# library/catalog: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
A kind's shape stands for the room's call of the prototype's shapeOf, through its product()
(room/cabinets.js:497) or its fixtures (room/assembly.js:201), with what the room gives.

## open

- `app/app.js:212` `const catalog = await openCatalog(), { hierarchy: site, problems, laid, rooms } = await assembleHouse(catalog)`
- `test/snapshot.mjs:48` `const catalog = await openCatalog(), { hierarchy: H, problems, laid, rooms } = await assembleHouse(catalog);`

## catalog.product

- `room/cabinets.js:209` `try { p = /** @type {any} */ (catalog.product(String(key), chosen)); } catch { return [`${at}: no product ${ke`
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

## product.kind

- `room/cabinets.js:318` `const thickness = use => boardOf(catalog.product(materials[use])).thickness;`
- `room/assembly.js:120` `if (!p || !tileOf(p)) { faults.push(`tiles.${k}: product: not a tile (${t.product})`); continue; }`
- `room/cabinets.js:729` `const cut = cutoutOf(A);`

## tile.module

- `room/assembly.js:47` `const t = /** @type {any} */ (tiles[k]), own = /** @type {any} */ (tileOf(catalog.product(t.product), t.size))`
- `room/assembly.js:121` `if (t.size !== undefined && !tileOf(p, t.size)) faults.push(`tiles.${k}: size: one of ${formatsOf(p).map(f => `

## hinge.heights

- `room/cabinets.js:533` `const hinges = hingeHeights(Hg, f.h0, f.h1, boards.shelves.map(b => (b[4] + b[5]) / 2), t, pins);`

## drawerSystem.drawerBox

- `room/cabinets.js:556` `systemDrawer(W, false, width, tb).boards.forEach((b, j) => board(to, 'drawerBox', [innerX0 + b[0], innerX0 + b`
- `room/cabinets.js:561` `const bottomH = m.h0 + (m.h0 === c.h0 ? t : 0) + systemDrawer(S, m.h0 === c.h0, width, tb).lift;`

## drawerSystem.innerLift

- `room/cabinets.js:567` `const I = C.hardware('innerDrawer'), h = bottomH + innerOver(S, I), inner = draft('innerDrawer', 'Inner drawer`

## trap.layout

- `room/cabinets.js:874` `const fits = trapFit(C.appliance('trap'), y), drain = drainOf(C.appliance('sink'));`

## basin.hole

- `room/cabinets.js:881` `const at = [xc, -(worktop.y0 + basinCut.fromBack), worktop.h1], tap = holeOf(C.appliance('basin'), 'tap');`

## appliance.heights

- `room/cabinets.js:854` `else { d.children.push(appliance(m.type, [(m.x0 + m.x1) / 2, -carcassFront, floor], m.type, { feet })); m.fit `
- `room/cabinets.js:958` `const f = fitOf(A, options);`

## hinge.shape

- `room/cabinets.js:539` `fit(d, 'hinge', [side, -carcassFront, h], 'hardware', { hand: right ? 'right' : 'left', gap, edge });`

## drawerSystem.shape

- `room/cabinets.js:558` `fit(to, kind, [innerX0, -carcassBack, h], 'drawers', { width, depth });`

## ballRunners.shape

- `room/cabinets.js:601` `b.children.push(product('runner', ref.product, [x0, -y0, h], 'hardware', { width: x1 - x0 }, ref.chosen));`
- `room/cabinets.js:624` `d.children.push(product('runner', ref.product, [x0, -y0, h], 'hardware', { width: x1 - x0 }, ref.chosen));`

## pullOutRunners.shape

- `room/cabinets.js:833` `fit(node, 'pullOut', [x0, -carcassFront, h0], 'hardware', { width: x1 - x0, left: x0 - left, right: right - x1`

## bumper.shape

- `room/cabinets.js:540` `if (bumpers) { fit(k, 'bumper', [other, -carcassFront, h], 'hardware', { gap }); F.bumpers++; }`

## shelfPin.hole

- `room/cabinets.js:532` `const pins = boards.adjustable.flatMap(b => [settings.shelf.pins.fromFront, depth - settings.shelf.pins.fromBa`

## shelfPin.shape

- `room/cabinets.js:827` `for (const y of [carcassBack + at.fromBack, carcassFront - at.fromFront]) fit(node, 'shelfPin', [/** @type {nu`

## bins.shape

- `room/cabinets.js:565` `if (hasTag(m, 'bins') && settings.hardware.bins) fit(d, 'bins', [innerX0, -carcassBack, bottomH + tb], 'drawer`

## cupHandle.shape

- `room/cabinets.js:673` `fit(d, 'handle', [x, -frontFace, h], 'handles', { hand: lying ? 'lying' : at, front: C.frontThickness });`

## leg.shape

- `room/cabinets.js:894` `if (c.floor && c.legs && settings.hardware.leg && L) for (const x of [c.x0 + L.fromSide, c.x1 - L.fromSide]) f`

## plinthGrille.shape

- `room/cabinets.js:896` `if (c.grille && settings.hardware.plinthGrille && gl) fit(node, 'plinthGrille', [xc, -plinthFace, gl.bottom], `

## trap.shape

- `room/cabinets.js:876` `else node.children.push(appliance('trap', [x + drain[0], -y + drain[1], top + drain[2]], 'trap', fits));`

## sink.shape

- `room/cabinets.js:869` `node.children.push(appliance(cut.kind, [x, -y, top], cut.kind));`

## hob.shape

- `room/cabinets.js:869` `node.children.push(appliance(cut.kind, [x, -y, top], cut.kind));`

## basin.shape

- `room/cabinets.js:882` `node.children.push(appliance('basin', at, 'basin'));`

## builtIn.shape

- `room/cabinets.js:854` `else { d.children.push(appliance(m.type, [(m.x0 + m.x1) / 2, -carcassFront, floor], m.type, { feet })); m.fit `

## fridgeFreezer.shape

- `room/cabinets.js:863` `node.children.push(appliance('fridgeFreezer', [xc, -carcassFront, c.h0 + thickness('carcass')], 'fridge', { ha`

## hood.shape

- `room/cabinets.js:915` `const d = appliance('hood', [(hob.x0 + hob.x1) / 2, 0, hoodAt.bottom], 'hood', { worktop: hoodAt.bottom - work`

## standing.shape

- `room/cabinets.js:847` `if (C.appliance(role)) p.children.push(appliance(role, [(b[0] + b[1]) / 2, b[2] + 20, b[5]], role));`
- `room/cabinets.js:872` `node.children.push(appliance('sinkTap', [x, -(/** @type {{ y0: number }} */ (worktop).y0 + settings.installati`
- `room/cabinets.js:890` `if (C.appliance('basinTap') && tap) node.children.push(appliance('basinTap', at.map((v, k) => v + tap[k]), 'ba`
- `room/cabinets.js:905` `const feet = settings.appliances.dishwasher.feet || 0, D = appliance('dishwasher', [(i.x0 + i.x1) / 2, -carcas`

## fixture.shape

- `room/assembly.js:200` `const A = catalog.product(f.product, f.chosen), size = bodyOf(A, { width: f.length, depth: f.depth, height: f.`
- `room/assembly.js:201` `const offset = zeroAt(f.offset, shapeOf(A, size, options).anchor, FRONT[f.front]);   // the scene's point its `

## glassDoor.shape

- `room/assembly.js:201` `const offset = zeroAt(f.offset, shapeOf(A, size, options).anchor, FRONT[f.front]);   // the scene's point its `

## showerScreen.shape

- `room/assembly.js:200` `const A = catalog.product(f.product, f.chosen), size = bodyOf(A, { width: f.length, depth: f.depth, height: f.`
- `room/assembly.js:201` `const offset = zeroAt(f.offset, shapeOf(A, size, options).anchor, FRONT[f.front]);   // the scene's point its `

## downlight.shape, pendant.shape

- `room/assembly.js:224` `H.add(room, { id, name: l.kind === 'pendant' ? 'Pendant' : 'Downlight', type: 'lamp', layer: l.kind + 's', off`
