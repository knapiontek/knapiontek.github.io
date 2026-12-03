// @ts-check
// test/core/walk.js: core/walk.js by use cases, as the walk uses it (x East, y North, h up, mm): a floor with its tiles and a
// stair's tread to step on, a cabinet too high to step on; a wall, a closed door and the cabinet in the way, the door open not;
// under a roof's slope the head stopped where the roof is lower, stooping not. Every function in one.

import * as API from '../../core/walk.js';
import { prism } from '../../core/geometry.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(API);
  const W = { eye: 1600, low: 1200, step: 300, head: 100, reach: 150 }, TAN = Math.tan(42 * Math.PI / 180);   // the app's walker (app.json: view.walk)
  /* a room 6 × 4 m on a slab (its top at 200), tiled (12); a tread 188 over the tiles; a cabinet 900 high; a wall at y 4000 with
     a door's leaf beside it (its mover d); a roof's slope down to the North, its underside 2800 at y 1500, falling at 42° to y 3500 */
  const solids = /** @type {import('../../core/walk.js').Solid[]} */ ([
    { S: prism([0, 6000, 0, 4000, 0, 200]) },
    { S: prism([0, 6000, 0, 4000, 200, 212]) },
    { S: prism([1000, 1300, 1000, 2000, 212, 400]) },
    { S: prism([2000, 2600, 2500, 3100, 212, 900]) },
    { S: prism([0, 2000, 4000, 4240, 0, 2600]) },
    { S: prism([2000, 2900, 4000, 4040, 212, 2212]), mover: 'd' },
    { S: { x1: 0, x2: 6000, poly: [[1500, 2800], [3500, 2800 - 2000 * TAN], [3500, 9000], [1500, 9000]] } }
  ]);
  const map = $.walkMap(solids), closed = () => false, open = () => true;

  /* --- use case: where one stands: the tiles, a tread a step up, not the cabinet --- */
  check('on the tiles: 212', $.groundAt(map, W, 500, 500, 212, closed) === 212);
  check('on the tread, a step up (188): 400', $.groundAt(map, W, 1100, 1500, 212, closed) === 400);
  check('at the cabinet (688 up, more than a step): still the tiles', $.groundAt(map, W, 2300, 2800, 212, closed) === 212);
  check('off the slab: nowhere', $.groundAt(map, W, 7000, 500, 212, closed) === null);

  /* --- use case: what is in the way: the wall, the cabinet, the door closed; the door open, the room's middle not --- */
  const head = 212 + W.eye + W.head;
  check('the room\'s middle: free', !$.blockedAt(map, W, 3000, 1000, 212, head, closed));
  check('by the wall (within reach): in the way', $.blockedAt(map, W, 1000, 3900, 212, head, closed));
  check('by the cabinet: in the way', $.blockedAt(map, W, 2300, 2400, 212, head, closed));
  check('in the doorway, the door closed: in the way; open: free', $.blockedAt(map, W, 2450, 4100, 212, head, closed) && !$.blockedAt(map, W, 2450, 4100, 212, head, open));

  /* --- use case: under the slope: standing, the head (1812) stopped where the roof is lower; stooping (1412) further on --- */
  const at = (/** @type {number} */ h) => 1500 + (2800 - h) / TAN;   // where the roof's underside is at h
  const y = at(212 + W.eye + W.head) + W.reach + 100;
  check('standing past where the roof is at the head: in the way', $.blockedAt(map, W, 4500, y, 212, 212 + W.eye + W.head, closed));
  check('stooping there: free; further on, under a roof lower than the stooped head: in the way', !$.blockedAt(map, W, 4500, y, 212, 212 + W.low + W.head, closed)
    && $.blockedAt(map, W, 4500, at(212 + W.low + W.head) + 50, 212, 212 + W.low + W.head, closed));

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
