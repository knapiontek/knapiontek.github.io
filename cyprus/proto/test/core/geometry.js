// @ts-check
// test/core/geometry.js: core/geometry.js by use cases, as the house uses it (x East, y North, h up): the gable wall cut by the
// roof; a wall less its window; the facade's EPS split between the floors; a wall's face in its plane (polygons clipped,
// intersected, subtracted); a room's floor (rectangles); the compass sides, a stable random number. Every function in one.

import * as geometry from '../../core/geometry.js';
import { uses } from '../uses.js';

/** @param {(what: string, ok: boolean) => void} check */
export default async function (check) {
  const { $, missing } = uses(geometry);
  /** a prism's volume (its length × its section's area): the tests' own measure @param {any} S */
  const volume = S => (S.x2 - S.x1) * $.area2(S.poly);
  const near = (/** @type {number} */ a, /** @type {number} */ b, e = 1e-6) => Math.abs(a - b) < e;

  /* --- use case: the gable wall of Upper, 240 thick along x, 9100 across y, from 3060 up to the roof's two slopes
     (h = 3864 + tan 42° · y, and from the other side) --- */
  {
    const TAN = Math.tan(42 * $.DEG), slopes = [{ a: 3864, s: TAN }, { a: 3864 + TAN * 9100, s: -TAN }];
    check('the roof\'s slopes: their heights, the same at the ridge', near($.heightAt(slopes[0], 0), 3864) && near($.heightAt(slopes[0], 4550), $.heightAt(slopes[1], 4550)));
    const gable = $.prism([12760, 13000, 0, 9100, 3060, 9000], slopes.map($.lineUnder));
    const [lo, hi] = $.hRange(gable);
    check('the wall as a prism, its top cut by the roof: its ridge at y 4550', lo === 3060 && near(hi, 3864 + TAN * 4550) && gable.poly.some(p => near(p[0], 4550)));
    const s = /** @type {number[]} */ ($.sectionAt(gable, 5000));
    check('its width at a height, under the slopes', near(s[0], (5000 - 3864) / TAN) && near(s[1], 9100 - (5000 - 3864) / TAN));
    check('a floor\'s line at its foot still cuts it; one over its ridge not', $.cutBy(gable, 3060.5) && !$.cutBy(gable, 9000));
  }

  /* --- use case: a wall less its window (the window's box through it, deeper than the wall) --- */
  {
    const wall = $.prism([12760, 13000, 440, 8660, 0, 2720]), window = $.prism([12760, 13200, 1550, 7550, 0, 2400]), hole = 240 * 6000 * 2400;
    check('the wall less its window: its volume less the window\'s in it', near($.prismMinus(wall, window).reduce((v, S) => v + volume(S), 0), volume(wall) - hole));
    check('what the window takes of the wall', near(volume(/** @type {any} */ ($.prismIntersect(wall, window))), hole));
    check('the same through a list of walls and openings', near($.subtractAll([wall], [window]).reduce((v, S) => v + volume(S), 0), volume(wall) - hole));
  }

  /* --- use case: the facade's EPS from the footing to the roof, split at the floor between the storeys --- */
  {
    const eps = $.prism([13000, 13200, 440, 8660, -920, 9000]), floors = $.splitH(eps, 2720);
    check('split at 2720: below and above, the same volume', floors.length === 2 && $.hRange(floors[0])[1] === 2720 && $.hRange(floors[1])[0] === 2720 && near(volume(floors[0]) + volume(floors[1]), volume(eps)));
    check('a storey\'s middle height', $.centreH($.prism([0, 1, 0, 1, 0, 2720])) === 1360);
    check('a sliver thinner than a millimetre is nothing; a strip a millimetre wide (a back short of the wall beside) is', $.emptyPrism($.prism([0, 1000, 0, $.MM / 2, 0, 1000])) && !$.emptyPrism($.prism([0, 1000, 0, $.MM, 0, 1000])) && !$.emptyPrism(eps));
  }

  /* --- use case: a wall's face in its plane (y, h): clipped by a line, its window taken out --- */
  {
    const R = $.rect2(0, 4000, 0, 3000);
    check('a face 4000 × 3000: counter-clockwise, its area; turned when given clockwise', R.length === 4 && $.area2(R) === 12e6 && $.area2($.ccw([...R].reverse())) === 12e6);
    check('its sides as [p, q]', $.edgesOf(R).length === 4 && $.edgesOf(R)[3][1] === R[0]);
    check('a point left of a line a → b: positive', $.leftOf([0, 0], [1, 0])([0, 1]) > 0 && $.leftOf([0, 0], [1, 0])([0, -1]) < 0);
    check('clipped where y ≤ 2000: half of it', near($.area2($.clipHalf(R, p => 2000 - p[0])), 6e6));
    const W = $.rect2(1000, 3000, 1000, 2000);
    check('its window: what they share; nothing with one beside it', near($.area2(/** @type {number[][]} */ ($.intersect2(R, W))), 2e6) && $.intersect2(R, $.rect2(5000, 6000, 0, 1)) === null);
    const pieces = $.minus2(R, W);
    check('the face less its window: convex pieces, the area less the window\'s', pieces.length > 1 && near(pieces.reduce((v, P) => v + $.area2(P), 0), 10e6));
  }

  /* --- use case: a room's floor, rectangles [x1, x2, y1, y2] --- */
  {
    /** @type {import('../../core/geometry.js').Rect} */
    const room = [0, 4000, 0, 3000];
    check('its area', $.rectArea(room) === 12e6);
    const left = $.rectsMinus([room], [[1000, 2000, -100, 3100]]);
    check('less a strip across it (a wall): two pieces', left.length === 2 && left.reduce((v, q) => v + $.rectArea(q), 0) === 9e6);
    check('a face less a hole (a door): the rectangles round it', $.rectsMinus([[0, 3000, 0, 2600]], [[1000, 1900, 0, 2050]]).length === 3);
    const block = $.boxesMinus([[0, 1000, 0, 600, 0, 2000]], [[200, 800, 0, 300, 900, 1500]]);
    check('a box less a niche in it (at its back): five boxes round it, its volume less the niche\'s', block.length === 5 && block.reduce((v, b) => v + (b[1] - b[0]) * (b[3] - b[2]) * (b[5] - b[4]), 0) === 1000 * 600 * 2000 - 600 * 300 * 600);
  }

  /* --- use case: a wall under the roof's slope: a rectangle on the side of lines --- */
  {
    const slope = [{ p: -1, q: 1, c: 1000 }];   // the ceiling at 1000 at u 0, rising 1 in 1 (v - u ≤ 1000)
    check('a rectangle under a slope: its outline cut on the slant; one under it whole; one over it nothing', $.under([0, 600, 0, 1300], slope)?.length === 5 && $.under([0, 600, 0, 900], slope)?.length === 4 && $.under([0, 600, 1700, 1800], slope) === null);
  }

  /* --- use case: a face's normal from its corners --- */
  {
    const a = [0, 0, 0], b = [1000, 0, 0], c = [0, 1000, 0], n = $.cross3($.sub3(b, a), $.sub3(c, a));
    check('the floor\'s face: its normal up; along it, nothing', n[2] > 0 && n[0] === 0 && n[1] === 0 && $.dot3(n, $.sub3(b, a)) === 0);
  }

  /* --- use case: a facade by its compass side; a texture's random but stable speckle --- */
  check('the sides: East +x, West −x, North +y, South −y', $.SIDES.E.axis === 0 && $.SIDES.E.sign === 1 && $.SIDES.W.sign === -1 && $.SIDES.N.axis === 1 && $.SIDES.N.sign === 1 && $.SIDES.S.sign === -1);
  check('a stable random number: the same for the same, in [0, 1)', $.hash01(3, 7) === $.hash01(3, 7) && $.hash01(3, 7) !== $.hash01(7, 3) && $.hash01(3, 7) >= 0 && $.hash01(3, 7) < 1);

  /* --- use case: a node's part in another node's axes (a view draws a branch so) --- */
  check('a quarter turn counterclockwise: x to y; four, none', $.turned([1, 0, 5], 1).join() === '0,1,5' && $.turned([0, 1, 5], 1).join() === '-1,0,5' && $.turned([3, 4, 5], 4).join() === '3,4,5' && $.turned([3, 4, 5], -1).join() === $.turned([3, 4, 5], 3).join());
  check('a product placed: its anchor at the point (a sink\'s middle at 300: its zero at 0); turned a quarter, its anchor turned; none, its zero', $.zeroAt([300, 0, 900], [300, 0, 0]).join() === '0,0,900'
    && $.zeroAt([1000, 0, 0], [300, 0, 0], 1).join() === '1000,-300,0' && $.zeroAt([5, 6, 7], undefined).join() === '5,6,7');
  const sides = $.outlineOf([[0, 2000, 0, 1000], [0, 800, 1000, 2000]]);
  check('a footprint\'s outline, an L: its sides (seven: the long side in two, one per rectangle), none on the line between its rectangles', sides.length === 7 && !sides.some(w => w.axis === 0 && w.at === 1000 && w.from < 800)
    && sides.some(w => w.axis === 0 && w.at === 1000 && w.from === 800 && w.to === 2000 && w.inward === -1));
  const turnedHalf = { at: [1000, 500, 0], turn: 2 };
  check('a point of a frame: turned, then moved ([10, 20, 5] half a turn at [1000, 500, 0]: [990, 480, 5])', $.put(turnedHalf, [10, 20, 5]).join() === '990,480,5');
  const box = $.solidOf({ form: 'box', box: [0, 100, 0, 50, 0, 10] }, { at: [1000, 0, 0], turn: 1 });
  check('a box part a quarter turned: a box in the other axes', !!box && box.x1 === 950 && box.x2 === 1000 && $.hRange(box).join() === '0,10');
  const pr = $.solidOf({ form: 'prism', x: [0, 200], poly: [[0, 0], [100, 0], [0, 50]] }, turnedHalf);
  check('a prism half a turned: along x, its polygon mirrored in y, still counter-clockwise; a quarter turn: none (not yet)', !!pr && pr.x1 === 800 && pr.x2 === 1000 && $.area2(pr.poly) > 0
    && $.solidOf({ form: 'prism', x: [0, 1], poly: [[0, 0], [1, 0], [0, 1]] }, { at: [0, 0, 0], turn: 1 }) === null && $.solidOf({ form: 'cylinder' }, turnedHalf) === null);

  /* --- use case: a part's extent in its node's axes: a box, a prism, a face, a cylinder along h, a sphere; a mesh: none --- */
  check('extents: a box its own, a prism along x round its section, a face round its points, a cylinder along h, a sphere; a mesh none',
    $.extentOf({ form: 'box', box: [0, 1, 2, 3, 4, 5] })?.join() === '0,1,2,3,4,5' && $.extentOf({ form: 'prism', x: [0, 10], poly: [[0, 0], [5, 0], [0, 7]] })?.join() === '0,10,0,5,0,7'
    && $.extentOf({ form: 'face', points: [[0, 0, 0], [10, 0, 0], [10, 0, 20]] })?.join() === '0,10,0,0,0,20' && $.extentOf({ form: 'cylinder', radius: [35, 35], length: 100, at: [0, 0, 2670], axis: [0, 0, 1] })?.join() === '-35,35,-35,35,2620,2720'
    && $.extentOf({ form: 'sphere', radius: [150], at: [0, 0, 1810] })?.join() === '-150,150,-150,150,1660,1960' && $.extentOf({ form: 'mesh' }) === null);

  check('the API: every function in a use case' + (missing().length ? ': not ' + missing().join(', ') : ''), missing().length === 0);
}
