// @ts-check
// test/app/view2d.js: app/view2d.js by use cases, as app.js uses it: the house's plan, a sheet a floor (its walls cut, its stair,
// its openings labelled, its inner doors open, its rooms, the furniture seen, its dimensions); under the roof its clear heights,
// its windows; a detail's footprint. Every function in one.

import * as API from '../../app/view2d.js';
import { openCatalog } from '../../library/catalog.js';
import { assembleHouse } from '../../house/assembly.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  const catalog = await openCatalog(), { hierarchy } = await assembleHouse(catalog), H = /** @type {any} */ (hierarchy);
  const settings = { cut: { groundFloor: 1500, firstFloor: 800 }, clearHeights: [1400, 2200], note: 'Garden at the top.' };
  const count = (/** @type {string} */ s, /** @type {RegExp} */ re) => (s.match(re) || []).length;

  /* --- use case: the house: a sheet a floor, the cut heights in the note --- */
  const { svg: house, note } = $.planOf(H, catalog, settings);
  {
    check('the house: two sheets, each titled with its cut', count(house, /translate\(/g) === 2 && house.includes('Ground floor · cut 1500 mm') && house.includes('cut 800 mm'));
    check('the note: the cuts and the settings\' note', note.includes('1500 mm') && note.endsWith('Garden at the top.'));
  }
  const [ground, attic] = house.split('<g transform="translate(').slice(1);

  /* --- use case: the ground floor: its walls cut (the EPS hatched), its stair, openings, doors, rooms, furniture, dimensions --- */
  {
    check('the walls cut in their plan colour, the EPS hatched', ground.includes(`fill="${catalog.material('block').plan}"`) && ground.includes('url(#hatch-'));
    check('the stair: its treads outlined, full under the cut, dashed over it', count(ground, /<rect[^>]*fill="none" stroke="#5f6a66"/g) > 5 && count(ground, /<rect[^>]*fill="none" stroke="#8a8d88"/g) > 0);
    check('the terrace window labelled 6000/2400, the outer doors and windows too', ground.includes('>6000<') && ground.includes('>2400<') && count(ground, /<circle/g) >= 8);
    check('the inner doors open: their swing', count(ground, /<path d="M [^"]* A /g) >= 4);
    check('the rooms: number, name, area', ['Vestibule', 'Garage', 'Bathroom', 'Room'].every(n => ground.includes(`>${n}<`)) && ground.includes(' m²'));
    check('the furniture seen: the kitchen\'s carcasses, worktop, sink', count(ground, /fill="#fbfaf7"/g) >= 10);
    check('the dimensions: the house\'s 9100 and 13200, the openings\' along the sides', ground.includes('>9100<') && ground.includes('>13200<') && ground.includes('>1550<'));
    check('no clear heights on the ground floor', !ground.includes('>1400<'));
  }

  /* --- use case: the attic: the clear heights under the roof on both slopes, its windows dashed --- */
  {
    check('under the roof: 1400 and 2200 on both slopes', count(attic, />1400</g) === 2 && count(attic, />2200<\/text>/g) >= 2);
    check('the roof windows: dashed', attic.includes('stroke="#3a6f8f"'));
  }

  /* --- use case: a detail's footprint: a box's corners, a round form's rim, placed and turned --- */
  {
    const f = $.footprint({ form: 'box', box: [0, 100, 0, 50, 0, 10], material: 'x' }, { at: [1000, 2000, 0], turn: 0 });
    check('a box: its rectangle on the plan, its heights', f?.poly.length === 4 && f.bottom === 0 && f.top === 10 && Math.min(...f.poly.map(p => p[0])) === -2050);
    const c = $.footprint({ form: 'cylinder', radius: [50, 50], length: 20, at: [0, 0, 10], axis: [0, 0, 1], material: 'x' }, { at: [0, 0, 0], turn: 0 });
    check('a cylinder standing: a circle of its radius', !!c && Math.abs(Math.max(...c.poly.map(p => p[0])) - 50) < 1e-6 && c.top === 20);
  }

  check('every function in a use case', missing().length === 0);
}
