// @ts-check
// test/app/finish.js: app/finish.js by use cases, as the panel's Finish uses it: every room's scene written back as the repo
// has it; nothing chosen, nothing to export; a metal and a board chosen, the files that change; the panel's rows of the
// kitchen and of a bathroom. Every function in one.

import * as API from '../../app/finish.js';
import { openCatalog } from '../../library/catalog.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  const catalog = await openCatalog();
  const text = async (/** @type {string} */ path) => (await fetch(new URL(`../../room/${path}`, import.meta.url))).text();
  const filesOf = async (/** @type {string} */ id) => ({ scene: JSON.parse(await text(`${id}.scene.json`)), cabinets: JSON.parse(await text(`${id}.cabinets.json`)) });
  const ROOMS = ['room_356', 'bathroom_7', 'wardrobe_3', 'wardrobe_4', 'bathroom_5', 'bedroom_6', 'wardrobe_8'];

  /* --- use case: a scene as its text: the repo's, byte for byte --- */
  for (const id of ROOMS) check(`${id}: its scene written as the files are`, $.sceneText(JSON.parse(await text(`${id}.scene.json`))) === await text(`${id}.scene.json`));

  /* --- use case: Export: nothing chosen, nothing; the metal, its scene and cabinets (a tap); a floor's tile, its scene only --- */
  {
    const { finishOf } = await import('../../room/finish.js');
    const files = await filesOf('bathroom_5');
    check('nothing chosen: nothing to export', $.exportsOf('bathroom_5', files, finishOf(files, {}, catalog)).length === 0);
    const both = $.exportsOf('bathroom_5', files, finishOf(files, { metal: 'brass' }, catalog));
    check('in brass: its scene and its cabinets (the basin\'s tap), as files of room/', both.map(e => e.file).join() === 'bathroom_5.scene.json,bathroom_5.cabinets.json'
      && JSON.parse(both[0].text).metal === 'brass' && both[1].text.includes('hansgrohe-tecturis-e-110-73010140'));
    const floor = $.exportsOf('bathroom_5', files, finishOf(files, { floor: { grout: '#000000' } }, catalog));
    check('a grout chosen: its scene only', floor.length === 1 && floor[0].file === 'bathroom_5.scene.json' && floor[0].text.includes('"grout": "#000000"'));
  }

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
