// @ts-check
// test/core/plan.js: core/plan.js by use cases, as a view draws a plan in its own coordinates (u right, v down, mm): a wall
// cut in its material's colour, an insulation hatched; a cabinet under the cut over a lower one, one over the cut dashed, a
// worktop of two pieces one figure; a door open; an opening's label; a room's name and area; where two rooms meet; a chain
// of dimensions; two sheets side by side. Every function in one.

import * as plan from '../../core/plan.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(plan);
  const P = $.planDrawer({ block: { color: '#d6d2c8', plan: '#2d2f31' }, insulation: { color: '#dcc35e', plan: { hatch: ['#f3e6b0', '#b39a3c'] } }, oak: { color: '#a0743f' } });
  const box = (/** @type {number[]} */ q) => [[q[0], q[2]], [q[1], q[2]], [q[1], q[3]], [q[0], q[3]]];

  /* --- use case: a wall of blocks cut, its EPS hatched; a material with no plan colour in its own --- */
  {
    const s = P.cut([{ poly: box([0, 240, 0, 4000]), material: 'block' }, { poly: box([-150, 0, 0, 4000]), material: 'insulation' }]);
    check('the cut: a block wall in its plan colour, the EPS by its hatch', s.includes('fill="#2d2f31"') && s.includes('fill="url(#hatch-insulation)"'));
    check('a material with no plan colour: its colour', P.fill('oak') === '#a0743f' && P.fill(undefined) === '#bbbbbb');
    check('the floor of a room: its rectangles', (P.floorArea([[0, 1000, 0, 1000], [1000, 2000, 0, 500]]).match(/<rect/g) || []).length === 2);
  }

  /* --- use case: seen from above: a tall cabinet over a low one, a wall cabinet over the cut, a worktop of two pieces --- */
  {
    const low = { poly: box([0, 600, 0, 600]), bottom: 0, top: 900 }, tall = { poly: box([0, 600, 600, 1200]), bottom: 0, top: 2100 };
    const wall = { poly: box([0, 350, 0, 600]), bottom: 1500, top: 2200 };
    const s = P.seen([tall, low, wall], 1500);
    check('under the cut the lower first, over it dashed', s.indexOf('0,0 600,0') < s.indexOf('0,600 600,600') && s.includes('stroke-dasharray'));
    const top = { poly: box([0, 600, 0, 2000]), bottom: 870, top: 910, pieces: [{ poly: box([0, 600, 0, 2000]) }, { poly: box([0, 1800, 2000, 2600]) }] };
    check('a worktop of two pieces: one figure, no joint between them', !P.seen([top], 1500).includes('x1="0" y1="2000" x2="600" y2="2000"'));
    check('the outline of an L: six sides, in eight segments', $.outline(top.pieces).length === 8);
  }

  /* --- use case: a door open a quarter, an opening's label pushed out of its wall, a room, two rooms meeting with no wall --- */
  {
    const d = P.doors([{ leaf: box([0, 40, 0, 900]), hinge: [0, 0], free: [900, 0], open: [0, 900], sweep: 1 }]);
    check('a door: its leaf and its swing from closed to open', d.includes('<polygon') && d.includes('A 900 900 0 0 1 0,900'));
    const l = P.labels([{ at: [3000, 0], push: [0, -1], text: '6000/2400' }]);
    check('a label: width over height, out of the wall', l.includes('>6000<') && l.includes('>2400<') && l.includes(`cy="${-P.SIZE.label.push}"`));
    const r = P.rooms([{ rects: [[0, 4000, 0, 3000], [4000, 5000, 0, 1000]], number: 2, name: 'Bedroom' }]);
    check('a room: number, name, area of its rectangles', r.includes('>2<') && r.includes('>Bedroom<') && r.includes('13.00 m²'));
    check('where two rooms meet with no wall: a dash-dot line', P.borders([[[4000, 0], [4000, 3000]]]).includes('160 50 20 50'));
  }

  /* --- use case: dimensions: a chain along the top through the openings' ends, a box's overall sizes; two sheets --- */
  {
    const c = P.chain([0, 9100, 0, 15200], 'top', 0, [0, 1550, 7550, 9100]);
    check('a chain: each span\'s size', ['1550', '6000'].every(t => c.includes(`>${t}<`)) && !P.chain([0, 1, 0, 1], 'top', 0, [5]));
    const o = P.dims([0, 2390, 0, 2510]);
    check('a box\'s overall sizes: under it and on its left, turned', o.includes('>2390<') && o.includes('>2510<') && o.includes('rotate(-90'));
    const svg = P.sheets([{ extent: [0, 9100, 0, 15200], title: 'Ground floor', draw: () => P.rect([0, 100, 0, 100], 'fill="red"') }, { extent: [0, 9100, 0, 15200], title: 'Attic', draw: () => '' }]);
    check('two sheets side by side, each its title, one SVG with the hatches', svg.startsWith('<svg') && svg.includes('>Ground floor<') && svg.includes('>Attic<') && svg.includes('id="hatch-insulation"') && (svg.match(/translate\(/g) || []).length === 2);
    check('a line, a text escaped', P.line([0, 0], [1, 1], '').startsWith('<line') && P.text([0, 0], 'a<b', '').includes('a&lt;b'));
  }

  check('every function in a use case', missing().length === 0);
}
