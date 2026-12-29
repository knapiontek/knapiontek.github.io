# library/shapes: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The prototype draws a shape by its product's field draw (library/shapes.js: described): a
fitting's by the room's cabinets through shapeOf and holesOf, an appliance's, a sink's, a tap's,
a fixture's by the room's assembly through shapeOf. Here library/catalog draws each, as the
room asks its product's kind (ts/case/library/catalog.md):

- `room/cabinets.js:499` `const A = /** @type {any} */ (C.catalog.product(key, chosen)), S = shapeOf(A, undefined, options), [x, y, h] =`
- `room/cabinets.js:500` `const holes = holesOf(A, options).map(o => ({ ...o, at: o.at.map((v, k) => v + point[k]) }));`
- `room/cabinets.js:505` `const fit = (d, kind, point, layer, options) => { d.children.push(product(kind, settings.hardware[kind].produc`
- `room/assembly.js:200` `const A = catalog.product(f.product, f.chosen), size = bodyOf(A, { width: f.length, depth: f.depth, height: f.`
- `room/assembly.js:201` `const offset = zeroAt(f.offset, shapeOf(A, size, options).anchor, FRONT[f.front]);   // the scene's point its `

## shapes.board

- `room/cabinets.js:657` `const w = C.frameWidth(i.type), part = (/** @type {Box} */ b) => board(d, i.type, b, 'doorsAndDrawers');`
- `room/cabinets.js:733` `const worktopBoards = (d, use) => {`
- the prototype's cabinets draw a shaker front's frame and panel, a worktop's boxes round its
  cut-outs; here the library draws a board cut to size (its board's kind: Board.solids).

## shapes.hinge

- `library/shapes.js:925` `case 'hinge': return hinge(A, options);`
- `room/cabinets.js:539` `fit(d, 'hinge', [side, -carcassFront, h], 'hardware', { hand: right ? 'right' : 'left', gap, edge });`

## shapes.bumper

- `library/shapes.js:926` `case 'bumper': return bumper(A, options);`
- `room/cabinets.js:540` `if (bumpers) { fit(k, 'bumper', [other, -carcassFront, h], 'hardware', { gap }); F.bumpers++; }`

## shapes.drawerSystem

- `library/shapes.js:927` `case 'drawerSystem': return drawerSystem(A, options);`
- `room/cabinets.js:558` `fit(to, kind, [innerX0, -carcassBack, h], 'drawers', { width, depth });`

## shapes.bins

- `library/shapes.js:928` `case 'bins': return bins(A, options);`
- `room/cabinets.js:565` `if (hasTag(m, 'bins') && settings.hardware.bins) fit(d, 'bins', [innerX0, -carcassBack, bottomH + tb], 'drawer`

## shapes.ballRunners

- `library/shapes.js:929` `case 'ballRunners': return ballRunners(A, options);`
- `room/cabinets.js:601` `b.children.push(product('runner', ref.product, [x0, -y0, h], 'hardware', { width: x1 - x0 }, ref.chosen));`
- `room/cabinets.js:624` `d.children.push(product('runner', ref.product, [x0, -y0, h], 'hardware', { width: x1 - x0 }, ref.chosen));`

## shapes.pullOutRunners

- `library/shapes.js:930` `case 'pullOutRunners': return pullOutRunners(A, options);`
- `room/cabinets.js:833` `fit(node, 'pullOut', [x0, -carcassFront, h0], 'hardware', { width: x1 - x0, left: x0 - left, right: right - x1`

## shapes.shelfPin

- `library/shapes.js:931` `case 'shelfPin': return shelfPin(A, options);`
- `room/cabinets.js:827` `for (const y of [carcassBack + at.fromBack, carcassFront - at.fromFront]) fit(node, 'shelfPin', [/** @type {nu`

## shapes.cupHandle

- `library/shapes.js:932` `case 'cupHandle': return cupHandle(A, options);`
- `room/cabinets.js:673` `fit(d, 'handle', [x, -frontFace, h], 'handles', { hand: lying ? 'lying' : at, front: C.frontThickness });`

## shapes.leg

- `library/shapes.js:933` `case 'leg': return leg(A, options);`
- `room/cabinets.js:894` `if (c.floor && c.legs && settings.hardware.leg && L) for (const x of [c.x0 + L.fromSide, c.x1 - L.fromSide]) f`

## shapes.plinthGrille

- `library/shapes.js:934` `case 'plinthGrille': return plinthGrille(A, options);`
- `room/cabinets.js:896` `if (c.grille && settings.hardware.plinthGrille && gl) fit(node, 'plinthGrille', [xc, -plinthFace, gl.bottom], `

## shapes.oven

- `library/shapes.js:913` `case 'oven': case 'microwave': return builtIn(A.draw, A, options);`

## shapes.microwave

- `library/shapes.js:913` `case 'oven': case 'microwave': return builtIn(A.draw, A, options);`

## shapes.sink

- `library/shapes.js:914` `case 'sink': return sink(A);`

## shapes.hob

- `library/shapes.js:915` `case 'hob': return hob(A);`

## shapes.hood

- `library/shapes.js:916` `case 'hood': return hood(A, size, options);`

## shapes.fridgeFreezer

- `library/shapes.js:917` `case 'fridgeFreezer': return fridgeFreezer(A, options);`

## shapes.dishwasher

- `library/shapes.js:918` `case 'dishwasher': return dishwasher(A);`

## shapes.coffeeMachine

- `library/shapes.js:919` `case 'coffeeMachine': return coffeeMachine(A);`

## shapes.airFryer

- `library/shapes.js:920` `case 'airFryer': return airFryer(A);`

## shapes.kitchenTap

- `library/shapes.js:923` `case 'kitchenTap': return kitchenTap(A);`

## shapes.trap

- `library/shapes.js:924` `case 'trap': return trap(A, options);`

## shapes.basin

- `library/shapes.js:921` `case 'basin': return basin(A);`

## shapes.basinTap

- `library/shapes.js:922` `case 'basinTap': return basinTap(A);`

## shapes.mirror

- `library/shapes.js:935` `case 'mirror': return mirror(A, needs('a mirror'));`

## shapes.wallCabinet

- `library/shapes.js:936` `case 'wallCabinet': return wallCabinet(A, needs('a wall cabinet'));`

## shapes.glassDoor

- `library/shapes.js:937` `case 'glassDoor': return glassDoor(A, options);`

## shapes.showerScreen

- `library/shapes.js:938` `case 'showerScreen': return showerScreen(A, needs('a shower screen'), options);`

## shapes.linearDrain

- `library/shapes.js:939` `case 'linearDrain': return linearDrain(A, needs('a drain'));`

## shapes.towelRail

- `library/shapes.js:940` `case 'towelRail': return towelRail(A, needs('a towel rail'));`

## shapes.wcFrame

- `library/shapes.js:941` `case 'wcFrame': return wcFrame(A, needs('a WC frame'));`

## shapes.showerCorner

- `library/shapes.js:942` `case 'showerCorner': return showerCorner(A, needs('a corner shower'));`

## shapes.showerSet

- `library/shapes.js:943` `case 'showerSet': return showerSet(A, needs('a shower set'));`

## shapes.floorTap

- `library/shapes.js:944` `case 'floorTap': return floorTap(A, needs('a floor tap'));`

## shapes.bath

- `library/shapes.js:945` `case 'bath': return bath(A, needs('a bath'));`

## shapes.wcBowl

- `library/shapes.js:946` `case 'wcBowl': return wcBowl(A, needs('a WC bowl'));`

## shapes.box

- `library/shapes.js:947` `case 'box': return box(A, needs('a box'));`

## shapes.pipe

- `library/shapes.js:948` `case 'pipe': return pipe(A, needs('a pipe'));`

## shapes.riser

- `library/shapes.js:949` `case 'riser': return riser(A, needs('a riser'));`

## shapes.downlight

- `room/assembly.js:143` `if (kind === 'downlight') return {`

## shapes.pendant

- `room/assembly.js:147` `const h = bottom;`

## shapes.solid

- `core/geometry.js:147` `export function solidOf(p, f) {`
- `room/assembly.js:254` `const S = solidOf(p, frame), layer = p.layer ?? H.layer(n) ?? '';`
