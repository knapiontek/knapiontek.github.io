// ts/case/core/sheet.ts: the use cases of core/sheet, as the Documents use it: a column's
// letters for a formula's places (the cut list's m² in G, the Estimate's 27th column AA), a
// number as the page shows it (en-GB, its column's digits, a percentage, a count not counted).
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/sheet.ts > ts/case/core/sheet.out

import { sheets as implemented } from '../../src/core/sheet';
import { covered, show, story, told } from '../../show';

console.log('core/sheet');

const sheets = covered(implemented);

story('A column\'s letters: a formula\'s places', () => {
  // prototype: core/sheet.js:31 (letter)
  show('the first, the m² of the cut list, the last of one letter', [0, 6, 25].map(sheets.letter),
    ['A', 'G', 'Z']);
  show('then two letters', [26, 27, 51, 52].map(sheets.letter), ['AA', 'AB', 'AZ', 'BA']);
});

story('A number as the page shows it', () => {
  // prototype: core/sheet.js:80 (shown)
  show('a column\'s digits: money to 0.01, grouped', sheets.shown(6136.05, 2), '6,136.05');
  show('no digits given: up to three', [sheets.shown(8.522298), sheets.shown(31)],
    ['8.522', '31']);
  show('a percentage, to 0.1', [sheets.shown(0.15, undefined, true),
    sheets.shown(0.055, 2, true)], ['15%', '5.5%']);
  show('a value not counted (a source the room has not): a dash', sheets.shown(Number.NaN), '–');
});

told();
