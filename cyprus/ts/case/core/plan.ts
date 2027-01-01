// ts/case/core/plan.ts: the use cases of core/plan, as the 2D view uses it, on a plan written
// here: a room 4200 × 3600 and its nook, its walls cut (concrete, insulation hatched), a
// worktop seen from above, a door open, its label, the room's name and area, a chain of
// dimensions, the floor's sheet beside another.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/plan.ts > ts/case/core/plan.out

import type { Polygon, Rect } from '../../api/core/geometry';
import type { PlanColour } from '../../api/core/plan';
import { plans as implemented } from '../../src/core/plan';
import { covered, show, story, told } from '../../show';

console.log('core/plan');

const plans = covered(implemented);
const MATERIALS: ReadonlyMap<string, PlanColour> = new Map([
  ['concrete', { color: '#8a8780', plan: '#7d7b76' }],
  ['insulation', { color: '#f3e6b0', hatch: ['#f3e6b0', '#b39a3c'] }]
]);
const drawer = covered(plans.drawer(MATERIALS), 'drawer');
const ROOM: Rect = { x: [0, 4200], y: [0, 3600] };
const NOOK: Rect = { x: [4200, 5000], y: [1200, 3600] };
const count = (svg: string, tag: string): number => svg.split(`<${tag} `).length - 1;

story('What the cut meets: each in its material\'s plan colour, a hatch by its pattern', () => {
  // prototype: core/plan.js:58 (cut); app/view2d.js:45 (planDrawer of the catalog's materials)
  const wall: Polygon = [[0, -300], [4200, -300], [4200, 0], [0, 0]];
  const cut = drawer.cut([{ polygon: wall, material: 'concrete' },
    { polygon: wall, material: 'insulation' }]);
  show('concrete: its plan colour', cut.includes('fill="#7d7b76"'), true);
  show('insulation: hatched', cut.includes('fill="url(#hatch-insulation)"'), true);
});

story('Seen from above: under the cut, the higher over the lower; over the cut dashed', () => {
  // not as in the prototype: a fitting of many details dotted, its dots even
  // prototype: core/plan.js:63 (seen)
  const top: Polygon = [[0, 0], [2400, 0], [2400, 650], [0, 650]];
  const wall: Polygon = [[0, 0], [2400, 0], [2400, 350], [0, 350]];
  const seen = drawer.seen([{ polygon: top, bottom: 0, top: 900 },
    { polygon: wall, bottom: 1400, top: 2100 }], 1200, []);
  show('the worktop drawn, the wall cabinet over the cut dashed',
    [count(seen, 'polygon'), seen.includes('stroke-dasharray="70 50"')], [2, true]);
  const head: Polygon = [[1000, 200], [1300, 200], [1300, 500], [1000, 500]];
  show('a fitting of many details over the cut: dotted, 60 dots round its 1200, evenly',
    drawer.seen([{ polygon: head, bottom: 2000, top: 2010, fine: true }], 1200, [])
      .includes('pathLength="120" stroke-dasharray="1 1"'), true);
});

story('A door open, its label, the room named with its area', () => {
  // prototype: core/plan.js:71, 77, 86 (doors, labels, rooms); app/view2d.js (the plan's pieces)
  const door = drawer.doors([{ leaf: [[900, 0], [940, 0], [940, 800], [900, 800]],
    hinge: [900, 0], free: [1700, 0], open: [900, 800], sweep: 1 }]);
  show('the leaf, its swing an arc', [count(door, 'polygon'), door.includes(' A 800 800 ')],
    [1, true]);
  const label = drawer.labels([{ at: [2100, 0], push: [0, -1], text: '900/2070' }]);
  show('the label: pushed out of its wall, the width over the height',
    [label.includes('cy="-450"'), label.includes('>900<'), label.includes('>2070<')],
    [true, true, true]);
  const room = drawer.rooms([{ rects: [ROOM, NOOK], number: 356, name: 'Kitchen' }]);
  show('in its largest rectangle: its number, its name, its area (its rectangles\')',
    [room.includes('x="2100"'), room.includes('>356<'), room.includes('>17.04 m²<')],
    [true, true, true]);
  show('its floor, where it meets another with no wall', [count(drawer.floorArea([ROOM, NOOK]),
    'rect'), count(drawer.borders([[[4200, 1200], [4200, 3600]]], []), 'line')], [2, 1]);
});

story('A dashed line is not drawn where a solid one already is', () => {
  // not in the prototype: one rule, under the cut solid, over it dashed, and no dashed line on a
  // solid one (the same line, to 2 mm)
  const wall: Polygon = [[0, -300], [2400, -300], [2400, 0], [0, 0]];
  const cabinet: Polygon = [[0, 0], [2400, 0], [2400, 350], [0, 350]];
  const worktop: Polygon = [[0, 0], [1200, 0], [1200, 650], [0, 650]];
  const things = [{ polygon: worktop, bottom: 0, top: 900 },
    { polygon: cabinet, bottom: 1400, top: 2100 }];
  const solid = drawer.solid([{ polygon: wall, material: 'concrete' }], things, 1200, []);
  show('the solid lines: the wall\'s 4 edges, the worktop\'s 4', solid.length, 8);
  const seen = drawer.seen(things, 1200, solid);
  show('the wall cabinet: not along the wall, not on the worktop\'s end; one run of 2 edges',
    [count(seen, 'polyline'), seen.includes('points="2400,0 2400,350 0,350"')], [1, true]);
  const head: Polygon = [[1000, 0], [1300, 0], [1300, 300], [1000, 300]];
  show('a fine one: dotted along its run off the wall, its dots even (45 on its 900)',
    drawer.seen([{ polygon: head, bottom: 2000, top: 2010, fine: true }], 1200, solid)
      .includes('pathLength="90" stroke-dasharray="1 1"'), true);
  show('a dashed path on a solid line: not drawn', drawer.dashed([[0, 1], [2400, 1]], false,
    'stroke="#000"', solid), '');
});

story('A chain of dimensions: each span\'s size, a slash at each point', () => {
  // prototype: core/plan.js:100 (chain)
  const chain = drawer.chain(ROOM, 'bottom', 0, [0, 900, 4200, 4200]);
  show('the spans 900 and 3300; three points', [chain.includes('>900<'),
    chain.includes('>3300<'), count(chain, 'line')], [true, true, 7]);
  show('the pieces a view draws itself: a rectangle, a line, a text', [drawer.rect(ROOM, ''),
    drawer.line([0, 0], [1, 1], ''), drawer.text([0, 0], 'a', '')], [
    '<rect x="0" y="0" width="4200" height="3600" />', '<line x1="0" y1="0" x2="1" y2="1" />',
    '<text x="0" y="0" >a</text>']);
  show('its sizes: the chain\'s first row 900 off the drawing', drawer.size.dim.off, 900);
});

story('The sheets side by side, each its title over it: one SVG', () => {
  // prototype: core/plan.js:125 (sheets); app/view2d.js (a floor a sheet)
  const svg = drawer.sheets([{ extent: ROOM, title: 'Ground', drawing: drawer.floorArea([ROOM]) },
    { extent: NOOK, title: 'Upper', drawing: drawer.floorArea([NOOK]) }]);
  show('one svg, two sheets, the hatch defined once', [count(svg, 'svg'), count(svg, 'g'),
    count(svg, 'pattern')], [1, 2, 1]);
});

told();
