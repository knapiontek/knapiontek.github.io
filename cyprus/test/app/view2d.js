// @ts-check
// test/app/view2d.js: app/view2d.js by use cases, as app.js uses it: the house's plan (a sheet a floor); a floor's (its walls cut,
// its stair, its openings labelled, its inner doors open, its rooms, its dimensions); under the roof its clear heights, its
// windows; a room cut out of the house (the walls round it, its furniture seen); a detail's footprint. Every function in one.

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
  {
    const { svg, note } = $.planOf(H, {}, catalog, settings);
    check('the house: two sheets, each titled with its cut', count(svg, /translate\(/g) === 2 && svg.includes('Ground floor · cut 1500 mm') && svg.includes('cut 800 mm'));
    check('the note: the cuts and the settings\' note', note.includes('1500 mm') && note.endsWith('Garden at the top.'));
  }

  /* --- use case: the ground floor: its walls cut (the EPS hatched), its stair, openings, doors, rooms, dimensions --- */
  {
    const { svg } = $.planOf(H, { floor: 'groundFloor' }, catalog, settings);
    check('the walls cut in their plan colour, the EPS hatched', svg.includes(`fill="${catalog.material('block').plan}"`) && svg.includes('url(#hatch-'));
    check('the stair: its treads outlined, full under the cut, dashed over it', count(svg, /<rect[^>]*fill="none" stroke="#5f6a66"/g) > 5 && count(svg, /<rect[^>]*fill="none" stroke="#8a8d88"/g) > 0);
    check('the terrace window labelled 6000/2400, the outer doors and windows too', svg.includes('>6000<') && svg.includes('>2400<') && count(svg, /<circle/g) >= 8);
    check('the inner doors open: their swing', count(svg, /<path d="M [^"]* A /g) >= 4);
    check('the rooms: number, name, area', ['Vestibule', 'Garage', 'Bathroom'].every(n => svg.includes(`>${n}<`)) && svg.includes(' m²'));
    check('the dimensions: the house\'s 9100 and 13200, the openings\' along the sides', svg.includes('>9100<') && svg.includes('>13200<') && svg.includes('>1550<'));
    check('no clear heights on the ground floor', !svg.includes('>1400<'));
  }

  /* --- use case: the attic: the clear heights under the roof on both slopes, its windows dashed --- */
  {
    const { svg } = $.planOf(H, { floor: 'firstFloor' }, catalog, settings);
    check('under the roof: 1400 and 2200 on both slopes', count(svg, />1400</g) === 2 && count(svg, />2200<\/text>/g) >= 2);
    check('the roof windows: dashed', svg.includes('stroke="#3a6f8f"'));
  }

  /* --- use case: a room: cut out of the house, its furniture seen, its sizes --- */
  {
    const { svg } = $.planOf(H, { floor: 'groundFloor', room: 'room_356' }, catalog, settings);
    check('the kitchen: one sheet, the walls round it, no other room', count(svg, /translate\(/g) === 1 && svg.includes('>Room<') && !svg.includes('>Garage<'));
    check('its furniture seen: the carcasses, the worktop, the sink\'s details', count(svg, /fill="#fbfaf7"/g) >= 10);
    check('its overall sizes, under and left', count(svg, /rotate\(-90/g) === 1);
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
