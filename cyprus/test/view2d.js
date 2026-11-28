// @ts-check
// test/view2d.js: view2d.js by use cases, as index.js uses it: the house's plan (a sheet a floor); a floor's (its walls cut, its
// openings labelled, its inner doors open, its rooms, its dimensions); under the roof its clear heights and its windows; a
// room's (what stands in it seen); a layer off not drawn. Every function in one.

import * as API from '../view2d.js';
import { openCatalog } from '../library/catalog.js';
import { assembleHouse } from '../house/assembly.js';
import { uses } from './uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  const catalog = await openCatalog(), { hierarchy } = await assembleHouse(catalog), H = /** @type {any} */ (hierarchy);
  const materials = Object.fromEntries(catalog.materials().map(k => [k, catalog.material(k)]));
  const settings = { cut: { groundFloor: 1500, firstFloor: 800 }, clearHeights: [1400, 2200], note: 'Garden at the top.' };
  const count = (/** @type {string} */ s, /** @type {RegExp} */ re) => (s.match(re) || []).length;

  /* --- use case: the house: a sheet a floor, the cut heights in the note --- */
  {
    const { svg, note } = $.planOf(H, {}, materials, settings);
    check('the house: two sheets, each titled with its cut', count(svg, /translate\(/g) === 2 && svg.includes('cut 1500 mm') && svg.includes('cut 800 mm'));
    check('the note: the cuts and the settings\' note', note.includes('1500 mm') && note.endsWith('Garden at the top.'));
  }

  /* --- use case: the ground floor: its walls cut (blocks, the EPS hatched), its openings, its doors, its rooms --- */
  {
    const { svg } = $.planOf(H, { floor: 'groundFloor' }, materials, settings);
    check('the walls cut in their plan colour, the EPS hatched', svg.includes(`fill="${materials.block.plan}"`) && svg.includes('url(#hatch-'));
    check('the terrace window labelled 6000/2400, the outer doors and windows too', svg.includes('>6000<') && svg.includes('>2400<') && count(svg, /<circle/g) >= 8);
    check('the inner doors open: their swing', count(svg, /<path d="M [^"]* A /g) >= 4);
    check('the rooms: number, name, area', ['Vestibule', 'Garage', 'Bathroom'].every(n => svg.includes(`>${n}<`)) && svg.includes(' m²'));
    check('the dimensions: the house\'s 9100 and 15200', svg.includes('>9100<') && svg.includes('>15200<'));
    check('no clear heights on the ground floor', !svg.includes('>1400<'));
  }

  /* --- use case: the attic: the clear heights under the roof, its windows dashed --- */
  {
    const { svg } = $.planOf(H, { floor: 'firstFloor' }, materials, settings);
    check('under the roof: 1400 and 2200 on both slopes', count(svg, />1400</g) === 2 && count(svg, />2200<\/text>/g) >= 2);
    check('the roof windows: dashed, the colour of glass', svg.includes('stroke="#6f97ad"'));
  }

  /* --- use case: a room: what stands in it seen, its sizes; a layer off not drawn --- */
  {
    const room = $.planOf(H, { floor: 'groundFloor', room: 'room_356' }, materials, settings).svg;
    check('the kitchen: its title, the furniture seen, its overall sizes', room.includes('356 Room') && count(room, /fill="#fbfaf7"/g) >= 3 && room.includes('rotate(-90'));
    const off = $.planOf(H, { floor: 'groundFloor', room: 'room_356', on: k => k !== 'carcasses' && k !== 'boards' }, materials, settings).svg;
    check('the carcasses off: fewer things seen', count(off, /fill="#fbfaf7"/g) < count(room, /fill="#fbfaf7"/g));
    const siteOff = $.planOf(H, { floor: 'groundFloor', room: 'room_356', on: k => k !== 'site' }, materials, settings).svg;
    check('the site off (a room\'s and a group\'s layer, held from the site): the furniture still seen', count(siteOff, /fill="#fbfaf7"/g) === count(room, /fill="#fbfaf7"/g));
  }

  check('every function in a use case', missing().length === 0);
}
