// ts/test/core/plan.parity.ts: core/plan against the prototype: the same plan drawn by both
// (proto/core/plan.js, planDrawer), piece by piece, the SVG's text the same: a room's floor,
// what a cut meets (a colour, a hatch), things seen under and over the cut (a figure of
// rectangles, glass), a door open, an opening's label, a room's name, a border, a chain of
// dimensions on each side, two sheets side by side. A rectangle given to the prototype as its
// [u0, u1, v0, v1], to the module as { x, y }; a material's hatch as the prototype's
// { plan: { hatch } }. The prototype is only read.
// Run: npx tsx ts/test/core/plan.parity.ts > ts/test/core/plan.parity.out

import type { Polygon, Rect, Vec2 } from '../../api/core/geometry';
import type { Door, PlanColour, Plans, Side } from '../../api/core/plan';
import { show, story } from '../../show';

console.log('core/plan parity');

/** the module as the browser runs it: js/, compiled from src/, seen through its contract */
const JS = new URL('../../../js/', import.meta.url);
const { plans }: { readonly plans: Plans } = await import(new URL('core/plan.js', JS).href);

/** the prototype's drawer, as it gives it: each piece a function of its arguments */
type Piece = (...values: readonly unknown[]) => string;
interface PrototypePlan {
  planDrawer(materials: object): { readonly [piece: string]: Piece | object };
}
const PROTO = new URL('../../../proto/', import.meta.url);
const prototype: PrototypePlan = await import(new URL('core/plan.js', PROTO).href);

const MATERIALS: ReadonlyMap<string, PlanColour> = new Map([
  ['concrete', { color: '#8a8780', plan: '#7d7b76' }],
  ['insulation', { color: '#f3e6b0', hatch: ['#f3e6b0', '#b39a3c'] }],
  ['oak', { color: '#b8946a' }]
]);
const theirMaterials = Object.fromEntries([...MATERIALS].map(([key, material]) => [key, {
  ...(material.color === undefined ? {} : { color: material.color }),
  ...(material.hatch ? { plan: { hatch: material.hatch } }
    : material.plan === undefined ? {} : { plan: material.plan }) }]));
const ours = plans.drawer(MATERIALS);
const theirs = prototype.planDrawer(theirMaterials);
const their = (name: string, ...values: readonly unknown[]): string => {
  const piece = theirs[name];
  return typeof piece === 'function' ? piece(...values) : `no ${name}`;
};
const q = (rect: Rect): readonly number[] => [rect.x[0], rect.x[1], rect.y[0], rect.y[1]];
const poly = (polygon: Polygon): { readonly poly: Polygon } => ({ poly: polygon });

const ROOM: Rect = { x: [0, 4200], y: [0, 3600] };
const NOOK: Rect = { x: [4200, 5000], y: [1200.25, 3600] };
const WALL: Polygon = [[-300, -300], [4500, -300], [4500, 0], [-300, 0]];
const TOP: readonly Polygon[] = [[[0, 0], [2400, 0], [2400, 650], [0, 650]],
  [[2400, 0], [3320, 0], [3320, 920], [2400, 920]]];
const DOOR: Door = { leaf: [[900, 0], [940, 0], [940, 800], [900, 800]], hinge: [900, 0],
  free: [1700, 0], open: [900, 800], sweep: 1 };

story('Each piece drawn as the prototype draws it', () => {
  show('the rooms\' floor', ours.floorArea([ROOM, NOOK]), their('floorArea', [q(ROOM), q(NOOK)]));
  show('what the cut meets: a colour, a hatch', ours.cut([{ polygon: WALL, material: 'concrete' },
    { polygon: WALL, material: 'insulation' }, { polygon: WALL, material: 'nothing' }]),
  their('cut', [{ poly: WALL, material: 'concrete' }, { poly: WALL, material: 'insulation' },
    { poly: WALL, material: 'nothing' }]));
  const things = [{ polygon: WALL, bottom: 0, top: 900 }, { polygon: WALL, bottom: 1500,
    top: 2400 }, { polygon: WALL, bottom: 0, top: 2100, glass: true }];
  show('seen: under the cut, over it dashed, glass', ours.seen([...things,
    { polygon: WALL, bottom: 0, top: 880, pieces: TOP }], 1200),
  their('seen', [...things.map(thing => ({ ...thing, poly: thing.polygon })),
    { poly: WALL, bottom: 0, top: 880, pieces: TOP.map(poly) }], 1200));
  show('a door open', ours.doors([DOOR]), their('doors', [{ ...DOOR }]));
  const at: Vec2 = [2100, 0];
  const push: Vec2 = [0, -1];
  const label = { at, push, text: '900/2070' };
  show('an opening\'s label', ours.labels([label, { at: [10, 20], text: '600' }]),
    their('labels', [label, { at: [10, 20], text: '600' }]));
  show('a room\'s number, name, area', ours.rooms([{ rects: [ROOM, NOOK], number: 356,
    name: 'Kitchen' }, { rects: [NOOK], name: 'Nook', area: 1.5 }]),
  their('rooms', [{ rects: [q(ROOM), q(NOOK)], number: 356, name: 'Kitchen' },
    { rects: [q(NOOK)], name: 'Nook', area: 1.5 }]));
  show('a border', ours.borders([[[0, 0], [10, 20]]]), their('borders', [[[0, 0], [10, 20]]]));
  show('a rectangle, a line, a text', [ours.rect(ROOM, 'fill="none"'),
    ours.line([0, 0], [1, 2], ''), ours.text([1, 2], 'a < b & c', 'x')],
  [their('rect', q(ROOM), 'fill="none"'), their('line', [0, 0], [1, 2], ''),
    their('text', [1, 2], 'a < b & c', 'x')]);
});

story('Chains of dimensions on each side, a sheet\'s size; sheets side by side', () => {
  const sides: readonly Side[] = ['top', 'bottom', 'left', 'right'];
  show('each side, two rows', sides.flatMap(side => [0, 1].map(row =>
    ours.chain(ROOM, side, row, [0, 120.4, 4200, 4200, 2000]) === their('chain', q(ROOM), side,
      row, [0, 120.4, 4200, 4200, 2000]))), sides.flatMap(() => [true, true]));
  show('one point: nothing', ours.chain(ROOM, 'top', 0, [5]), '');
  show('the sizes', JSON.stringify(ours.size), JSON.stringify(theirs.SIZE));
  const drawing = ours.floorArea([ROOM]);
  show('two sheets, one titled wider than it draws', ours.sheets([
    { extent: ROOM, title: 'Ground', drawing }, { extent: NOOK, title: 'Upper floor: the attic',
      drawing }]),
  their('sheets', [{ extent: q(ROOM), title: 'Ground', draw: () => drawing },
    { extent: q(NOOK), title: 'Upper floor: the attic', draw: () => drawing }]));
});
