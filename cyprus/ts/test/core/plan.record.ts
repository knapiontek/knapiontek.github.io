// ts/test/core/plan.record.ts: core/plan against its record (plan.record.json, made when it
// agreed with the prototype's proto/core/plan.js planDrawer), piece by piece, the SVG's text:
// a room's floor, what a cut meets (a colour, a hatch), things seen under and over the cut
// (a figure of rectangles, glass), a door open, an opening's label, a room's name, a border,
// a chain of dimensions on each side, two sheets side by side.
// Run: npx tsx ts/test/core/plan.record.ts > ts/test/core/plan.record.out

import type { Polygon, Rect, Vec2 } from '../../api/core/geometry';
import type { Door, PlanColour, Plans, Side } from '../../api/core/plan';
import { story } from '../../show';
import { record } from '../record';

console.log('core/plan record');

/** the module as the browser runs it: js/, compiled from src/, seen through its contract */
const JS = new URL('../../../js/', import.meta.url);
const { plans }: { readonly plans: Plans } = await import(new URL('core/plan.js', JS).href);

const rec = await record(import.meta.url);

const MATERIALS: ReadonlyMap<string, PlanColour> = new Map([
  ['concrete', { color: '#8a8780', plan: '#7d7b76' }],
  ['insulation', { color: '#f3e6b0', hatch: ['#f3e6b0', '#b39a3c'] }],
  ['oak', { color: '#b8946a' }]
]);
const ours = plans.drawer(MATERIALS);

const ROOM: Rect = { x: [0, 4200], y: [0, 3600] };
const NOOK: Rect = { x: [4200, 5000], y: [1200.25, 3600] };
const WALL: Polygon = [[-300, -300], [4500, -300], [4500, 0], [-300, 0]];
const TOP: readonly Polygon[] = [[[0, 0], [2400, 0], [2400, 650], [0, 650]],
  [[2400, 0], [3320, 0], [3320, 920], [2400, 920]]];
const ROOM_PATH: Polygon = [[0, 0], [4200, 0], [4200, 3600], [0, 3600]];
const DOOR: Door = { leaf: [[900, 0], [940, 0], [940, 800], [900, 800]], hinge: [900, 0],
  free: [1700, 0], open: [900, 800], sweep: 1 };

story('Each piece drawn', () => {
  rec.check('the rooms\' floor', ours.floorArea([ROOM, NOOK]));
  rec.check('what the cut meets: a colour, a hatch', ours.cut([{ polygon: WALL,
    material: 'concrete' }, { polygon: WALL, material: 'insulation' }, { polygon: WALL,
    material: 'nothing' }]));
  const things = [{ polygon: WALL, bottom: 0, top: 900 }, { polygon: WALL, bottom: 1500,
    top: 2400 }, { polygon: WALL, bottom: 0, top: 2100, glass: true }];
  rec.check('seen: under the cut, over it dashed, glass', ours.seen([...things,
    { polygon: WALL, bottom: 0, top: 880, pieces: TOP }], 1200, []));
  const solid = ours.solid([{ polygon: WALL, material: 'concrete' }], things, 1200, [DOOR.leaf]);
  rec.check('the solid lines: sections, what is under the cut, the polygons given', solid);
  rec.check('over the cut, off the solid lines', ours.seen([...things, { polygon: ROOM_PATH,
    bottom: 2000, top: 2010, fine: true }], 1200, solid));
  rec.check('a dashed path, off the solid lines; whole', [ours.dashed(ROOM_PATH, true,
    'stroke="#000"', solid), ours.dashed([[0, 500], [4000, 500]], false, 'stroke="#000"',
    solid)]);
  rec.check('a door open', ours.doors([DOOR]));
  const at: Vec2 = [2100, 0];
  const push: Vec2 = [0, -1];
  const label = { at, push, text: '900/2070' };
  rec.check('an opening\'s label', ours.labels([label, { at: [10, 20], text: '600' }]));
  rec.check('a room\'s number, name, area', ours.rooms([{ rects: [ROOM, NOOK], number: 356,
    name: 'Kitchen' }, { rects: [NOOK], name: 'Nook', area: 1.5 }]));
  rec.check('a border', ours.borders([[[0, 0], [10, 20]]], []));
  rec.check('a border on a solid line: its run off it', ours.borders([[[-300, 0], [4500, 0]],
    [[0, 0], [0, 3600]]], [[[0, 0], [4200, 0]]]));
  rec.check('a rectangle, a line, a text', [ours.rect(ROOM, 'fill="none"'),
    ours.line([0, 0], [1, 2], ''), ours.text([1, 2], 'a < b & c', 'x')]);
});

story('Chains of dimensions on each side, a sheet\'s size; sheets side by side', () => {
  const sides: readonly Side[] = ['top', 'bottom', 'left', 'right'];
  rec.check('each side, two rows', sides.flatMap(side => [0, 1].map(row =>
    ours.chain(ROOM, side, row, [0, 120.4, 4200, 4200, 2000]))));
  rec.check('one point: nothing', ours.chain(ROOM, 'top', 0, [5]));
  rec.check('the sizes', JSON.stringify(ours.size));
  const drawing = ours.floorArea([ROOM]);
  rec.check('two sheets, one titled wider than it draws', ours.sheets([
    { extent: ROOM, title: 'Ground', drawing }, { extent: NOOK, title: 'Upper floor: the attic',
      drawing }]));
});

await rec.done();
