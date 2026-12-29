// @ts-check
// test/app/finish.js: app/finish.js by use cases, as the panel's Finish uses it: the panel's rows of the kitchen and of a
// bathroom (Export and the origin fitted: room/finish.js). Every function in one.

import * as API from '../../app/finish.js';
import { openCatalog } from '../../library/catalog.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  const catalog = await openCatalog();
  const text = async (/** @type {string} */ path) => (await fetch(new URL(`../../room/${path}`, import.meta.url))).text();
  const filesOf = async (/** @type {string} */ id) => ({ scene: JSON.parse(await text(`${id}.scene.json`)), cabinets: JSON.parse(await text(`${id}.cabinets.json`)) });
  const kitchen = await filesOf('room_356'), files0 = () => kitchen;

  /* --- use case: the panel's rows: the kitchen (its metal, the boards with stand-ins, its floor); a choice shown in them --- */
  {
    /** @type {import('../../types.js').Laid[]} the kitchen's floor as laid: one surface */
    const laid = [{ room: 'room_356', where: 'floor', tiles: files0().scene.tiles.floor, count: { area: 0, tiles: 0, whole: 0, cut: 0 }, surfaces: [{ id: 'f', name: 'Floor', offset: [9775, 7910], cuts: { x0: 120, x1: 340, y0: 80, y1: 560 } }] }];
    const files = await filesOf('room_356'), rows = $.panelOf(files, {}, catalog, laid);
    const floor = rows.tiles.find(t => t.k === 'floor');
    check('the kitchen: brass of the metals; its floor\'s tile (no wall tiles), the patterns and ways, the joint (the product\'s); its surface, its point and cuts as laid', rows.metal === 'brass' && rows.metals.length === 3 && rows.tiles.length === 1 && floor?.product === 'paradyz-authority-graphite'
      && floor.products.length === 3 && floor.patterns.includes('half') && floor.dirs.join() === 'x,y' && floor.joint === 2 && floor.surfaces[0].name === 'Floor' && floor.surfaces[0].offset.join() === '9775,7910' && floor.surfaces[0].cuts.x0 === 120);
    const carcass = rows.boards.find(b => b.from === 'egger-u708-st9-18');
    check('its carcass board: its uses in words, its stand-ins by code and decor', carcass?.uses === 'Carcass' && carcass.options.some(o => o.name === 'H1199 ST12 Black-Brown Thermo Oak'));
    check('a board with no stand-in (the shaker fronts): not a row', !rows.boards.some(b => b.from === 'shaker-english-navy-18'));
    const chosen = $.panelOf(files, { metal: 'nickel', boards: { 'egger-u708-st9-18': 'egger-h1199-st12' } }, catalog, laid);
    check('a choice shown: the metal, the board; the checks: the brass handles and tap', chosen.metal === 'nickel' && chosen.boards.find(b => b.from === 'egger-u708-st9-18')?.value === 'egger-h1199-st12'
      && chosen.checks.length === 1 && chosen.checks[0].items.length === 2);
  }

  /* --- use case: a bathroom: its floor's tiles and its walls', each its own rows; a wall grout and joint chosen --- */
  {
    const files = await filesOf('bathroom_5'), rows = $.panelOf(files, { walls: { grout: '#000000', joint: 3 } }, catalog, []);
    check('bathroom 5: Floor tiles, Wall tiles; the walls\' grout and joint as chosen, the floor\'s grout as the file; no surfaces laid given, none', rows.tiles.map(t => t.name).join() === 'Floor tiles,Wall tiles'
      && rows.tiles[1].grout === '#000000' && rows.tiles[1].joint === 3 && rows.tiles[0].grout === files.scene.tiles.floor.grout && rows.tiles.every(t => t.surfaces.length === 0));
  }

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
