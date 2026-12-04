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

  /* --- use case: the panel's rows: the kitchen (its metal, the boards with stand-ins, its floor); a choice shown in them --- */
  {
    const files = await filesOf('room_356'), rows = $.panelOf(files, {}, catalog);
    check('the kitchen: brass of the metals; its floor\'s tile, the patterns and ways', rows.metal === 'brass' && rows.metals.length === 3 && rows.floor?.product === 'paradyz-authority-graphite'
      && rows.floor.products.length === 3 && rows.floor.patterns.includes('half') && rows.floor.dirs.join() === 'x,y');
    const carcass = rows.boards.find(b => b.from === 'egger-u708-st9-18');
    check('its carcass board: its uses in words, its stand-ins by code and decor', carcass?.uses === 'Carcass' && carcass.options.some(o => o.name === 'H1199 ST12 Black-Brown Thermo Oak'));
    check('a board with no stand-in (the shaker fronts): not a row', !rows.boards.some(b => b.from === 'shaker-english-navy-18'));
    const chosen = $.panelOf(files, { metal: 'nickel', boards: { 'egger-u708-st9-18': 'egger-h1199-st12' } }, catalog);
    check('a choice shown: the metal, the board; the checks: the brass handles and tap', chosen.metal === 'nickel' && chosen.boards.find(b => b.from === 'egger-u708-st9-18')?.value === 'egger-h1199-st12'
      && chosen.checks.length === 1 && chosen.checks[0].items.length === 2);
  }

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
