# core/hierarchy: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## create

- `house/assembly.js:43` `const built = createHierarchy(/** @type {HouseNode} */ (root));`
- `house/assembly.js:61` `const hierarchy = createHierarchy(/** @type {HouseNode} */ (root));   // the whole tree, the rooms' things in `
- `room/assembly.js:182` `const H = /** @type {Hierarchy} */ (createHierarchy(room));   // the room's own: its axes the root's`

## root

- `app/app.js:61` `PLOT.show(site, /** @type {any} */ (site.root), { keep: true, around: 'house' });   // the site and its house;`
- `app/app.js:231` `PLOT.show(site, /** @type {any} */ (site.root), { around: 'house' });   // the site (its lawn, terraces, pavin`

## find

- `app/view3d.js:87` `const room = H.node(path);`
- `app/view3d.js:677` `const box = new THREE.Box3(), n = focus && H && DRAWN ? H.node(focus) : null, around = !n && AROUND && H ? H.n`
- `app/app.js:120` `const room = /** @type {any} */ (this.focus ? site.node(this.focus) : null);`
- `app/app.js:141` `const path = ['house', this.state.floor, this.state.room].filter(Boolean).join('/'), node = SITE.node(path) ||`
- `app/app.js:214` `const house = /** @type {any} */ (site.node('house'));`
- `app/view2d.js:45` `const P = planDrawer(materials), S = P.SIZE, house = /** @type {Node} */ (H.node('house')), zero = H.place(hou`
- `app/view2d.js:47` `const roof = /** @type {Node} */ (H.node('house/roof')), WIDTH = roof.width, TAN = Math.tan(roof.pitch * Math.`
- `house/assembly.js:119` `const roof = /** @type {HouseNode | null} */ (H.node('house/roof')), /** @type {import('../core/geometry.js').`
- `house/assembly.js:150` `return (H.node('house').children || []).filter((/** @type {any} */ n) => n.type === 'floor').map((/** @type {a`

## parent

- `app/view3d.js:349` `for (let a = /** @type {Node | null} */ (n); a; a = h.parent(a)) {`
- `app/view3d.js:374` `const cabinets = n.type === 'cabinetGroup' ? h.path(n) : CABINETS.get(/** @type {Node} */ (h.parent(n)));`
- `app/view3d.js:376` `const up = /** @type {Node | undefined} */ (h.parent(n)), room = up?.area && FURNITURE.includes(n.type) ? h.pa`
- `app/view3d.js:379` `const nodeMover = moverKey(n, n.mover, n === node ? undefined : NODE_MOVER.get(/** @type {Node} */ (h.parent(n`
- `house/docs.js:78` `let floor = H.parent(d);`
- `house/docs.js:79` `while (floor && H.parent(floor) !== house) floor = H.parent(floor);`

## children

- `app/app.js:121` `b.tree = Object.fromEntries((room?.children || []).filter((/** @type {any} */ n) => n.type === 'cabinetGroup')`
- `app/view2d.js:72` `if (n.type === 'void') VOIDS.push(...(n.children || []).map(c => H.box(c)));`
- `house/assembly.js:150` `return (H.node('house').children || []).filter((/** @type {any} */ n) => n.type === 'floor').map((/** @type {a`

## chain

- `app/view2d.js:53` `H.walk(n => { if (n.area && H.chain(n).includes(house)) ROOMS.push(n); });`
- `app/view2d.js:54` `const inRoom = (/** @type {Node} */ n) => H.chain(n).some(m => ROOMS.includes(m));`
- `app/view2d.js:57` `const roomFloor = (/** @type {Node} */ r) => FLOORS.find(F => H.chain(r).includes(F));`
- `app/view2d.js:68` `if (!H.chain(n).includes(house) || inRoom(n)) return;`
- `house/shapes.js:42` `const inside = (/** @type {HouseNode} */ n) => H.chain(n).includes(HOUSE);`
- `house/shapes.js:69` `if (n.id === 'roof' && H.chain(n).at(-2) === HOUSE) ROOF_NODE = n;`
- `house/shapes.js:70` `if (n.id === 'stair' && H.chain(n).at(-2) === HOUSE) STAIR = n;`
- `house/assembly.js:135` `H.walk(n => { if (n.parts && n !== site && H.chain(n).includes(house)) boxes.push(H.box(n)); });`
- `house/assembly.js:163` `const inRoom = (/** @type {import('../core/hierarchy.js').HierarchyNode} */ n) => H.chain(n).slice(0, -1).some`
- `room/assembly.js:235` `H.walk(n => { if (n.ceiling && n.size && H.chain(n).includes(group)) n.size[2] = /** @type {number[]} */ (room`
- `room/assembly.js:251` `if (n === node || !H.chain(n).includes(node)) return;`

## frame

- `app/view2d.js:51` `const frame = (/** @type {Node} */ n) => ({ at: H.place(n), turn: H.turnOf(n) });`
- `app/view2d.js:187` `const frame = (/** @type {Node} */ n) => ({ at: H.place(n), turn: H.turnOf(n) });`
- `app/view3d.js:382` `const at = { at: h.fromRoot(node, h.place(n)), turn: (h.turnOf(n) - h.turnOf(node) + 4) % 4 };`
- `app/view3d.js:410` `const f = { at: h.fromRoot(node, h.place(o)), turn: (h.turnOf(o) - h.turnOf(node) + 4) % 4 };`
- `room/assembly.js:252` `const N = /** @type {any} */ (n), frame = { at: H.place(n), turn: H.turnOf(n) }, product = N.product && !N.par`
- `house/shapes.js:37` `const GEO = HOUSE.geometry, TYPES = GEO.types, zero = H.place(HOUSE);`
- `house/shapes.js:46` `const placeOf = n => H.place(n).map((v, i) => v - zero[i]);`
- `house/assembly.js:77` `const r = H.box(room), zero = H.place(room), near = (/** @type {number[]} */ b) => b[0] < r[1] && b[1] > r[0] `
- `house/assembly.js:121` `const tan = Math.tan(roof.pitch * Math.PI / 180), h = H.place(house), dy = r[2] - h[1], dh = r[4] - h[2];`
- `app/view2d.js:56` `const rectsOf = (r, area = r.area) => area.map((/** @type {number[]} */ q) => { const a = H.toRoot(r, [q[0], q`
- `app/view3d.js:680` `for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) for (const z of [b[4], b[5]]) box.expandByPoint(ne`
- `room/assembly.js:204` `const b = H.box(n), [p, q] = [[b[0], b[2], b[4]], [b[1], b[3], b[5]]].map(v => H.fromRoot(room, v));`

## box

- `app/view3d.js:89` `const floor = H.floor(room), top = H.box(room)[5], over = floors.slice(floors.indexOf(/** @type {string} */ (f`
- `app/view3d.js:95` `layers.set(l, (layers.get(l) ?? true) && H.box(n)[4] >= top - 1);`
- `app/view3d.js:679` `const b = H.box(/** @type {Node} */ (n || around)), h = H, d = /** @type {Node} */ (DRAWN);`
- `app/view2d.js:48` `const level = (/** @type {Node} */ F) => H.place(F)[2], floorTop = (/** @type {Node} */ F) => H.box(F)[5];`
- `app/view2d.js:70` `if (n.label) OPENINGS.push({ b: H.box(n), label: n.label, outer: n.outer });`
- `app/view2d.js:71` `if (n.type === 'roofWindow') ROOF_WINDOWS.push(H.box(n));`
- `app/view2d.js:72` `if (n.type === 'void') VOIDS.push(...(n.children || []).map(c => H.box(c)));`
- `app/view2d.js:162` `const rb = H.box(roof), box = rectOf([rb[0], rb[1], zero[1], zero[1] + WIDTH]);   // the roof's length (its ov`
- `app/view2d.js:164` `const doors = doorsOf(DOORS.filter(n => { const b = H.box(n); return floorAt((b[4] + b[5]) / 2) === F; }));`
- `app/view2d.js:196` `if (m.parts?.length) boxes.push(H.box(m));`
- `app/view2d.js:206` `else if (APPLIANCES.includes(layer) && n.product) out.push(seenOf(H.box(n)));`
- `house/shapes.js:44` `const boxOf = n => { const b = H.box(n); return [b[0] - zero[0], b[1] - zero[0], b[2] - zero[1], b[3] - zero[1`
- `house/assembly.js:77` `const r = H.box(room), zero = H.place(room), near = (/** @type {number[]} */ b) => b[0] < r[1] && b[1] > r[0] `
- `house/assembly.js:85` `if ((n.type === 'slab' || n.type === 'ceiling')) { const b = H.box(n); if (near(b) && b[4] > r[4]) low = Math.`
- `house/assembly.js:87` `const b = H.box(n);`
- `house/assembly.js:95` `return { box: inRoom(H.box(o)), type: o.type, doorLine: passage ? /** @type {number} */ (o.doorLine) + home[ac`
- `house/assembly.js:135` `H.walk(n => { if (n.parts && n !== site && H.chain(n).includes(house)) boxes.push(H.box(n)); });`
- `room/assembly.js:204` `const b = H.box(n), [p, q] = [[b[0], b[2], b[4]], [b[1], b[3], b[5]]].map(v => H.fromRoot(room, v));`

## inherit

- `app/view3d.js:89` `const floor = H.floor(room), top = H.box(room)[5], over = floors.slice(floors.indexOf(/** @type {string} */ (f`
- `app/view3d.js:93` `const l = H.layer(n);`
- `app/view3d.js:94` `if (!l || !n.parts || H.floor(n) !== floor) return;`
- `app/view3d.js:386` `const group = groupOf(part.layer ?? h.layer(n), part.floor ?? h.floor(n), cabinets, room);`
- `app/view3d.js:402` `for (const l of /** @type {LampLight[]} */ (n.lights || shape?.lights || [])) lamp(l, at, groupOf(h.layer(n), `
- `app/view3d.js:647` `const m = H?.setting(n, 'metal')?.value;`
- `app/view2d.js:69` `const layer = H.layer(n) || '';`
- `app/view2d.js:79` `const c = { S: Sx, cap: part.cap, floor: part.floor ?? H.floor(n) ?? '', layer: part.layer ?? layer };`
- `app/view2d.js:195` `if (NOT_CARCASS.includes(H.layer(m) || '')) return;`
- `app/view2d.js:202` `const layer = H.layer(n) || '';`
- `room/assembly.js:254` `const S = solidOf(p, frame), layer = p.layer ?? H.layer(n) ?? '';`

## nodes

- `app/view3d.js:92` `H.walk((/** @type {any} */ n) => {`
- `app/view2d.js:53` `H.walk(n => { if (n.area && H.chain(n).includes(house)) ROOMS.push(n); });`
- `app/view2d.js:67` `H.walk(n => {`
- `house/docs.js:76` `H.walk(n => { if (n.type === 'door' && H.path(n).startsWith(H.path(house) + '/')) doors.push(n); });`
- `house/shapes.js:63` `H.walk(n => {`
- `house/assembly.js:46` `built.walk(n => { if (/** @type {HouseNode} */ (n).area) Object.assign(n, roomFacts(built, house, /** @type {H`
- `house/assembly.js:50` `built.walk(n => { if (Array.isArray(n.files) && n.files.includes('scene')) withScene.push(n); });`
- `house/assembly.js:84` `H.walk(n => {`
- `house/assembly.js:135` `H.walk(n => { if (n.parts && n !== site && H.chain(n).includes(house)) boxes.push(H.box(n)); });`
- `room/assembly.js:235` `H.walk(n => { if (n.ceiling && n.size && H.chain(n).includes(group)) n.size[2] = /** @type {number[]} */ (room`
- `room/assembly.js:250` `H.walk(n => {`

# What the prototype calls and the contract does not have

## add (gone: a branch is put together before the tree is made of it)

- `room/assembly.js:71` `H.add(room, { id, name: k === 'floor' ? 'Floor tiles' : 'Wall tiles', type: 'tiles', layer: id, offset: [0, 0,`
- `room/assembly.js:202` `const n = H.add(room, { id, name: A.name, type: 'product', product: f.product, ...(f.chosen ? { chosen: f.chos`
- `room/assembly.js:218` `H.add(room, { id: 'builtIn' + (k + 1), name: b.name, type: 'builtIn', layer: 'casings', offset: [x0, y0, h0], `
- `room/assembly.js:224` `H.add(room, { id, name: l.kind === 'pendant' ? 'Pendant' : 'Downlight', type: 'lamp', layer: l.kind + 's', off`
- `room/assembly.js:233` `H.add(room, Object.assign(group, { offset: at.offset, turn: FRONT[at.front] }));`

## checks (gone: wrong input throws when the tree is made)

- `app/app.js:144` `const checks = !CATALOG ? [] : this.scope === 'house' ? [...SITE.checks({ layers: Object.keys(ABOVE).filter(k `

## path (a field of a node now, not an operation)

- `app/view3d.js:361` `const key = h.path(o) + '#' + id;`
- `app/view3d.js:395` `const cell = { S, group, edges: part.edges !== false, owner: n, part: part.mover ? h.path(n) + '#' + part.move`
- `app/docs.js:31` `sheet.rows.push({ level, ...(level ? {} : { kind: 'cat' }), cells: [n.name || n.id, H.path(n), ...n.offset.map`
- `room/assembly.js:257` `solids.push({ S, b: [S.x1, S.x2, Math.min(...ys), Math.max(...ys), h0, h1], n, what: H.path(n).slice(H.path(no`

## refs (gone: no node of the model has refs)

- no call

