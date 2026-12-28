// @ts-check
// test/room/finish.js: room/finish.js by use cases, as Finish uses it on the rooms' files: the metals; a board's stand-ins; a
// bathroom in another metal (its taps and radiator: their metal chosen); the kitchen's boards swapped (the worktop as thick as its
// board); the floor's tiles; the files as the repo has them pass the checks, and the files themselves are not changed; Export:
// the files a finish changes; the floor's patterns. Every function in one.

import * as API from '../../room/finish.js';
import { openCatalog } from '../../library/catalog.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  const catalog = await openCatalog();
  /* --- use case: the panel reads a room's files itself, through room/'s readers (each its file's one reader) --- */
  const filesOf = (/** @type {string} */ id) => $.readFiles(id);

  /* --- use case: the panel's metals: the library's metal finishes --- */
  check('the metals: brass, nickel, black', $.metalsOf(catalog).map(m => m.k).join() === 'brass,nickel,black');

  /* --- use case: a board's stand-ins: of its kind and thickness; a lacquered front its like; not a board: itself --- */
  {
    const carcass = $.standIns(catalog, 'egger-u708-st9-18');
    check('a carcass board of 18 by the sheet: the 18 mm decors by the sheet (not 16, not 18.6, not the HDF)', carcass.includes('egger-u708-st9-18') && carcass.includes('egger-h1199-st12') && carcass.includes('white-melamine-18')
      && !carcass.includes('egger-u708-st9-16') && !carcass.includes('hdf-grey-3') && !carcass.includes('shaker-english-navy-18'));
    check('a lacquered shaker front (a frame): only itself', $.standIns(catalog, 'shaker-english-navy-18').join() === 'shaker-english-navy-18');
    check('a worktop 650 deep: the worktops of its depth', $.standIns(catalog, 'egger-worktop-h1180-st37-38x650').join() === 'egger-worktop-h1180-st37-38x650');
    check('not a board: itself', $.standIns(catalog, 'blum-clip-top-blumotion-110-71b3550').join() === 'blum-clip-top-blumotion-110-71b3550');
  }

  /* --- use case: bathroom 5 in brass: its radiator, bath tap and basin tap chosen in brass --- */
  {
    const files = await filesOf('bathroom_5'), was = JSON.stringify(files), done = /** @type {any} */ ($.finishOf(files, { metal: 'brass' }, catalog));
    check('the scene in brass', done.scene.metal === 'brass');
    check('its radiator and bath tap: their brass chosen', done.scene.fixtures.radiator.chosen.metal === 'brass' && done.scene.fixtures.bathTap.chosen.metal === 'brass' && done.scene.fixtures.radiator.product === 'mexen-hades-1200x400');
    check('its basin tap (in the cabinets): its brass chosen; the basin, of no metal, as it is', done.cabinets.settings.appliances.basinTap.chosen.metal === 'brass' && done.cabinets.settings.appliances.basin.chosen.material === 'ceramicWhite');
    check('the files read: not changed', JSON.stringify(files) === was);
    check('as finished: every product in the room\'s metal', $.finishChecks(done, catalog).every(c => c.items.length === 0));
  }

  /* --- use case: the kitchen in nickel: the handles (none in nickel) and the sink's tap stay brass, the check says so --- */
  {
    const done = /** @type {any} */ ($.finishOf(await filesOf('room_356'), { metal: 'nickel' }, catalog)), items = $.finishChecks(done, catalog)[0].items;
    check('the kitchen in nickel: its brass handles and tap said, a product each', items.length === 2 && items.every(t => t.endsWith('Gold (brass), the room Silver (chrome, nickel)')));
  }

  /* --- use case: the kitchen's carcasses in another decor; its worktops in a board of another thickness: as thick as it --- */
  {
    const files = await filesOf('room_356'), done = /** @type {any} */ ($.finishOf(files, { boards: { 'egger-u708-st9-18': 'egger-h1199-st12', 'shaker-english-navy-18': 'egger-h1199-st12' } }, catalog));
    check('the carcass board swapped, every use of it', done.cabinets.materials.carcass === 'egger-h1199-st12' && done.cabinets.materials.drawerBox === 'egger-u708-st9-16');
    check('a board not among the stand-ins: not swapped', done.cabinets.materials.cabinet === 'shaker-english-navy-18');
    const bath = await filesOf('bathroom_7'), thin = /** @type {any} */ ($.finishOf(bath, { boards: { 'egger-h1199-st12': 'egger-h1180-st37' } }, catalog));
    const top = (/** @type {any} */ f) => f.cabinets.components.find((/** @type {any} */ c) => c.type === 'worktop')?.height;
    check('bathroom 7\'s top in a board 18.6 thick: 19 high (whole mm), was 18', top(bath) === 18 && top(thin) === 19 && thin.cabinets.materials.worktop === 'egger-h1180-st37');
  }

  /* --- use case: the floor's tiles: what is chosen over the scene's, the rest as it is --- */
  {
    const files = await filesOf('room_356'), done = /** @type {any} */ ($.finishOf(files, { floor: { product: 'paradyz-authority-grey', offset: { f: [100, 200] } } }, catalog)), f = done.scene.tiles.floor;
    check('the floor: its tile and its point as chosen, its way, pattern and grout as the scene has them', f.product === 'paradyz-authority-grey' && f.offset.f.join() === '100,200' && f.dir === 'x' && f.pattern === 'grid' && f.grout === '#ffffff');
    const b5 = await filesOf('bathroom_5'), w = /** @type {any} */ ($.finishOf(b5, { walls: { product: 'paradyz-authority-graphite', offset: { w2: [600, 300] } } }, catalog)).scene.tiles.walls;
    check('the walls: another tile, its own size (the file\'s format goes), one wall\'s point as chosen, the others\' and the rest as the scene has them', w.product === 'paradyz-authority-graphite' && w.size === undefined && w.offset.w2.join() === '600,300' && w.offset.w1.join() === '250,1200' && w.grout === b5.scene.tiles?.walls?.grout);
  }

  /* --- use case: the rooms as the repo has them: nothing to say --- */
  for (const id of ['room_356', 'bathroom_5', 'bathroom_7', 'bedroom_6', 'wardrobe_3', 'wardrobe_4', 'wardrobe_8']) {
    const files = await filesOf(id);
    check(`${id}: its files pass the checks; no choice, the same files`, $.finishChecks(files, catalog).every(c => c.items.length === 0) && JSON.stringify($.finishOf(files, {}, catalog)) === JSON.stringify(files));
  }

  /* --- use case: Export (Finish): what a finish changes, as the repo writes it: nothing chosen, nothing; the metal, its scene and cabinets (a tap); a floor's tile, its scene only --- */
  {
    const files = await filesOf('bathroom_5');
    check('nothing chosen: nothing to export', $.exportsOf('bathroom_5', files, $.finishOf(files, {}, catalog)).length === 0);
    const both = $.exportsOf('bathroom_5', files, $.finishOf(files, { metal: 'brass' }, catalog));
    check('in brass: its scene and its cabinets (the basin\'s tap), as files of room/', both.map(e => e.file).join() === 'bathroom_5.scene.json,bathroom_5.cabinets.json'
      && JSON.parse(both[0].text).metal === 'brass' && JSON.parse(both[1].text).settings.appliances.basinTap.chosen.metal === 'brass');
    const floor = $.exportsOf('bathroom_5', files, $.finishOf(files, { floor: { grout: '#808080' } }, catalog));
    check('a grout chosen: its scene only', floor.length === 1 && floor[0].file === 'bathroom_5.scene.json' && floor[0].text.includes('"grout": "#808080"'));
  }

  /* --- use case: the floor's patterns Finish offers --- */
  check('the patterns Finish offers: grid, half, third, quarter', API.PATTERNS.join() === 'grid,half,third,quarter');

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
