// @ts-check
// test/app/view3d.js: app/view3d.js by use cases, without a canvas (the scene only), as app.js uses it: two blocks drawn (of one
// wall: welded, no line on the seam; of two: a contact piece, raw); a carcass by the East wall (a turned node); the house shown
// (its axes and three's, a material's look, a prism's faces); the panel switching layers, floors, the Attic, the facade,
// edges; the menu's cameras; the site; a product drawn by its shape in the room's metal; the page without a canvas, closed.
// Every call in one.

import * as API from '../../app/view3d.js';
import { openCatalog } from '../../library/catalog.js';
import { assembleHouse } from '../../house/assembly.js';
import { createHierarchy } from '../../core/hierarchy.js';
import { MM } from '../../core/geometry.js';

/** @typedef {import('../../app/view3d.js').Node} Node */

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const catalog = await openCatalog(), { hierarchy: H } = await assembleHouse(catalog);
  const house = /** @type {Node} */ (H.node('house'));
  /** @type {Set<string>} the calls a use case makes */
  const used = new Set(['createView3d']);
  /** @type {Record<string, any>} */
  const settings = await (await fetch(new URL('../../app/app.json', import.meta.url))).json();
  const made = /** @type {Record<string, any>} */ (API.createView3d({ catalog, edges: { color: '#7d807b', opacity: 0.45 }, sight: settings.view.sight, walker: settings.view.walk }));
  const scene = /** @type {ReturnType<typeof API.createView3d>} */ (new Proxy(made, { get: (v, k) => { if (typeof v[/** @type {string} */ (k)] === 'function') used.add(String(k)); return v[/** @type {string} */ (k)]; } }));
  /** the meshes of a layer and floor @param {string} layer @param {string} floor */
  const of = (layer, floor) => scene.meshes().filter((/** @type {any} */ m) => m.userData.layer === layer && m.userData.floor === floor);
  /** a mesh's colour @param {any} m */
  const colour = m => '#' + m.material.color.getHexString();
  /** the line segments shown @returns {number} */
  const segments = () => scene.lines().filter((/** @type {any} */ l) => l.visible).reduce((s, /** @type {any} */ l) => s + l.geometry.attributes.position.count / 2, 0);

  /* --- use case: two blocks side by side: of one wall (welded), of two (a contact piece each) --- */
  {
    /** two boxes 1000 × 1000 × 1000 along x, of layers a and b @param {string} a @param {string} b */
    const two = (a, b) => createHierarchy(/** @type {Node} */ ({ id: 'site', type: 'site', offset: [0, 0, 0], size: [2000, 1000, 1000], children: [
      { id: 'one', type: 't', offset: [0, 0, 0], size: [1000, 1000, 1000], layer: a, parts: [{ form: 'box', box: [0, 1000, 0, 1000, 0, 1000], material: 'concrete' }] },
      { id: 'two', type: 't', offset: [1000, 0, 0], size: [1000, 1000, 1000], layer: b, parts: [{ form: 'box', box: [0, 1000, 0, 1000, 0, 1000], material: 'concrete', raw: 'block', finish: 'f' }] }] }));
    const same = two('a', 'a');
    scene.show(same, same.root);
    check('welded: one group, the joint between them gone (10 faces of 12)', scene.count().pieces === 10);
    check('edges: none on the seam: 16 segments round the two (the long edges in two)', segments() === 16);
    const apart = two('a', 'b');
    scene.show(apart, apart.root);
    check('two groups: the joint kept on each side, a contact piece', scene.count().pieces === 12);
    check('a contact piece: the raw material', scene.meshes().some((/** @type {any} */ m) => m.userData.look.material === 'block'));
    scene.visible(k => k !== 'a');
    check('a contact piece\'s line shows while the other group is hidden', segments() === 12);
    scene.visible(() => true);
    /* a chimney (a), a wall against it in its plane (b), a balustrade's end against the wall by the joint (c): no line on the joint */
    const three = createHierarchy(/** @type {Node} */ ({ id: 'site', type: 'site', offset: [0, 0, 0], size: [1, 1, 1], children: [
      { id: 'chimney', type: 't', offset: [0, 0, 0], size: [1, 1, 1], layer: 'a', parts: [{ form: 'box', box: [0, 1000, 0, 1000, 0, 1000], material: 'concrete' }] },
      { id: 'wall', type: 't', offset: [0, 0, 0], size: [1, 1, 1], layer: 'b', parts: [{ form: 'box', box: [0, 240, -1000, 0, 0, 1000], material: 'concrete' }] },
      { id: 'balustrade', type: 't', offset: [0, 0, 0], size: [1, 1, 1], layer: 'c', parts: [{ form: 'box', box: [-500, 0, -100, 0, 0, 500], material: 'concrete' }] }] }));
    scene.show(three, three.root);
    const joint = () => scene.lines().filter((/** @type {any} */ l) => l.visible).some((/** @type {any} */ l) => { const p = l.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 6) if (p[i] === 0 && p[i + 3] === 0 && p[i + 1] === 0 && p[i + 4] === 0 && Math.min(p[i + 2], p[i + 5]) < 500) return true; return false; });
    check('edges: a joint in one plane hides, also where the wall is against a third solid', !joint());
    scene.visible(k => k !== 'c');
    check('edges: the third solid hidden, the joint still without a line (no marks where it lay)', !joint());
    scene.visible(() => true);
  }

  /* --- use case: a carcass's side cut from chipboard, its front edge banded: its big faces and the front in its decor, its
     back, top and bottom its bare core (the chips) --- */
  {
    const side = createHierarchy(/** @type {Node} */ ({ id: 'site', type: 'site', offset: [0, 0, 0], size: [18, 550, 720], children: [
      { id: 'side', type: 'board', offset: [0, 0, 0], size: [18, 550, 720], layer: 'boards', parts: [{ form: 'box', box: [0, 18, 0, 550, 0, 720], product: 'egger-u708-st9-18', banded: [[0, -1, 0]] }] }] }));
    scene.show(side, side.root);
    const faces = (/** @type {string} */ k) => scene.meshes().filter((/** @type {any} */ m) => JSON.stringify(m.userData.look) === k).reduce((s, /** @type {any} */ m) => s + m.geometry.attributes.position.count / 12, 0);   // a face: 4 triangles round its middle
    check('a side banded at the front: 3 faces in its decor (its two big faces, the front), 3 its bare core', faces('{"product":"egger-u708-st9-18"}') === 3 && faces('{"product":"egger-u708-st9-18","bare":true}') === 3);
    scene.view('above', 'site/side');
    const c = scene.camera.position;
    check('the camera on a node (a room picked): above its middle (9, 275 mm), looking down', Math.abs(c.x - 0.009) < 0.01 && Math.abs(c.y - 0.275) < 0.05 && c.z > 0.36);
    scene.show(side, side.root, { keep: true });
    check('drawn again where the camera is (keep): the same', faces('{"product":"egger-u708-st9-18","bare":true}') === 3);
  }

  /* --- use case: a decor's grain: a front 800 wide, 400 high: its photo up it (grain h: turned on its big faces); a shelf of
     the same: along its longer side (not turned) --- */
  {
    const two = createHierarchy(/** @type {Node} */ ({ id: 'site', type: 'site', offset: [0, 0, 0], size: [800, 18, 400], children: [
      { id: 'front', type: 'board', offset: [0, 0, 0], size: [800, 18, 400], layer: 'a', parts: [{ form: 'box', box: [0, 800, 0, 18, 0, 400], product: 'egger-h1180-st37', grain: 'h' }] },
      { id: 'shelf', type: 'board', offset: [0, 0, 1000], size: [800, 18, 400], layer: 'b', parts: [{ form: 'box', box: [0, 800, 0, 18, 0, 400], product: 'egger-h1180-st37' }] }] }));
    scene.show(two, two.root);
    const faces = (/** @type {string} */ layer, /** @type {string} */ k) => scene.meshes().filter((/** @type {any} */ m) => m.userData.layer === layer && JSON.stringify(m.userData.look) === k).reduce((s, /** @type {any} */ m) => s + m.geometry.attributes.position.count / 12, 0);
    check('a front, grain up: its big faces turned (turned)', faces('a', '{"product":"egger-h1180-st37","turned":true}') >= 2);
    check('the same board, no grain: its big faces along their longer side (not turned)', faces('b', '{"product":"egger-h1180-st37"}') >= 2 && faces('b', '{"product":"egger-h1180-st37","turned":true}') <= 2);
  }

  /* --- use case: the walk: every solid drawn kept for it; begun where the camera looks, on the floor there (its top 200), the
     eye 1.6 m over it; ended --- */
  {
    const room = createHierarchy(/** @type {Node} */ ({ id: 'site', type: 'site', offset: [0, 0, 0], size: [4000, 4000, 2600], children: [
      { id: 'slab', type: 'slab', offset: [0, 0, 0], size: [4000, 4000, 200], layer: 'slab', parts: [{ form: 'box', box: [0, 4000, 0, 4000, 0, 200], material: 'concrete' }] },
      { id: 'wall', type: 'wall', offset: [0, 3760, 0], size: [4000, 240, 2600], layer: 'blocks', parts: [{ form: 'box', box: [0, 4000, 0, 240, 0, 2600], material: 'concrete' }] }] }));
    scene.show(room, room.root);
    scene.camera.position.set(-3, 2, 3); scene.camera.lookAt(2, 2, 0);
    check('the solids kept for the walk: the slab and the wall', scene.solids().length === 2);
    const began = scene.walk(true), c = scene.camera.position;
    check('the walk begun: on the slab, the eye 1.8 m up', began && scene.walking() && Math.abs(c.z - 1.8) < 1e-9 && c.x >= 0 && c.x <= 4 && c.y >= 0 && c.y <= 3.76);
    check('the walk ended', !scene.walk(false) && !scene.walking());
  }

  /* --- use case: walking through a room: the whole way of a move tested (a wall in it: no move, however long the step); a layer
     off lets one through what it holds; one stands on a slab shown or not --- */
  {
    const room = createHierarchy(/** @type {Node} */ ({ id: 'site', type: 'site', offset: [0, 0, 0], size: [4000, 8000, 2600], children: [
      { id: 'slab', type: 'slab', offset: [0, 0, 0], size: [4000, 8000, 200], layer: 'slab', parts: [{ form: 'box', box: [0, 4000, 0, 8000, 0, 200], material: 'concrete' }] },
      { id: 'wall', type: 'wall', offset: [0, 3760, 0], size: [4000, 120, 2600], layer: 'blocks', parts: [{ form: 'box', box: [0, 4000, 0, 120, 0, 2600], material: 'concrete' }] }] }));
    scene.show(room, room.root);
    scene.camera.position.set(-3, 2, 3); scene.camera.lookAt(2, 2, 0);
    scene.walk(true);
    const at = /** @type {number[]} */ (scene.walker());
    check('a long move through a 120 wall (y 2000 → 6000, both on the slab): not made, the walker where it was', !scene.walkTo(at[0], 6000) && /** @type {number[]} */ (scene.walker())[1] === at[1]);
    check('a move short of it: made', scene.walkTo(at[0], 3000));
    scene.visible(k => k !== 'blocks');
    check('the blocks off: through the wall, on the slab beyond', scene.walkTo(at[0], 6000) && /** @type {number[]} */ (scene.walker())[2] === 200);
    scene.visible(k => k !== 'slab');
    check('the slab off: one stands on it still (what one stands on counts, shown or not)', scene.walkTo(at[0], 6500));
    scene.visible(() => true); scene.walk(false);
  }

  /* --- use case: a turned node: a side of a carcass in a run by the East wall, fronts West (turn 3: x South, y East toward the wall);
     its zero at the wall, at its left end as one sees the fronts ---------- */
  {
    const room = createHierarchy(/** @type {Node} */ ({ id: 'room', type: 'room', offset: [0, 0, 0], size: [4000, 3000, 2700], children: [
      { id: 'group', type: 'g', offset: [4000, 3000, 0], turn: 3, size: [1200, -600, 900], children: [
        { id: 'side', type: 'board', offset: [100, -28, 0], size: [18, -550, 720], layer: 'boards', parts: [{ form: 'box', box: [0, 18, -550, 0, 0, 720], material: 'concrete' }] }] }] }));
    scene.show(room, room.root);
    const box = scene.meshes()[0].geometry.boundingBox || (scene.meshes()[0].geometry.computeBoundingBox(), scene.meshes()[0].geometry.boundingBox);
    const mm = [box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z].map(v => Math.round(v));   // the geometry in mm, the world scaled to m
    check('turn: the side in the room\'s axes (x 3422–3972 from the East wall, y 2882–2900)', mm.join() === '3422,3972,2882,2900,0,720');
  }

  /* --- use case: app.js shows the house --- */
  {
    scene.show(H, house);
    const count = scene.count();
    check('show: the house\'s parts, every one drawn', count.pieces > 1000 && count.meshes > 30 && count.lines > 30 && count.skipped === 0);
    const blocks = of('blocks', 'ground'), plaster = blocks.filter((/** @type {any} */ m) => !m.userData.look.product), tiled = blocks.filter((/** @type {any} */ m) => m.userData.look.product);
    check('a mesh per group and material: Ground\'s blocks, plaster; where tiled, the tiles\' look on them (a texture, no solid of their own)', plaster.length === 1 && colour(plaster[0]) === catalog.material('plasterInside').color
      && tiled.length > 0 && tiled.every((/** @type {any} */ m) => m.userData.look.product.startsWith('paradyz-')));
    const p = blocks[0].position.clone().set(12760, 440, 0);
    blocks[0].localToWorld(p);
    check('three\'s axes: ours as they are (x East, y North, h up), in metres', p.toArray().map((/** @type {number} */ v) => Math.round(v * 1000)).join() === '12760,440,0');
    check('a prism\'s faces by their side: the roof, graphite tiles, a white underside, graphite eaves', ['roofGraphite', 'plasterWhite', 'graphite'].every(k => of('roofPlanes', 'attic').some((/** @type {any} */ m) => m.userData.look.material === k)));
    check('drawn: the windows\' frames and glass', ['frame', 'glass'].every(k => of('windows', 'ground').some((/** @type {any} */ m) => m.userData.look.material === k)));
    /* the tiles' edges stick to them: every line of the tiles along an axis or up the roof's slope (within a mm), none under a
       mm (a part of a mm welded away unevenly leaves a slanted line across the tiles) */
    const tan = Math.tan(/** @type {any} */ (H.node('house/roof')).pitch * Math.PI / 180), stray = /** @type {string[]} */ ([]);
    for (const l of scene.lines().filter((/** @type {any} */ l) => /Tiles$/.test(l.userData.layer))) {
      const a = l.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i += 6) {
        const d = [0, 1, 2].map(k => Math.abs(a[i + 3 + k] - a[i + k])), L = Math.hypot(...d), [, m, n] = [...d].sort((p, q) => q - p);
        const along = Math.hypot(m, n) < MM, up = d[0] < MM && Math.abs(d[2] - tan * d[1]) < MM;   // off an axis, off the slope: under a mm is nothing
        if (L < MM || !(along || up)) stray.push([0, 1, 2, 3, 4, 5].map(k => Math.round(a[i + k])).join());
      }
    }
    check('the tiles\' edges: along an axis or up the roof, none under a mm' + (stray.length ? ': ' + stray.slice(0, 3).join(' | ') : ''), stray.length === 0);
  }

  /* --- use case: the panel switches layers, floors, the Attic, the facade, edges --- */
  {
    const shown = (/** @type {any[]} */ ms) => ms.length > 0 && ms.every(m => m.visible), hidden = (/** @type {any[]} */ ms) => ms.length > 0 && ms.every(m => !m.visible);
    scene.visible(k => k !== 'blocks');
    check('Blocks off hides the walls, not the EPS', hidden(of('blocks', 'ground')) && shown(of('eps', 'ground')));
    scene.visible(k => k !== 'ground');
    check('Ground off hides its walls and the EPS below 2720, not above', hidden(of('blocks', 'ground')) && hidden(of('eps', 'ground')) && shown(of('eps', 'upper')));
    scene.visible(k => k !== 'attic');
    check('Attic off hides the roof, its windows, the ceiling', hidden(of('roofPlanes', 'attic')) && hidden(of('roofWindows', 'attic')) && hidden(of('slab', 'attic')) && shown(of('blocks', 'upper')));
    scene.visible(k => k !== 'facade');
    check('Facade off: the EPS raw', of('eps', 'ground').every((/** @type {any} */ m) => colour(m) === catalog.material('insulation').color));
    scene.visible(() => true);
    check('Facade on: the EPS finished', of('eps', 'ground').some((/** @type {any} */ m) => colour(m) === catalog.material('graphite').color));
    scene.edges(false);
    check('edges: off', segments() === 0);
    scene.edges(true);
    check('edges: on', segments() > 0);
  }

  /* --- use case: the menu's cameras: Front, Garden, Above --- */
  {
    scene.view('front');
    const front = scene.camera.position.x;
    scene.view('garden');
    const garden = scene.camera.position.x;
    scene.view('above');
    check('view: the front from the West, the garden from the East, above from over it; h up', front < 0 && garden > 13.2 && scene.camera.position.z > 15 && scene.camera.up.toArray().join() === '0,0,1');
  }

  /* --- use case: the site shown, with its house --- */
  {
    scene.show(H, /** @type {Node} */ (H.root));
    check('the site: the lawn, the decking, the paving (on Foundation), with the house', ['lawn', 'woodHorizontal', 'paving'].every(k => of('site', 'foundation').some((/** @type {any} */ m) => m.userData.look.material === k)) && of('blocks', 'ground').filter((/** @type {any} */ m) => !m.userData.look.product).length === 1);
  }

  /* --- use case: a product drawn by its shape, in the room's metal (Finish) --- */
  {
    /** @param {Record<string, any>} [settings] */
    const room = settings => createHierarchy(/** @type {Node} */ ({ id: 'room', type: 'room', offset: [0, 0, 0], size: [2000, 2000, 2500], settings, children: [
      { id: 'tap', type: 'tap', offset: [500, 100, 850], size: [50, 180, 175], layer: 'basin', product: 'hansgrohe-tecturis-e-110', chosen: { metal: 'brass' } }] }));
    const R = room({ metal: 'brass' });
    scene.show(R, R.root);
    const tap = of('basin', /** @type {any} */ (undefined));
    check('a product: its shape\'s parts (four cylinders)', tap.length === 4);
    check('the fittings\' metal: the room\'s setting', tap.every((/** @type {any} */ m) => colour(m) === catalog.material('brass').color));
    const bare = room();
    let error = '';
    try { scene.show(bare, bare.root); } catch (e) { error = String(e); }
    check('no setting metal: it says where', error.includes('tap') && error.includes('metal'));
  }

  /* --- use case: a product lofted (the bath): its faces out, its inner floor seen from above --- */
  {
    const R = createHierarchy(/** @type {Node} */ ({ id: 'room', type: 'room', offset: [0, 0, 0], size: [3000, 3000, 2500], settings: { metal: 'nickel' }, children: [
      { id: 'bath', type: 'product', offset: [2340, 230, 12], turn: 2, size: [1700, -750, 580], layer: 'bath', product: 'castorama-bath-freestanding-170x75' }] }));
    scene.show(R, R.root);
    const g = of('bath', /** @type {any} */ (undefined)).find((/** @type {any} */ m) => m.geometry.index)?.geometry;
    const P = g.attributes.position, I = g.index.array, zs = /** @type {number[]} */ ([]);
    for (let k = 0; k < P.count; k++) zs.push(P.getZ(k));
    const floorOf = (/** @type {number} */ z) => { let up = 0, down = 0; for (let k = 0; k < I.length; k += 3) {
      const [a, b, c] = [I[k], I[k + 1], I[k + 2]];
      if (![a, b, c].every(i => Math.abs(P.getZ(i) - z) < 0.01)) continue;
      const ux = P.getX(b) - P.getX(a), uy = P.getY(b) - P.getY(a), vx = P.getX(c) - P.getX(a), vy = P.getY(c) - P.getY(a);
      if (ux * vy - uy * vx > 0) up++; else down++;
    } return { up, down }; };
    const low = Math.min(...zs), inner = floorOf(low + 100), outer = floorOf(low);
    check('its inner floor faces up (seen from above), its bottom down', inner.up > 0 && inner.down === 0 && outer.down > 0 && outer.up === 0);
  }

  /* --- use case: the kitchen's moving parts: a door turns by its hinge's angle, a drawer slides out by its runners' length,
     the drawers behind a door wait for it; all opened and closed (no page: at once) --- */
  {
    const kitchen = /** @type {Node} */ (H.node('house/ground/room_356'));
    scene.show(H, kitchen);
    const all = scene.movers(), key = (/** @type {string} */ end) => all.find(v => v.key.endsWith(end));
    const door = key('K25/cabinet_1/front#door'), behind = key('K25/cabinet_1/drawer_1#drawer'), drawer = key('K11/drawer_1#drawer');
    check('its moving parts: the fronts\' doors, the drawers, the appliances\' doors (' + all.length + ')', all.length > 10 && !!door && !!behind && !!drawer
      && all.some(v => v.key.endsWith('#door') && !v.key.includes('/front#')));
    check('a door: about h by its hinge\'s angle (110°); a drawer: along y by its system\'s length (500)', door?.m.travel === 110 && !door.m.slide && drawer?.m.slide === true && drawer.m.travel === 500);
    if (door && behind && drawer) {
      const at = drawer.pivot.position.clone();
      scene.toggle(drawer);
      check('a drawer opened: out by 500, toward the room', drawer.progress === 1 && Math.abs(drawer.pivot.position.distanceTo(at) - 500) < 1e-6);
      scene.toggle(behind);
      check('a drawer behind a closed door: the door opens first, the drawer waits', door.goal === 1 && behind.goal === 0);
      scene.toggle(behind);
      check('then it slides out', behind.progress === 1);
      scene.toggle(door, false);
      check('the door closed: what is behind it closes with it', door.progress === 0 && behind.progress === 0);
      scene.toggleAll(true);
      check('all opened', all.every(v => v.progress === 1));
      scene.toggleAll(false);
      check('all closed: back where they were drawn', all.every(v => v.progress === 0) && drawer.pivot.position.distanceTo(at) < 1e-6);
    }
    const inner = all.find(v => v.key.endsWith('/innerDrawer#innerDrawer')), outer = inner && all.find(v => v.key === inner.key.replace('/innerDrawer#innerDrawer', '#drawer'));
    if (inner && outer) {
      scene.toggleAll(false); scene.toggle(inner);
      check('an inner drawer: on its own runners, out after the drawer before it (that one first)', outer.goal === 1 && inner.goal === 0 && inner.pivot.parent !== outer.inner);
      scene.toggle(inner);
      const out = inner.progress;
      scene.toggle(outer, false);
      check('then out on its own; the drawer before it closed, it closes too', out === 1 && /** @type {number} */ (inner.progress) === 0);
    } else check('an inner drawer in the kitchen', false);
    check('no page: no mover under a point', scene.moverAt(10, 10) === null);
    const fridge = key('#fridge'), freezer = key('#freezer');
    check('the fridge\'s and the freezer\'s doors: about h by the maker\'s angle (90°), the fronts with them', fridge?.m.travel === 90 && freezer?.m.travel === 90 && !fridge.m.slide
      && all.filter(v => v.key.endsWith('#fridge') || v.key.endsWith('#freezer')).length === 2);
    /* the Groups: what a cabinet group holds hides with it, the rest stays */
    const island = 'house/ground/room_356/g3', meshes = scene.meshes(), inIsland = meshes.filter((/** @type {any} */ m) => m.userData.cabinets === island);
    check('the Groups: each mesh of the kitchen\'s cabinets in its group (g1, g2, g3), the room\'s own in none', inIsland.length > 0
      && [...new Set(meshes.map((/** @type {any} */ m) => m.userData.cabinets ?? ''))].sort().join() === ',house/ground/room_356/g1,house/ground/room_356/g2,house/ground/room_356/g3');
    scene.visible(k => k !== island);
    check('the island off: its meshes hidden, the others shown', inIsland.every((/** @type {any} */ m) => !m.visible) && meshes.filter((/** @type {any} */ m) => m.userData.cabinets !== island).every((/** @type {any} */ m) => m.visible));
    scene.visible(() => true);
    /* a room picked: only its furniture (its cabinets, its products); the rest of the room (walls, tiles, built-ins, lamps) stays */
    const kitchenPath = 'house/ground/room_356', furniture = meshes.filter((/** @type {any} */ m) => m.userData.room === kitchenPath), rest = meshes.filter((/** @type {any} */ m) => !m.userData.room);
    scene.room('house/upper/bathroom_5');
    check('another room picked: the kitchen\'s furniture hidden (its cabinets and its products), the rest shown', furniture.length > inIsland.length && furniture.every((/** @type {any} */ m) => !m.visible) && rest.every((/** @type {any} */ m) => m.visible));
    scene.room(kitchenPath);
    const shownThere = furniture.every((/** @type {any} */ m) => m.visible);
    scene.room(undefined);
    check('the kitchen picked: its furniture shown; the house: all of it', shownThere && meshes.every((/** @type {any} */ m) => m.visible));
  }

  /* --- use case: the page without a canvas (a test, a worker): resize and the sun do nothing; closed, nothing left drawn --- */
  {
    scene.resize(); scene.sun({ az: 200, el: 40, k: 1, clouds: 0, night: false });
    scene.dispose();
    check('without a canvas: resize and the sun do nothing; closed: no meshes, no lines', scene.meshes().length === 0 && scene.lines().length === 0);
  }

  /* --- use case: a room picked in 3D: what covers it from above is switched off (the floors over it; on its floor, the layers
     wholly over it), nothing of the room itself --- */
  {
    const hierarchy = H, floors = ['ground', 'upper', 'attic'];
    used.add('coversOf');
    const kitchen = API.coversOf(/** @type {any} */ (hierarchy), 'house/ground/room_356', floors), bath = API.coversOf(/** @type {any} */ (hierarchy), 'house/upper/bathroom_5', floors);
    check('the kitchen (ground): the upper floor (its slab the kitchen\'s ceiling), the attic', [...kitchen].sort().join() === 'attic,upper');
    check('a bathroom (upper): the attic (the roof, the attic\'s ceiling)', bath.join() === 'attic');
    check('no room: nothing', API.coversOf(/** @type {any} */ (hierarchy), 'house/ground/nowhere', floors).length === 0);
  }

  const missing = [...Object.keys(API), ...Object.keys(made).filter(k => typeof made[k] === 'function')].filter(k => !used.has(k));
  check('the API: every call in a use case' + (missing.length ? ': not ' + missing.join(', ') : ''), missing.length === 0);
}
