// @ts-check
// test/app/cabinet.js: app/cabinet.js by use cases, as the Cabinet mode uses it: every room's cabinets file into the tables
// and back, the same file and the same text; the kitchen drawn, a part in words; a row the tables cannot read, a component
// the cabinets skip, both flagged; the materials' table. Every function in one.

import * as API from '../../app/cabinet.js';
import { openCatalog } from '../../library/catalog.js';
import { cabinetsText, readCabinets } from '../../room/cabinets.js';
import { words } from '../../core/ui.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  const catalog = await openCatalog();
  const ROOMS = ['room_356', 'bathroom_7', 'wardrobe_3', 'wardrobe_4', 'bathroom_5', 'bedroom_6', 'wardrobe_8'];
  const read = async (/** @type {string} */ id) => (await fetch(new URL(`../../room/${id}.cabinets.json`, import.meta.url))).text();

  /* --- use case: a room's file into the tables, and back: the same file, the same text (Export) --- */
  for (const id of ROOMS) {
    const text = await read(id), file = await readCabinets(id), rows = $.rowsOf(file);   // as the editor reads it: frozen
    const back = $.fileOf(file, rows);
    check(`${id}: the tables give the file back`, JSON.stringify(back.file) === JSON.stringify(file) && back.warnings.length === 0);
    check(`${id}: written as the files are`, cabinetsText(back.file) === text);
  }

  /* --- use case: the kitchen drawn: every part of the cabinets, nothing wrong; a part in words --- */
  const kitchen = await readCabinets('room_356'), rows = $.rowsOf(kitchen);
  {
    const D = $.designOf(kitchen, rows, catalog);
    check('the kitchen: drawn, nothing wrong', D.svg.startsWith('<svg') && D.warnings.length === 0 && D.flags.components.every(f => f === ''));
    check('its parts: one a component', (D.svg.match(/class="item"/g) || []).length === kitchen.components.length);
    const said = $.describe({ g: '1', c: '4', s: '1', k: 'K11', type: 'drawer', tags: 'sink bins', w: '800', h: '720', fw: '794', fh: '717', gaps: '3:3:3:0', note: 'bins' });
    check('a part in words: place, carcass, type and tags, module, front, gaps, note', said === 'G1[4] · K11 · drawer, sink, bins · 800 × 720 · front 794 × 717 · gaps 3:3:3:0 · bins');
    check('a key in words (core/ui.js)', words('endPanel') === 'end panel' && words('frontPanel') === 'front panel');
  }

  /* --- use case: the designer's mistakes: a row the tables cannot read, a component the cabinets skip; empty rows left out --- */
  {
    const bad = { ...rows, components: rows.components.map((r, i) => (i === 0 ? { ...r, height: 'x' } : i === 1 ? { ...r, group: '9' } : r)) };
    const D = $.designOf(kitchen, bad, catalog);
    check('a height not a number: its row invalid, said', D.flags.components[0] === 'invalid' && D.warnings.some(w => w.startsWith('Components, row 1')));
    check('a group the file has not: skipped by the cabinets, its row invalid', D.flags.components[1] === 'invalid' && D.warnings.some(w => w.includes('no group 9')));
    const empty = { id: 0, group: '', column: '', span: '', type: '', tags: '', carcass: '', height: '', handle: '', hinge: '', gapLeft: '', gapRight: '', gapTop: '', gapBottom: '', note: '' };
    check('an empty row: left out, flagged empty', $.EMPTY.components(empty) && $.fileOf(kitchen, { ...rows, components: [...rows.components, empty] }).flags.components.at(-1) === 'empty');
    check('nothing to draw: no drawing', $.elevationOf({ layout: [], fronts: [], groups: [], problems: [], pieces: [], counts: {} }, kitchen, catalog) === '');
  }

  /* --- use case: the materials' table: each use its product, size, colour, lacquer; the thickest first --- */
  {
    const M = $.materialsOf(kitchen, catalog);
    check('the materials: every use, the fronts lacquered, the worktop 38 first', M.length === Object.keys(kitchen.materials).length && M[0].size.endsWith('38') && M.some(m => m.use === 'cabinet' && m.lacquered && m.color === '#3a4868'));
  }

  check('every function in a use case', missing().length === 0);
}
