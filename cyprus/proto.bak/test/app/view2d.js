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
  const settings = { cut: { ground: 1500, upper: 800 }, clearHeights: [1400, 2200], note: 'Garden at the top.' };
  const count = (/** @type {string} */ s, /** @type {RegExp} */ re) => (s.match(re) || []).length;

  /* --- use case: the house: a sheet a floor, the cut heights in the note --- */
  const { svg: house, note } = $.planOf(H, catalog, settings);
  {
    check('the house: two sheets, each titled with its cut', count(house, /translate\(/g) === 2 && house.includes('Ground · cut 1500 mm') && house.includes('Upper · cut 800 mm') && house.includes('cut 800 mm'));
    check('the note: the cuts and the settings\' note', note.includes('1500 mm') && note.endsWith('Garden at the top.'));
  }
  const [ground, upper] = house.split('<g transform="translate(').slice(1);

  /* --- use case: Ground: its walls cut (the EPS hatched), its stair, openings, doors, rooms, furniture, dimensions --- */
  {
    check('the walls cut in their plan colour, the EPS hatched', ground.includes(`fill="${catalog.material('block').plan}"`) && ground.includes('url(#hatch-'));
    check('the stair: its treads outlined, full under the cut, dashed over it', count(ground, /<rect[^>]*fill="none" stroke="#5f6a66"/g) > 5 && count(ground, /<rect[^>]*fill="none" stroke="#8a8d88"/g) > 0);
    check('the terrace window labelled 6000/2400, the outer doors and windows too', ground.includes('>6000<') && ground.includes('>2400<') && count(ground, /<circle/g) >= 8);
    check('the inner doors open: their swing', count(ground, /<path d="M [^"]* A /g) >= 4);
    /* a swing turns round its hinge: of the two centres an arc from the free edge to the open one may have, the one its sweep
       picks is at the open leaf (the other a leaf's width away) */
    const swings = [...house.matchAll(/<polygon points="([^"]*)" fill="#fff"[^>]*\/><path d="M ([-\d.]+),([-\d.]+) A ([\d.]+) [\d.]+ 0 0 ([01]) ([-\d.]+),([-\d.]+)"/g)].map(m => {
      const leaf = m[1].trim().split(/\s+/).map(p => p.split(',').map(Number)), [x0, y0, r, s, x1, y1] = [2, 3, 4, 5, 6, 7].map(i => Number(m[i]));
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), k = Math.sqrt(Math.max(0, r * r - L * L / 4)) * (s ? 1 : -1);
      const c = [(x0 + x1) / 2 - dy / L * k, (y0 + y1) / 2 + dx / L * k], o = [(x0 + x1) / 2 + dy / L * k, (y0 + y1) / 2 - dx / L * k];
      const near = (/** @type {number[]} */ p) => Math.min(...leaf.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])));
      return near(c) < near(o);
    });
    check('every door\'s swing round its hinge, toward the side it opens to (' + swings.length + ' doors)', swings.length >= 8 && swings.every(Boolean));
    check('the rooms: number, name, area', ['Vestibule', 'Garage', 'Bathroom', 'Room'].every(n => ground.includes(`>${n}<`)) && ground.includes(' m²'));
    check('the furniture seen: the kitchen\'s carcasses, worktop, sink', count(ground, /fill="#fbfaf7"/g) >= 10);
    check('the dimensions: the house\'s 9100 and 13200, the openings\' along the sides', ground.includes('>9100<') && ground.includes('>13200<') && ground.includes('>1550<'));
    check('no clear heights on Ground', !ground.includes('>1400<'));
  }

  /* --- use case: Upper: the clear heights under the roof on both slopes, its windows dashed --- */
  {
    check('under the roof: 1400 and 2200 on both slopes', count(upper, />1400</g) === 2 && count(upper, />2200<\/text>/g) >= 2);
    check('the roof windows: dashed', upper.includes('stroke="#3a6f8f"'));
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
