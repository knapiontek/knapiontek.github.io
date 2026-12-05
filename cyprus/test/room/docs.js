// @ts-check
// test/room/docs.js: room/docs.js by use cases, as the Documents of a furnished room use it, on the kitchen (room_356: its
// cabinets as assembled, its docs' file): the sheets; the estimate's quantities from the model (the fittings, the counts, the cut
// list's m² and banding) and its total; the cut list's blocks and labels; the placeholders filled from the model, the library
// and the file; the notes. Every function in one.

import * as module from '../../room/docs.js';
import { cabinetsOf } from '../../room/cabinets.js';
import { evaluator } from '../../core/sheet.js';
import { openCatalog } from '../../library/catalog.js';
import { assembleHouse } from '../../house/assembly.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(module);
  const catalog = await openCatalog(), json = async (/** @type {string} */ f) => (await fetch(new URL('../../room/' + f, import.meta.url))).json();
  const { laid, rooms } = await assembleHouse(catalog);
  const file = await json('room_356.cabinets.json'), docs = await json('room_356.docs.json'), cabinets = cabinetsOf(file, catalog);

  /* --- use case: a room's sheets from the room as assembled (its cabinets built once) and its docs file --- */
  check('the kitchen as assembled: its cabinets file as the repo has it, its cabinets built from it', JSON.stringify(rooms.room_356.files.cabinets) === JSON.stringify(file)
    && JSON.stringify(rooms.room_356.cabinets?.pieces) === JSON.stringify(cabinets.pieces));
  const sheets = await $.roomSheets({ id: 'room_356' }, catalog, rooms.room_356);
  check('the kitchen\'s sheets: Estimate, Cut list, Notes (what is built: the hierarchy\'s, in Elements)', sheets.map(s => s.name).join() === 'Estimate,Cut list,Notes');
  const { sheets: S, fill } = $.docsOf({ cabinets, file, docs, catalog }), [E, C, N] = S, v = evaluator({ sheets: S });
  check('the same from the model handed in', JSON.stringify(S) === JSON.stringify(sheets));

  /* --- use case: the estimate: a quantity from the model, the library's price, the value --- */
  const item = (/** @type {string} */ name) => /** @type {number} */ (E.rows?.findIndex(r => r.cells[1] === name)) + 1;
  check('hinges and bumpers: the fittings placed (29 each), at the library\'s price', v(E, 4, item('Blum hinge with mounting plate')) === 29 && v(E, 4, item('Blum bumper')) === 29 && E.rows?.[item('Blum hinge with mounting plate') - 1].cells[6].v === 16.73);
  check('legs 40, their plinth clips half; shelf pins a pack (64), handles in pairs (12)', v(E, 4, item('Häfele AXILO legs')) === 40 && v(E, 4, item('Häfele plinth clip')) === 20 && v(E, 4, item('Shelf pins')) === 1 && v(E, 4, item('IKEA ENERYDA handle')) === 12);
  const fronts = E.rows?.[item('Shaker fronts') - 1].cells[4];
  check('the fronts: the cut list\'s m² (its cell, live in the XLSX), 8.347', fronts.f === "'Cut list'!$G$26" && Math.abs(v(E, 4, item('Shaker fronts')) - 8.34735) < 1e-9);
  check('the carcass board: the sheets to buy, the m² with the waste over a sheet, up (7)', /^ROUNDUP\('Cut list'!\$G\$95\*\(1\+\$C\$3\)\/\$C\$4,0\)$/.test(E.rows?.[item('Carcass board') - 1].cells[4].f) && v(E, 4, item('Carcass board')) === 7);
  const grand = /** @type {number} */ (E.rows?.findIndex(r => r.kind === 'grand')) + 1;
  check('the total gross: the furniture, the appliances, the reserve (36140.84; the casing 12 lower, on the tiles)', Math.abs(v(E, 7, grand) - 36140.84) < 0.005);

  /* --- use case: the cut list: a block a board, the parts as the order form has them --- */
  const label = (/** @type {string} */ l) => C.rows?.find(r => r.cells[0] === l)?.cells || [];
  check('a part: its label, its sizes the longer first, its finished edges along each, its quantity, where it goes', label('KO-30').slice(1, 6).join() === 'Side,720,1,550,0' && label('KO-30')[11].startsWith('K11'));
  check('the worktop: its cut-outs from its left and its back (the hob\'s, the sink\'s), one line each', label('BL-01')[10] === 'CH 560×490 @ 179x54\nCS 680×420 @ 1555x110');
  check('a block\'s sums: the fronts 8.347 m², 24 pieces', Math.abs(v(C, 6, 26) - 8.34735) < 1e-9 && v(C, 7, 26) === 24);
  const rows = $.cutList(cabinets.pieces.filter(P => P.carcass === 'K23' && P.id === 'side'));
  check('cutList: K23\'s two sides (left, right; drilled otherwise) one row of 2, nothing to cut out', rows.length === 1 && rows[0].qty === 2 && rows[0].drillings.length === 0 && rows[0].key === $.cutKey(rows[0]));

  /* --- use case: the placeholders, filled from the model, the library and the file --- */
  check('a board\'s name and thickness; the fittings; the counts; a setting', fill('{m:carcass}') === 'Egger U708 ST9 Light Grey chipboard 18' && fill('{nodes:hinge}') === '29' && fill('{n:carcasses}') === '16' && fill('{s:carcass.depth}') === '550');
  check('an item in its carcass: the oven\'s space in K25, its fit; a front\'s size', fill('{i:K25/oven.space}') === '591' && fill('{i:K25/oven.fit.fasciaH1}') === '1265' && fill('{i:K27/fridge.frontHeight}') !== '…');
  check('the makers\': an appliance\'s ({a:sink.cutout.width}), a fitting\'s ({h:hinge.cup.diameter}); an expression', fill('{a:sink.cutout.width}') === '680' && fill('{h:hinge.cup.diameter}') === '35' && fill('{=<k:K25.innerWidth> - 4}') === '560');
  check('the file\'s values, a note\'s number, a formula of the file', fill('{v:sheet.length}') === '2800' && fill('{note:oven}') === '1' && fill('{f:ovenOnShelfAbove}') === '4');
  check('no placeholder left unfilled in any sheet', S.every(s => (s.rows || []).every(r => r.cells.every(c => !/…|undefined|NaN/.test(typeof c === 'string' ? c : c?.text ?? '')))));

  /* --- use case: the notes, numbered, their documents --- */
  check('the notes: lettered sections, numbered notes, an appliance\'s documents after it', N.rows?.[4].cells[0] === 'A. APPLIANCES – SIZES AND FIT IN THE CARCASSES (mm; width × height × depth)' && N.rows?.[5].cells[0] === '1' && N.rows?.[5].cells[2].links.length > 0);

  /* --- use case: every furnished room's documents, from its files and the tiles as laid (beside the tree) --- */
  {
    const ids = ['bathroom_5', 'bathroom_7', 'bedroom_6', 'wardrobe_3', 'wardrobe_4', 'wardrobe_8'];
    const books = await Promise.all(ids.map(id => $.roomSheets({ id }, catalog, rooms[id], laid)));
    let none = ''; try { await $.roomSheets({ id: 'bedroom_6' }, catalog, { files: { scene: { format: 'scene', version: 1 } }, cabinets: null }); } catch (e) { none = String(e); }
    check('a room without cabinets: no sheets, said', none.includes('no cabinets file'));
    check('the other furnished rooms: their sheets, every placeholder filled, every quantity a number', books.every(S => S.map(s => s.name).join() === 'Estimate,Cut list,Notes'
      && S.every(s => (s.rows || []).every(r => r.cells.every(c => !/…|undefined|NaN/.test(typeof c === 'string' ? c : c?.text ?? '')))))
      && books.every(S => { const v = evaluator({ sheets: S }); return (S[0].rows || []).every((r, i) => typeof r.cells[0] !== 'number' || Number.isFinite(v(S[0], 4, i + 1))); }));
    const [B5] = books, v5 = evaluator({ sheets: B5 }), walls = laid.find(l => l.room === 'bathroom_5' && l.where === 'walls')?.count;
    const row = /** @type {number} */ (B5[0].rows?.findIndex(r => String(r.cells[3]).startsWith('the walls and the casing'))) + 1;
    check('bathroom 5: its wall tiles as laid (' + walls?.area + ' m², ' + walls?.tiles + ' tiles) and a reserve of 10 %', !!walls && v5(B5[0], 4, row) === Math.ceil(walls.area * 1.1 * 100 - 1e-9) / 100
      && String(B5[0].rows?.[row - 1].cells[3]).includes(walls.tiles + ' tiles laid'));
    const W3 = books[3], v3 = evaluator({ sheets: W3 }), runners = (/** @type {number} */ L) => v3(W3[0], 4, /** @type {number} */ (W3[0].rows?.findIndex(r => String(r.cells[2]).startsWith('PK-PRO-H45-' + L))) + 1);
    check('wardrobe 3: its drawers on GTV H45 PRO runners, 8 sets of 250 and 8 of 350', runners(250) === 8 && runners(350) === 8);
  }

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
