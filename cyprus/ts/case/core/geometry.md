# core/geometry: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.

## axes.place

- `core/hierarchy.js:82` `const toRoot = (n, v) => chain(n).slice(1).reduceRight((p, m) => turned(p, m.turn || 0).map((c, i) => c + m.of`
- `app/view2d.js:133` `const m = /** @type {import('../types.js').Mover} */ (n.movers?.[0]), f = frame(n), pivot = put(f, m.pivot), a`
- `app/view2d.js:247` `const root = pts.map(q => put(f, q)), plan = root.map(q => uv(q[0], q[1]));`
- `app/view3d.js:636` `const color = new THREE.Color(l.color), p = put(at, l.at);`

## axes.rotate

- `app/view3d.js:385` `if (part.form === 'face') { TILED.push({ pts: /** @type {Vec3[]} */ (part.points).map(p => put(at, p)), n: tur`
- `app/view3d.js:411` `Object.assign(v, { m, pivot: new THREE.Group(), inner: new THREE.Group(), axis: turned(m.axis, f.turn), progre`

## axes.inverse

- `core/hierarchy.js:84` `const fromRoot = (n, v) => chain(n).slice(1).reduce((p, m) => turned(p.map((c, i) => c - m.offset[i]), 4 - (m.`
- `app/view3d.js:445` `const v = turned(n, -turn), k = [0, 1, 2].reduce((a, i) => (Math.abs(v[i]) > Math.abs(v[a]) ? i : a), 0);`

## axes.compose

- `core/hierarchy.js:82` `const toRoot = (n, v) => chain(n).slice(1).reduceRight((p, m) => turned(p, m.turn || 0).map((c, i) => c + m.of`
- `core/hierarchy.js:84` `const fromRoot = (n, v) => chain(n).slice(1).reduce((p, m) => turned(p.map((c, i) => c - m.offset[i]), 4 - (m.`

## axes.anchorAt

- `room/assembly.js:201` `const offset = zeroAt(f.offset, shapeOf(A, size, options).anchor, FRONT[f.front]);   // the scene's point its `
- `room/cabinets.js:499` `const A = /** @type {any} */ (C.catalog.product(key, chosen)), S = shapeOf(A, undefined, options), [x, y, h] =`

## axes.placeBox

- `core/hierarchy.js:94` `const box = n => {`

## number.near

- `room/tiles.js:105` `const { rects, height: C, built } = room, out = /** @type {Surface[]} */ ([]), near = (/** @type {number} */ a`
- `room/tiles.js:145` `if (q[5] < C - MM) level(q[5], 1, rectsMinus([/** @type {Rect} */ (q.slice(0, 4))], built.filter(o => o !== b `
- `house/assembly.js:108` `if (runs !== e.axis || Math.abs(face - e.at) >= MM) return [];`
- `house/shapes.js:174` `if (Math.abs(a[1] - bottom) < MM && Math.abs(b[1] - bottom) < MM && !sill) continue;`

## rect.minus

- `room/tiles.js:113` `const rs = rectsMinus([[from, to, h0, h1]], holes);`
- `room/tiles.js:145` `if (q[5] < C - MM) level(q[5], 1, rectsMinus([/** @type {Rect} */ (q.slice(0, 4))], built.filter(o => o !== b `
- `room/tiles.js:154` `if (floor) level(0, 1, rectsMinus([...rects, ...room.doorways], onFloor), 'f', 'Floor', 'floor');`

## region.ofRect

- `house/shapes.js:150` `const outline = alongX ? openingPrism(o).poly : rect2(o.b[0], o.b[1], o.b[4], o.b[5]);`
- `house/shapes.js:162` `const H2 = D.handle, handle = at === undefined || !H2 ? null : rect2(at - H2.width / 2, at + H2.width / 2, h1 `
- `room/tiles.js:50` `const rect = /** @type {Rect} */ (A === 0 ? p : [p[2], p[3], p[0], p[1]]), poly = lay.under?.length ? under(re`
- `room/assembly.js:67` `for (const r of s.rects) { const poly = under(r, s.lines); if (poly) parts.push({ form: 'face', points: poly.m`

## region.ofPolygon

- `house/shapes.js:53` `section: n.poly && ccw(n.poly.map((/** @type {number[]} */ q) => [q[0] + p[1], q[1] + p[2]])) };`

## region.isEmpty

- `app/view2d.js:158` `const sections = SOLIDS.filter(c => c.floor === F.floor && cutBy(c.S, h)).flatMap(c => {`
- `core/walk.js:75` `for (const h of hs) { const sec = sectionAt(s.S, h); if (sec && sec[1] >= y - r && sec[0] <= y + r) return tru`

## region.polygons

- `core/plan.js:87` `const R = S.room, q = r.rects.reduce((m, q) => (rectArea(q) > rectArea(m) ? q : m)), u = (q[0] + q[1]) / 2, v `
- `app/view2d.js:173` `draw: () => P.floorArea(floorRects) + planStair(F, h, holes) + P.cut(sections) + P.seen(furniture, h)`

## region.clip

- `house/shapes.js:25` `const stripOf = (P, a, b) => clipHalf(clipHalf(P, p => p[0] - a), p => b - p[0]);`
- `house/shapes.js:27` `const bandOf = (P, k, c, w) => clipHalf(clipHalf(P, p => p[k] - c + w / 2), p => c + w / 2 - p[k]);`
- `room/tiles.js:50` `const rect = /** @type {Rect} */ (A === 0 ? p : [p[2], p[3], p[0], p[1]]), poly = lay.under?.length ? under(re`
- `room/assembly.js:67` `for (const r of s.rects) { const poly = under(r, s.lines); if (poly) parts.push({ form: 'face', points: poly.m`

## region.intersect

- `app/view3d.js:476` `const I = intersect2(R, T);`
- `core/surfaces.js:98` `const I = intersect2(P, O);`
- `house/shapes.js:23` `const polysMinus = (A, B) => B.reduce((pieces, b) => pieces.flatMap(p => intersect2(p, b) ? minus2(p, b) : [p]`

## region.minus

- `app/view3d.js:479` `next.push(...minus2(R, T));`
- `core/surfaces.js:101` `return minus2(P, O);`
- `house/shapes.js:23` `const polysMinus = (A, B) => B.reduce((pieces, b) => pieces.flatMap(p => intersect2(p, b) ? minus2(p, b) : [p]`
- `house/shapes.js:191` `for (const piece of minus2(P, inner).concat(bars)) fixture(n, plane.toPrism(piece, [0, F.depth]), F.material);`

## region.union

- `house/assembly.js:105` `const walls = outlineOf(room.area || [[0, r[1] - r[0], 0, r[3] - r[2]]]).map(e => {`
- `core/plan.js:88` `const area = r.area ?? r.rects.reduce((s, q) => s + rectArea(q), 0) / 1e6;`

## region.inset

- `house/shapes.js:173` `for (const [a, b] of edgesOf(P)) {`
- `house/shapes.js:175` `inner = clipHalf(inner, p => leftOf(a, b)(p) - F.width);`

## region.area

- `room/tiles.js:11` `const areaOf = P => Math.abs(area2(/** @type {any} */ (P)));`
- `room/tiles.js:62` `const area = rects.reduce((s, r) => s + (lay.under?.length ? areaOf(under(r, lay.under) || [[0, 0]]) : (r[1] -`
- `core/plan.js:88` `const area = r.area ?? r.rects.reduce((s, q) => s + rectArea(q), 0) / 1e6;`

## region.outline

- `house/assembly.js:105` `const walls = outlineOf(room.area || [[0, r[1] - r[0], 0, r[3] - r[2]]]).map(e => {`
- `core/plan.js:66` `+ outline(sh.pieces || []).map(([a, b]) => line(a, b, `stroke="${SEEN}" stroke-width="${S.line.seen}"`)).join(`

## slope.heightAt

- `house/shapes.js:89` `const slopeSlab = (x1, x2, y1, y2, l, d) => { const h = (/** @type {number} */ y) => heightAt(l, y); return { `
- `house/shapes.js:95` `const at = (/** @type {number} */ y, /** @type {number} */ dd) => { const t = (dd - ROOF_DEPTH) / (1 + l.s * l`
- `room/tiles.js:109` `const roof = (/** @type {0 | 1} */ axis, /** @type {number} */ at) => [{ p: 0, q: 1, c: C }, ...room.slopes.ma`

## slope.under

- `house/shapes.js:100` `const elementPrism = (/** @type {any} */ e) => prism(e.b, e.below.map(slopeOf).concat(e.top === 'roof' ? ROOF_`
- `house/shapes.js:101` `const openingPrism = (/** @type {any} */ o) => prism(o.b, o.below.map(slopeOf).map(lineUnder));`
- `room/assembly.js:217` `const slopes = (room.slopes || []).map((/** @type {import('../core/geometry.js').Slope} */ l) => lineUnder({ a`
- `room/tiles.js:109` `const roof = (/** @type {0 | 1} */ axis, /** @type {number} */ at) => [{ p: 0, q: 1, c: C }, ...room.slopes.ma`

## solid.of

- `house/shapes.js:103` `const cutPrisms = id => ELEMENT[id] ? [elementPrism(ELEMENT[id])] : VOID[id] ? VOID[id].boxes.map(b => prism(b`
- `house/shapes.js:148` `return prism([Math.min(...us), Math.max(...us), a, b, Math.min(...hs), Math.max(...hs)]);`
- `house/shapes.js:228` `const box = (ua, ub, na, nb, ha, hb) => prism(alongX ? [ua, ub, Math.min(na, nb), Math.max(na, nb), ha, hb] : `
- `house/shapes.js:256` `const S = prism([Math.min(f.x[0], f.x[1]), Math.max(f.x[0], f.x[1]), Math.min(ya, yb), Math.max(ya, yb), h - S`
- `room/assembly.js:219` `parts: boxesMinus([local(b.box)], (b.cuts || []).map(local)).map(box => { const S = prism(box, slopes); return`

## solid.isEmpty

- `house/shapes.js:78` `const give = (n, c) => { if (!emptyPrism(c.S)) (OUT.get(n) || OUT.set(n, []).get(n))?.push(c); };`
- `house/shapes.js:139` `const host = ELEMENTS.find(e => TYPES[e.kind].host && prismIntersect(elementPrism(e), openingPrism(o)));`
- `room/assembly.js:268` `if (common && (common.x2 - common.x1) * area2(common.poly) >= MM * MM * MM) items.add(`${a.what} × ${b.what}`)`

## solid.sweep

- `house/shapes.js:96` `return { x1, x2, poly: ccw([at(y1, d[0]), at(y2, d[0]), at(y2, d[1]), at(y1, d[1])]) };`
- `house/shapes.js:100` `const elementPrism = (/** @type {any} */ e) => prism(e.b, e.below.map(slopeOf).concat(e.top === 'roof' ? ROOF_`
- `house/shapes.js:191` `for (const piece of minus2(P, inner).concat(bars)) fixture(n, plane.toPrism(piece, [0, F.depth]), F.material);`

## solid.cut

- `house/shapes.js:100` `const elementPrism = (/** @type {any} */ e) => prism(e.b, e.below.map(slopeOf).concat(e.top === 'roof' ? ROOF_`
- `house/shapes.js:101` `const openingPrism = (/** @type {any} */ o) => prism(o.b, o.below.map(slopeOf).map(lineUnder));`
- `house/shapes.js:104` `const regionPrism = (/** @type {any} */ r) => { const [x, y, h] = [range(r.x), range(r.y), range(r.h)]; return`
- `room/assembly.js:219` `parts: boxesMinus([local(b.box)], (b.cuts || []).map(local)).map(box => { const S = prism(box, slopes); return`

## solid.place

- `app/view2d.js:77` `const Sx = solidOf(part, frame(n));`
- `app/view2d.js:135` `const leaf = (n.parts || []).filter(p => p.mover === m.id).map(p => solidOf(p, f)).filter(Boolean)`
- `app/view3d.js:387` `const S = solidOf(part, at), key = part.mover ? moverKey(n, part.mover, nodeMover) : nodeMover;`
- `room/assembly.js:254` `const S = solidOf(p, frame), layer = p.layer ?? H.layer(n) ?? '';`

## solid.intersect

- `house/shapes.js:113` `return pieces.flatMap(t => { const inner = prismIntersect(t.S, R); return inner ? [{ S: inner, material: r.mat`
- `house/shapes.js:139` `const host = ELEMENTS.find(e => TYPES[e.kind].host && prismIntersect(elementPrism(e), openingPrism(o)));`
- `room/assembly.js:267` `const common = prismIntersect(a.S, b.S);`

## solid.overlaps

- `room/assembly.js:247` `export function meetings(H, node, catalog, keep) {`
- `room/assembly.js:267` `const common = prismIntersect(a.S, b.S);`

## solid.minus

- `house/shapes.js:113` `return pieces.flatMap(t => { const inner = prismIntersect(t.S, R); return inner ? [{ S: inner, material: r.mat`
- `house/shapes.js:117` `let parts = subtractAll([elementPrism(e)], (e.cuts || []).flatMap(cutPrisms));`
- `house/shapes.js:118` `if (k.opened) parts = subtractAll(parts, OPENING_PRISMS);`
- `house/shapes.js:129` `for (const S of subtractAll(slopes, holes)) give(ROOF, { S, material: ROOF.faces.top, faces: ROOF.faces, eaves`
- `room/assembly.js:219` `parts: boxesMinus([local(b.box)], (b.cuts || []).map(local)).map(box => { const S = prism(box, slopes); return`

## solid.split

- `house/shapes.js:119` `const pieces = finishesOf(e).reduce(applyFinish, parts.flatMap(S => splitH(S, GEO.split)).map(S => ({ S, mater`

## solid.section

- `app/view2d.js:158` `const sections = SOLIDS.filter(c => c.floor === F.floor && cutBy(c.S, h)).flatMap(c => {`
- `app/view2d.js:159` `const y = sectionAt(c.S, h);`
- `core/walk.js:75` `for (const h of hs) { const sec = sectionAt(s.S, h); if (sec && sec[1] >= y - r && sec[0] <= y + r) return tru`
- `house/shapes.js:150` `const outline = alongX ? openingPrism(o).poly : rect2(o.b[0], o.b[1], o.b[4], o.b[5]);`

## solid.columnAt

- `core/walk.js:58` `if (x < s.S.x1 || x > s.S.x2 || (s.mover && open(s.mover))) continue;`
- `core/walk.js:74` `if (s.S.x2 < x - r || s.S.x1 > x + r || (s.mover && open(s.mover))) continue;`

## solid.faces

- `core/surfaces.js:71` `face([[S.x1, a[0], a[1]], [S.x2, a[0], a[1]], [S.x2, b[0], b[1]], [S.x1, b[0], b[1]]], [0, dh / L, -dy / L], v`
- `core/surfaces.js:73` `for (const [x, nx] of [[S.x1, -1], [S.x2, 1]]) face(P.map(p => [x, p[0], p[1]]), [nx, 0, 0], v => [v[1], v[2]]`

## solid.bounds

- `app/view2d.js:214` `function boxOfSolid(Sx) { const ys = Sx.poly.map((/** @type {number[]} */ p) => p[0]), [h0, h1] = hRange(Sx); `
- `core/hierarchy.js:90` `const E = /** @type {number[][]} */ ((/** @type {any} */ (n).parts || []).map(extentOf).filter((/** @type {num`
- `room/assembly.js:256` `const ys = S.poly.map(q => q[0]), [h0, h1] = hRange(S);`

## solid.heights

- `app/view2d.js:104` `const top = hRange(c.S)[1], q = planRect(c.S);`
- `house/shapes.js:120` `for (const t of pieces) give(e.node, { S: t.S, material: t.material, floor: e.floor || k.floor || floorOf(cent`
- `house/shapes.js:135` `const fixture = (n, S, material, edges = false) => give(n, { S, material, floor: floorOf(centreH(S)), cap: mat`
- `house/shapes.js:257` `give(ST, { S, material: ST.material, floor: floorOf(centreH(S)), cap: ST.material });`

## plane.of

- `core/surfaces.js:85` `for (const f of faces) { f.d = dot3(f.n, f.poly[0]); const k = planeKey(f.n, f.d), list = byPlane.get(k); if (`
- `app/view3d.js:467` `const on = TILED.filter(t => dot3(t.n, f.n) > 1 - 1e-9 && Math.abs(t.pts[0][w] - d) < MM);`

## plane.project

- `core/surfaces.js:91` `const [u, v] = planeBasis(f.n), to2 = (/** @type {Vec3} */ q) => [dot3(q, u), dot3(q, v)];`
- `app/view3d.js:472` `let rest = [ccw(f.poly.map(to2))];`

## plane.unproject

- `room/assembly.js:67` `for (const r of s.rects) { const poly = under(r, s.lines); if (poly) parts.push({ form: 'face', points: poly.m`

## plane.region

- `core/surfaces.js:93` `let pieces = [ccw(f.poly.map(to2))];`
- `core/surfaces.js:96` `const O = ccw(o.poly.map(to2));`
- `app/view3d.js:474` `const T = ccw(t.pts.map(to2)), o = to2(t.uvAt), /** @type {number[][][]} */ next = [];`

## plane.cut

- `room/tiles.js:109` `const roof = (/** @type {0 | 1} */ axis, /** @type {number} */ at) => [{ p: 0, q: 1, c: C }, ...room.slopes.ma`

## vector.add

- `core/surfaces.js:131` `const off = sub3([a[0] + t * d[0], a[1] + t * d[1], a[2] + t * d[2]], v);`

## vector.subtract

- `app/view3d.js:66` `if (dot3(cross3(sub3(b, c), sub3(d, c)), n) < 0) [b, d] = [d, b];`
- `core/surfaces.js:126` `const d = sub3(b, a), L2 = dot3(d, d); if (L2 < MM * MM) continue;`
- `core/surfaces.js:130` `const t = dot3(sub3(v, a), d) / L2; if (t <= 0 || t >= 1) continue;`

## vector.scale

- `core/surfaces.js:131` `const off = sub3([a[0] + t * d[0], a[1] + t * d[1], a[2] + t * d[2]], v);`

## vector.dot

- `app/view3d.js:66` `if (dot3(cross3(sub3(b, c), sub3(d, c)), n) < 0) [b, d] = [d, b];`
- `app/view3d.js:523` `const same = (/** @type {Vec3} */ m, /** @type {Vec3} */ n) => dot3(m, n) > 1 - 1e-9;`
- `core/surfaces.js:126` `const d = sub3(b, a), L2 = dot3(d, d); if (L2 < MM * MM) continue;`

## vector.cross

- `app/view3d.js:66` `if (dot3(cross3(sub3(b, c), sub3(d, c)), n) < 0) [b, d] = [d, b];`
- `core/surfaces.js:81` `function planeBasis(n) { const u = unit3(cross3(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); return [u, `

## vector.unit

- `core/surfaces.js:81` `function planeBasis(n) { const u = unit3(cross3(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); return [u, `

## vector.near

- `core/surfaces.js:53` `if (list) for (const p of list) if (Math.abs(p[0] - v[0]) < MM && Math.abs(p[1] - v[1]) < MM && Math.abs(p[2] `
- `core/surfaces.js:132` `if (dot3(off, off) < MM * MM) on.push([t, v]);`


## Not as in the prototype, on purpose

- solid.overlaps: whether solids overlap is the geometry's, of any things with solids; the
  prototype's meetings, in room/assembly (room/assembly.js:247), the house's check borrowing it.
- LocalAxes (axes.*): a thing's own axes in its parent's; the prototype's Frame, a word the
  house uses for its windows' and doors' frames.
