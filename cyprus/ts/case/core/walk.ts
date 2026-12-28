// ts/case/core/walk.ts: the use cases of core/walk, as the 3D view's walker uses it, on solids
// written here: a floor's slab, a step 150 high, a wall, a door's leaf (a moving part), a roof
// low over one end; a walker of the app's (its eye 1650, its step 220, its reach 200).
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/core/walk.ts > ts/case/core/walk.out

import type { Box } from '../../api/core/geometry';
import type { Walker } from '../../api/core/walk';
import { geometry } from '../../src/core/geometry';
import { walks as implemented } from '../../src/core/walk';
import { covered, show, story, told } from '../../show';

console.log('core/walk');

const walks = covered(implemented);
const of = (box: Box) => geometry.solid.of(box);
const map = walks.map([
  { solid: of({ x: [0, 6000], y: [0, 5000], h: [-250, 0] }) },
  { solid: of({ x: [1000, 2000], y: [1000, 2000], h: [0, 150] }) },
  { solid: of({ x: [0, 6000], y: [4800, 5000], h: [0, 2600] }) },
  { solid: of({ x: [2500, 3300], y: [3000, 3040], h: [0, 2070] }), mover: 'door' },
  { solid: of({ x: [5000, 6000], y: [0, 4800], h: [1300, 2200] }) }
]);
const WALKER: Walker = { eye: 1650, low: 1100, step: 220, head: 150, reach: 200 };
const none = new Set<string>();

story('Where one stands: the highest top within a step over the feet', () => {
  // prototype: core/walk.js:55 (groundAt); app/view3d.js:932 (each step of a walk)
  show('on the floor', walks.groundAt(map, WALKER, [500, 500], 0, none), 0);
  show('on the step (150, within a step)', walks.groundAt(map, WALKER, [1500, 1500], 0, none),
    150);
  show('the roof over the head is no floor', walks.groundAt(map, WALKER, [5500, 500], 0, none),
    0);
  show('nothing under the point: none', walks.groundAt(map, WALKER, [9000, 500], 0, none),
    undefined);
});

story('Whether one is blocked: a wall, a closed door, a roof lower than the head', () => {
  // prototype: core/walk.js:71 (blockedAt); app/view3d.js:933, 974 (a step; standing up)
  const head = 1650 + 150;
  show('in the room: free', walks.blockedAt(map, WALKER, [500, 500], 0, head, none), false);
  show('by the wall, within reach: blocked', walks.blockedAt(map, WALKER, [500, 4700], 0, head,
    none), true);
  show('at the door closed: blocked; open: free', [walks.blockedAt(map, WALKER, [2900, 3020], 0,
    head, none), walks.blockedAt(map, WALKER, [2900, 3020], 0, head, new Set(['door']))],
  [true, false]);
  show('under the low roof: blocked; stooping under it: free', [walks.blockedAt(map, WALKER,
    [5500, 500], 0, head, none), walks.blockedAt(map, WALKER, [5500, 500], 0, 1100 + 150, none)],
  [true, false]);
});

told();
