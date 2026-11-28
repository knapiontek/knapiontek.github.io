// @ts-check
// test/room/docs.js: room/docs.js by use cases, as the Documents of a furnished room use it, on the kitchen (room_356: its
// cabinets' and its docs' files): the sheets; the estimate's quantities from the model (the fittings, the counts, the cut
// list's m² and banding) and its total; the cut list's blocks and labels; the placeholders filled from the model, the library
// and the file; the notes. Every function in one.

import * as module from '../../room/docs.js';
import { cabinetsOf } from '../../room/cabinets.js';
import { evaluator } from '../../core/sheet.js';
import { openCatalog } from '../../library/catalog.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(module);
  const catalog = await openCatalog(), json = async (/** @type {string} */ f) => (await fetch(new URL('../../room/' + f, import.meta.url))).json();
  const file = await json('room_356.cabinets.json'), docs = await json('room_356.docs.json'), cabinets = cabinetsOf(file, catalog);

  /* --- use case: a room's sheets from its files --- */
  const sheets = await $.roomSheets({ id: 'room_356' }, catalog);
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
  check('the total gross: the furniture, the appliances, the reserve (36140.84)', Math.abs(v(E, 7, grand) - 36140.84) < 0.005);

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

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
