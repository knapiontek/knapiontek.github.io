// @ts-check
// library/shapes.js: a product as parts (types.js: Shape), by its field draw: the sizes are the maker's; the shapes the maker
// does not give (a knob, a spout, a handle) are described here. In the model's axes, right-handed: zero at its back, its left
// end as one sees its front, its bottom; x from the left, h up, y toward its back (the wall): its front at negative y. Draws nothing, knows no three.js, no room: the scene places the parts and gives them their
// look; a hole a fitting needs drilled is a marker of the layer holes. A shape's anchor: the point the room places it by (a
// hinge at its side's face and the carcass's front, a sink at its middle on the worktop).
// The makers' rules a room asks for are here too, by what it asks (where the hinges of a door go, the boards of a drawer of a
// system, the longest runner that fits, how a trap fits under a sink): a room knows what a product does, not how it is made.
// What each drawing needs of its product: faultsOf.

/** @typedef {import('../types.js').Product} Product */
/** @typedef {import('../types.js').Shape} Shape */
/** @typedef {import('../types.js').Part} Part */
/** @typedef {import('../types.js').Vec} Vec */
/** @typedef {import('../core/geometry.js').Box} Box */
/** @typedef {import('../types.js').ShapeOptions} ShapeOptions */

const X = [1, 0, 0], FRONT = [0, -1, 0], BACK = [0, 1, 0], H = [0, 0, 1], DOWN = [0, 0, -1];   // FRONT: out of a face toward the front; BACK: into it

/** a shape being described: its parts, moving parts, lights, the boxes documents give @param {Vec} size */
function describe(size) {
  /** @type {Shape} */
  const S = { size, parts: [], movers: [], lights: [], holes: [] };
  /** @param {Part} p @param {string} [mover] */
  const add = (p, mover) => { S.parts.push(mover ? Object.assign(p, { mover }) : p); };
  return {
    S,
    add,
    /** @param {Box} box @param {string} material @param {string} [mover] */
    box: (box, material, mover) => add({ form: 'box', box, material }, mover),
    /** an upright cylinder, or along the axis given @param {number} radius @param {number} length @param {string} material @param {Vec} at @param {Vec} [axis] @param {number} [segments] @param {string} [mover] */
    cylinder: (radius, length, material, at, axis = H, segments = 20, mover) => add({ form: 'cylinder', radius: [radius, radius], length, material, at, axis, segments }, mover),
    /** a box open at its front (y0): its sides, bottom, top and back (y1), t thick @param {Box} b @param {number} t @param {string} material @param {string} [mover] */
    openFront([x0, x1, y0, y1, h0, h1], t, material, mover) {
      /** @type {Box[]} */
      const parts = [[x0, x0 + t, y0, y1, h0, h1], [x1 - t, x1, y0, y1, h0, h1], [x0 + t, x1 - t, y0, y1, h0, h0 + t], [x0 + t, x1 - t, y0, y1, h1 - t, h1], [x0 + t, x1 - t, y1 - t, y1, h0 + t, h1 - t]];
      for (const b of parts) this.box(b, material, mover);
    },
    /** a box open at its top @param {Box} b @param {number} t @param {string} material @param {string} [mover] */
    openTop([x0, x1, y0, y1, h0, h1], t, material, mover) {
      /** @type {Box[]} */
      const parts = [[x0, x0 + t, y0, y1, h0, h1], [x1 - t, x1, y0, y1, h0, h1], [x0 + t, x1 - t, y1 - t, y1, h0, h1], [x0 + t, x1 - t, y0, y0 + t, h0, h1], [x0 + t, x1 - t, y0 + t, y1 - t, h0, h0 + t]];
      for (const b of parts) this.box(b, material, mover);
    },
    /** a display's text, facing the front @param {string} text @param {number} w @param {number} h @param {Vec} at @param {string} [mover] */
    text: (text, w, h, at, mover) => add({ form: 'text', text, size: [w, h], at, axis: FRONT, material: 'glassBlack' }, mover)
  };
}

/* ---------- an oven or a microwave built into a carcass: the body on its feet, the fascia in front of it, the door turning
   on its hinge edge. y: the body −its depth (the carcass front) … 0, the fascia in front (more negative). A detail out of the
   fascia's face: out, how far in front of it, back, how far behind it. options.feet: the feet under the body ---------- */
/** @param {'oven' | 'microwave'} type @param {any} A @param {ShapeOptions} options */
function builtIn(type, A, { feet = 0 }) {
  const F = A.fascia, { width: bw, height: bh, depth: bd } = A.body, x0 = 0, x1 = F.width, xc = x1 / 2;
  const front = -bd, face = front - F.thickness, b0 = feet + Math.max(0, -(feet + F.bottom)), h0 = b0 + F.bottom, h1 = h0 + F.height, floor = b0 - feet;
  const bx0 = xc - bw / 2, bx1 = xc + bw / 2;
  const D = describe([x1, bd + F.thickness, Math.max(h1, b0 + bh)]), { box, cylinder, text } = D;
  if (feet > 0) for (const fx of [bx0 + 30, bx1 - 30]) for (const fy of [-30, front + 30]) cylinder(10, feet, 'blackMetal', [fx, fy, floor + feet / 2], H, 16);
  /* the door: an oven's below its control panel, full width; a microwave's over the body opening, left of its control column */
  const door = type === 'oven' ? { x0, x1, h0, h1: h1 - A.controlPanelHeight } : { x0: bx0 + 2, x1: x1 - A.controlColumnWidth, h0: b0 + 4, h1: b0 + bh - 4 };
  const hinge = A.door.hinge, bottom = hinge === 'bottom';
  D.S.movers.push({ id: 'door', pivot: bottom ? [0, face, door.h0] : [hinge === 'left' ? door.x0 : door.x1, face, 0], axis: bottom ? X : H, sign: hinge === 'left' ? -1 : 1, travel: A.door.angle });
  D.S.anchor = [xc, front, floor];   // the fascia's middle, at the carcass's front, on the board under it
  const fixedBox = (/** @type {Box} */ b, /** @type {string} */ m) => box(b, m), doorBox = (/** @type {Box} */ b, /** @type {string} */ m) => box(b, m, 'door');
  /** @param {(b: Box, m: string) => void} put @param {number} out @param {number} back @param {number} lo @param {number} hi @param {number} a0 @param {number} a1 @param {string} m */
  const outBox = (put, out, back, lo, hi, a0, a1, m) => put([a0, a1, face - out, face + back, lo, hi], m);
  D.openFront([bx0, bx1, front, 0, b0, b0 + bh], 4, 'applianceBody');
  fixedBox([bx0 + 4, bx1 - 4, -6, -4, b0 + 4, b0 + bh - 4], 'ovenInside');                  // the back of the cavity
  const fascia = (/** @type {number} */ a0, /** @type {number} */ a1, /** @type {number} */ lo, /** @type {number} */ hi) => fixedBox([a0, a1, face + 6, front, lo, hi], 'blackMetal');
  doorBox([door.x0, door.x1, face + 6, front - 2, door.h0, door.h1], 'blackMetal');           // the leaf, 2 off the carcass front
  outBox(doorBox, 2, 6, door.h0, door.h1, door.x0, door.x1, 'blackMetal');                    // its trim
  if (type === 'oven') {
    fascia(x0, x1, door.h1, h1);
    outBox(fixedBox, 2, 6, door.h1, h1, x0, x1, 'blackMetal');
    const panel = door.h1 + 3, mid = (panel + h1 - 10) / 2;
    outBox(fixedBox, 8, -2, panel, h1 - 10, x0 + 10, x1 - 10, 'glassBlack');
    for (const a of [x0 + 85, x1 - 85]) {           // knobs
      cylinder(19, 20, 'steelPolished', [a, face - 18, mid], FRONT, 32);
      cylinder(21, 3, 'steelPolished', [a, face - 9, mid], FRONT, 32);
    }
    text('12:30', 110, 34, [xc, face - 8.5, mid]);
    for (const lift of [b0 + 150, b0 + 290]) cylinder(3, bw - 40, 'steelPolished', [xc, front + bd / 2, lift], X, 8);   // shelf rails
    const d0 = door.h0 + 10, d1 = door.h1 - 3;
    outBox(doorBox, 10, -8, d0 + 70, d1 - 80, x0 + 70, x1 - 70, 'smokedGlass');       // the door glass in a black border
    outBox(doorBox, 12, -8, d1 - 80, d1, x0 + 10, x1 - 10, 'glassBlack');
    outBox(doorBox, 12, -8, d0, d0 + 70, x0 + 10, x1 - 10, 'glassBlack');
    outBox(doorBox, 12, -8, d0 + 70, d1 - 80, x0 + 10, x0 + 70, 'glassBlack');
    outBox(doorBox, 12, -8, d0 + 70, d1 - 80, x1 - 70, x1 - 10, 'glassBlack');
    cylinder(10, x1 - x0 - 140, 'steelPolished', [xc, face - 48, d1 - 40], X, 24, 'door');   // bar handle
    for (const a of [x0 + 80, x1 - 80]) cylinder(7, 36, 'steelPolished', [a, face - 28, d1 - 40], FRONT, 16, 'door');
  } else {
    fascia(x0, door.x0 - 2, h0, h1); fascia(door.x1 + 2, x1, h0, h1); fascia(door.x0 - 2, door.x1 + 2, h0, door.h0 - 2); fascia(door.x0 - 2, door.x1 + 2, door.h1 + 2, h1);
    const panelLeft = door.x1 + 3;
    for (const [a0, a1, lo, hi] of [[x0, door.x0 - 2, h0, h1], [door.x1 + 2, x1, h0, h1], [door.x0 - 2, door.x1 + 2, h0, door.h0 - 2], [door.x0 - 2, door.x1 + 2, door.h1 + 2, h1]]) {
      outBox(fixedBox, 4, 6, lo, hi, a0, a1, 'blackMetal');
    }
    outBox(fixedBox, 10, -4, h0 + 10, h1 - 10, panelLeft + 8, x1 - 10, 'glassBlack');
    text('0:45', 90, 28, [(panelLeft + x1) / 2, face - 10.5, h1 - 70]);
    cylinder(14, 4, 'steelPolished', [(panelLeft + x1) / 2, face - 12, h0 + 90], FRONT, 32);
    const { x0: a0, x1: a1, h0: lo, h1: hi } = door, f = 40;
    outBox(doorBox, 10, -8, lo + f, hi - f, a0 + f, a1 - f, 'smokedGlass');
    outBox(doorBox, 12, -8, hi - f, hi, a0, a1, 'glassBlack');
    outBox(doorBox, 12, -8, lo, lo + f, a0, a1, 'glassBlack');
    outBox(doorBox, 12, -8, lo + f, hi - f, a0, a0 + f, 'glassBlack');
    outBox(doorBox, 12, -8, lo + f, hi - f, a1 - f, a1, 'glassBlack');
  }
  return D.S;
}

/* ---------- a sink in its worktop cut-out: rim, bowl (its drain: the trap's, as its maker draws it). h: the bowl's bottom 0,
   the worktop's top at the bowl's height + its wall, the rim on it ---------- */
/** @param {any} A */
function sink(A) {
  const rim = A.rim, wall = A.wall, top = A.bowl.height + wall, sinkX = A.body.width / 2, sy = -A.body.depth / 2;
  const D = describe([A.body.width, A.body.depth, top + rim]), g = (/** @type {Box} */ b) => D.box(b, 'granite');
  D.S.anchor = [sinkX, sy, top];   // its middle, on the worktop
  const s0 = 0, s1 = A.body.width, sy0 = -A.body.depth, sy1 = 0;   // its front, its back
  const b0 = sinkX - A.bowl.width / 2, b1 = sinkX + A.bowl.width / 2, by0 = sy - A.bowl.depth / 2, by1 = sy + A.bowl.depth / 2, bottom = top - A.bowl.height;
  for (const [x0, x1, y0, y1] of [[s0, s1, by1 + wall, sy1], [s0, s1, sy0, by0 - wall], [s0, b0 - wall, by0 - wall, by1 + wall], [b1 + wall, s1, by0 - wall, by1 + wall]]) g([x0, x1, y0, y1, top, top + rim]);   // the rim
  g([b0 - wall, b0, by0 - wall, by1 + wall, bottom, top + rim]); g([b1, b1 + wall, by0 - wall, by1 + wall, bottom, top + rim]);   // the bowl walls
  g([b0, b1, by1, by1 + wall, bottom, top + rim]); g([b0, b1, by0 - wall, by0, bottom, top + rim]);
  g([b0 - wall, b1 + wall, by0 - wall, by1 + wall, bottom - wall, bottom]);   // the bowl bottom
  return D.S;
}

/* ---------- an induction hob: the glass on the worktop, the body in the cut-out under it. h: the body 0 … its height (the
   worktop's top), the glass on it ---------- */
/** @param {any} A */
function hob(A) {
  const gw = A.glass.width, gd = A.glass.depth, bh = A.body.height, xc = gw / 2, h = bh;
  const D = describe([gw, gd, bh + 5]);
  D.S.anchor = [xc, -gd / 2, bh];   // its middle, on the worktop
  /** @type {Box} */
  const body = [xc - A.body.width / 2, xc + A.body.width / 2, -gd / 2 - A.body.depth / 2, -gd / 2 + A.body.depth / 2, 0, bh];
  D.box([0, gw, -gd, 0, h, h + 5], 'glassBlack');
  D.box(body, 'applianceBody');
  for (const [dx, y, radius] of [[-150, -140, 100], [150, -140, 85], [-150, -370, 85], [150, -370, 110]]) {
    D.add({ form: 'ring', radius: [radius - 3, radius], segments: 64, material: 'ringGrey', at: [xc + dx, y, h + 5.5], axis: H });   // cooking zones
  }
  D.add({ form: 'plane', size: [220, 30], material: 'ringGrey', at: [xc, -490, h + 5.5], axis: H });   // the slider
  return D.S;
}

/* ---------- a chimney hood on the wall: y 0 at the wall, its front at negative y; h: its lowest point 0, the chimney up to the size's top (the
   ceiling). options.worktop: how far below its lowest point the worktop is, where its lights point ---------- */
/** @param {any} A @param {Vec | undefined} size @param {ShapeOptions} options */
function hood(A, size, { worktop }) {
  if (worktop === undefined) throw new Error('shapes: a hood needs options.worktop');
  const bottom = 2, { width: w, height: bh, depth: d } = A.body, { width: cw, depth: cd } = A.chimney, xc = w / 2;
  const top = Math.max(size ? size[2] : 0, bottom + bh), D = describe([w, d, top]);
  D.S.anchor = [xc, 0, bottom];   // its middle, at the wall, its lowest point
  const prof = [[0, bottom + bh], [-110, bottom + bh], [-d, bottom + 40], [-d, bottom], [0, bottom]];   // (y, h), counterclockwise seen along x: an angled glass front
  D.add({ form: 'extrude', outline: prof, at: [0, 0, 0], axis: X, length: w, material: 'glassBlack', ends: 'blackMetal' });
  D.box([xc - w / 2 + 20, xc + w / 2 - 20, 20 - d, -20, bottom - 1, bottom], 'ovenInside');   // the filter
  if (top > bottom + bh) D.box([xc - cw / 2, xc + cw / 2, -cd, 0, bottom + bh, top], 'blackMetal');   // the chimney
  const angle = Math.atan2(bh - 40, d - 110);
  D.add({ form: 'plane', size: [200, 12], material: 'led', at: [xc, -(d - (d - 110) * 0.18 + Math.sin(angle) * 1.2), bottom + 40 + (bh - 40) * 0.18 + Math.cos(angle) * 1.2], axis: [0, -Math.sin(angle), Math.cos(angle)] });
  for (const x of [xc - 150, xc + 150]) {
    D.add({ form: 'plane', size: [160, 12], material: 'led', at: [x, 90 - d, bottom - 1.5], axis: DOWN });
    D.S.lights.push({ kind: 'spot', color: '#fff0dc', intensity: 4.5, distance: 0, angle: 1.05, penumbra: 0.8, decay: 2, at: [x, 90 - d, bottom - 5], target: [x, 170 - d, -worktop], shadow: false });
  }
  return D.S;
}

/* ---------- a built-in fridge-freezer: the body, open at its door plane, its doors in front of it. Its doors (movers 'freezer'
   and 'fridge') turn on the hand's side by the maker's angle and carry the cabinet fronts. options.hand: the fronts' hinges ---------- */
/** @param {any} A @param {ShapeOptions} options */
function fridgeFreezer(A, { hand = 'right' }) {
  const { width: w, height: h1, depth } = A.body, front = -depth, doorPlane = front + A.doorDepth, x0 = 0, x1 = w, h0 = 0;
  const D = describe([w, depth, h1]), f = (/** @type {Box} */ b, /** @type {string} */ m) => D.box(b, m);
  D.S.anchor = [w / 2, front, 0];   // its middle, at its front, on the board under it
  D.openFront([x0, x1, doorPlane, 0, h0, h1], 24, 'fridgeWhite');
  const split = h0 + (A.doors.freezer.top + A.doors.fridge.bottom) / 2, top = h1 - 24, lo = split + 14;
  f([x0 + 24, x1 - 24, doorPlane, -42, split - 14, split + 14], 'fridgeWhite');
  for (const k of [0.34, 0.56, 0.78]) { const lift = lo + (top - lo) * k; f([x0 + 26, x1 - 26, front + 124, -44, lift, lift + 5], 'glassShelf'); }
  f([x0 + 40, x1 - 40, front + 134, -60, lo + 8, lo + 190], 'frost');
  const f0 = h0 + 24, f1 = split - 14, dh = (f1 - f0) / 3;
  for (let j = 0; j < 3; j++) f([x0 + 34, x1 - 34, front + 84, -50, f0 + j * dh + 8, f0 + (j + 1) * dh - 8], 'frost');
  f([x0 + 140, x1 - 140, -316, -226, top - 5, top], 'led');
  for (const m of ['freezer', 'fridge']) D.S.movers.push({ id: m, pivot: [hand === 'left' ? x0 : x1, front, 0], axis: H, sign: hand === 'left' ? -1 : 1, travel: A.doors.angle });
  for (const freezer of [true, false]) {
    const Dr = freezer ? A.doors.freezer : A.doors.fridge, d0 = h0 + Dr.bottom, d1 = h0 + Dr.top, m = freezer ? 'freezer' : 'fridge';
    D.box([x0, x1, front + 2, doorPlane, d0, d1], 'fridgeWhite', m);
    if (!freezer) for (const k of [0.25, 0.5, 0.75]) { const lift = d0 + (d1 - d0) * k; D.box([x0 + 55, x1 - 55, doorPlane, doorPlane + 54, lift, lift + 80], 'frost', m); }
  }
  return D.S;
}

/* ---------- a built-in dishwasher: the tub and racks stand, its door turns on its bottom edge. h: its base 0 … the door's
   bottom, the body over it ---------- */
/** @param {any} A */
function dishwasher(A) {
  const { width: w, height: bodyTop, depth } = A.body, front = -depth, db = bodyTop - A.door.height, xc = w / 2, t0 = db, t1 = bodyTop - 6;
  const D = describe([w, depth, bodyTop]);
  D.S.anchor = [xc, front, 0];   // its middle, at its front, on the floor (its feet)
  D.S.movers.push({ id: 'door', pivot: [0, front, db], axis: X, sign: 1, travel: A.door.angle });
  D.openFront([3, w - 3, front + 24, -8, t0, t1], 2, 'steelPolished');                 // the tub
  for (const [lo, hi] of [[t0 + 80, t0 + 220], [t1 - 380, t1 - 250]]) D.openTop([29, w - 29, front + 50, -40, lo, hi], 3, 'wire');   // racks
  D.box([xc - 200, xc + 200, front / 2 - 25, front / 2 + 25, t0 + 63, t0 + 71], 'steelPolished');   // spray arm
  D.box([0, w, front, front + 22, db, bodyTop - 6], 'steelPolished', 'door');           // the appliance door
  D.box([0, w, front, front + 22, bodyTop - 6, bodyTop], 'glassBlack', 'door');         // its control strip
  return D.S;
}

/* ---------- a coffee machine standing on a shelf ---------- */
/** @param {any} A */
function coffeeMachine(A) {
  const { width: w, height: bh, depth: d } = A.body, x0 = 0, x1 = w, xc = w / 2, y0 = -d, y1 = 0, h = 0, top = h + bh, head = top - 115, fp = y0 + 45;   // y0 its front, y1 its back
  const D = describe([w, d, bh]), c = (/** @type {Box} */ b, /** @type {string} */ m) => D.box(b, m), { cylinder } = D;
  D.S.anchor = [xc, y0, h];   // its middle, at its front, on the shelf
  c([x0, x1, fp, y1, h, top], 'blackMetal');                                        // body
  c([x0, x0 + 28, y0, fp, h, head], 'steelPolished'); c([x1 - 28, x1, y0, fp, h, head], 'steelPolished');   // front side columns
  c([x0, x1, y0, fp, head, top], 'steelPolished');                                  // head with the controls
  c([x0 + 18, x1 - 18, y0 - 2, y0, head + 28, top - 14], 'glassBlack');
  D.text('ESPRESSO', 110, 30, [xc, y0 - 2.5, top - 40]);
  for (let i = 0; i < 4; i++) cylinder(6, 3, 'steelPolished', [x0 + 50 + i * (w - 100) / 3, y0 - 3, head + 40], FRONT, 16);
  c([x0 + 28, x1 - 28, fp - 3, fp, h + 32, head], 'ovenInside');                    // brew recess
  c([xc - 32, xc + 32, y0 + 8, fp, head - 34, head], 'steelPolished');              // spout unit
  for (const dx of [-12, 12]) cylinder(5, 16, 'steelPolished', [xc + dx, y0 + 24, head - 42], H, 12);
  c([x0 + 6, x1 - 6, y0 - 6, fp + 60, h, h + 30], 'steelPolished');                 // drip tray
  c([x0 + 22, x1 - 22, y0 + 4, fp + 40, h + 30, h + 32], 'zinc');
  cylinder(32, 62, 'fridgeWhite', [xc, y0 + 26, h + 63], H, 28);                    // a cup
  c([xc - 70, xc + 70, y1 - 190, y1 - 30, top, top + 6], 'blackMetal');             // bean container lid
  cylinder(5, 150, 'steelPolished', [x1 + 10, y0 + 40, head - 60], H, 12);          // steam wand
  cylinder(8, 20, 'blackMetal', [x1 + 10, y0 + 40, head + 20], H, 16);
  return D.S;
}

/* ---------- an air fryer standing on a shelf: its body, its drawer (the basket) at the front, the controls on top ---------- */
/** @param {any} A */
function airFryer(A) {
  const { width: w, height: bh, depth: d } = A.body, xc = w / 2, y0 = -d, y1 = 0, top = bh, drawerTop = Math.round(bh * 0.55), fd = 150;   // y0 its front, y1 its back
  const D = describe([w, d, bh]), c = (/** @type {Box} */ b, /** @type {string} */ m) => D.box(b, m), { cylinder } = D;
  D.S.anchor = [xc, y0, 0];   // its middle, at its front, on the shelf
  c([0, w, y0 + fd, y1, 0, top], 'blackMetal');                                   // body
  c([12, w - 12, y0 + 20, y0 + fd, 8, top - 40], 'blackMetal');                    // the rounded front of the body
  c([20, w - 20, y0 + 30, y0 + 50, 12, drawerTop], 'blackMetal');                  // the drawer's front
  c([xc - 45, xc + 45, y0, y0 + 30, drawerTop - 70, drawerTop - 40], 'steelPolished');   // its handle, within the depth
  c([30, w - 30, y0 + 20, y0 + 100, top - 40, top], 'glassBlack');                 // the control panel, sloping to the front
  D.text('AIRFRYER', 90, 18, [xc, y0 + 19.5, top - 20]);
  cylinder(14, 4, 'steelPolished', [xc, y0 + 60, top], H, 20);                     // the dial
  for (const dx of [-0.3, 0.3]) c([xc + dx * w - 40, xc + dx * w + 40, y1 - 60, y1 - 20, top, top + 2], 'steelPolished');   // air outlets
  return D.S;
}

/* ---------- a basin standing on a top: its walls, its bottom, a shelf at the back for the tap ---------- */
/** @param {any} A */
function basin(A) {
  const { width: w, depth: d, height: h } = A.body, t = A.wall, key = A.material, s1 = A.shelf;
  const D = describe([w, d, h]), g = (/** @type {Box} */ b) => D.box(b, key);
  D.S.anchor = [w / 2, 0, 0];   // its middle, at its back, on the top
  g([0, w, -s1, 0, 0, h]);                           // the shelf at the back, the tap's
  g([0, w, -d, t - d, 0, h]);                        // the front wall
  g([0, t, t - d, -s1, 0, h]); g([w - t, w, t - d, -s1, 0, h]);   // the side walls
  g([t, w - t, t - d, -s1, 0, t]);                   // the bottom
  D.cylinder(21, 3, key, [w / 2, -(s1 + d) / 2, t + 1.5], H, 32);   // the plug, in the basin's colour
  return D.S;
}

/* ---------- a basin tap: its body, the spout toward the front, the lever toward the back; in the fittings' metal ---------- */
/** @param {any} A */
function basinTap(A) {
  const x = 25, y = -65, D = describe([50, -y + A.spout, A.height]), { cylinder } = D;
  D.S.anchor = [x, y, 0];   // its axis, on the basin
  cylinder(25, 6, 'metal', [x, y, 3], H, 32);
  cylinder(18, A.height - 30, 'metal', [x, y, (A.height - 30) / 2], H, 32);
  cylinder(9, A.spout, 'metal', [x, y - A.spout / 2, A.height - 40], FRONT, 20);
  cylinder(6, 70, 'metal', [x, y + 30, A.height - 10], FRONT, 16);   // the lever
  return D.S;
}

/* ---------- a kitchen tap on the worktop, as its maker draws it: its body on the worktop, the tube leaning forward to its bend,
   the spout over the sink (toward the front), the lever at its side; in the fittings' metal. Its zero: the back of its body,
   on the worktop ---------- */
/** @param {any} A */
function kitchenTap(A) {
  const r = A.base.diameter / 2, rt = A.tube / 2, back = A.length - A.spout.reach, x = r, y = -back, top = A.height - rt;
  const D = describe([A.base.diameter + 12, A.length, A.height]), { cylinder } = D;
  D.S.anchor = [x, y, 0];   // its axis, on the worktop
  cylinder(r, A.base.height, 'metal', [x, y, A.base.height / 2], H, 32);   // the body
  const dy = A.bend, dh = top - A.base.height, l = Math.hypot(dy, dh);
  cylinder(rt, l, 'metal', [x, y - dy / 2, A.base.height + dh / 2], [0, -dy / l, dh / l], 24);   // the tube, leaning to its bend
  cylinder(rt, A.spout.reach - dy, 'metal', [x, y - (dy + A.spout.reach) / 2, top], FRONT, 24);   // the spout
  cylinder(rt * 0.8, top - A.spout.height, 'metal', [x, y - A.spout.reach, (top + A.spout.height) / 2], H, 24);   // its head, down to the outlet
  D.box([2 * r, 2 * r + 12, y - A.lever.length + 9, y + 9, A.lever.height - 18, A.lever.height], 'metal');   // the lever, at the side
  return D.S;
}

/* ---------- a sink's trap, as its maker draws it: the drain in the bowl, the arm back to the trap, the trap's body down to its
   bottom, the outlet toward the wall and the pipe into it. Its zero: the trap's bottom, at the wall (y 0, the drain at negative y), at its left.
   options.drop: from the drain's rim to the trap's bottom, options.reach: from the drain's axis to the trap's, both within the
   maker's ranges; options.toWall: the pipe from the outlet to the wall ---------- */
/** @param {any} A @param {ShapeOptions} options */
function trap(A, { drop = A.drop[0], reach = A.reach[0], toWall = 0 }) {
  const R = A.drain.diameter / 2, ro = A.outlet.diameter / 2, rs = A.outlet.socket / 2, rb = 30, x = R;
  const yr = -(toWall + A.outlet.length), yd = yr - reach, arm = drop - 45;
  const D = describe([2 * R, -yd + R, drop]), { cylinder } = D;
  D.S.anchor = [x, yd, drop];   // the drain's axis, on the bowl's bottom
  cylinder(R, 4, 'pipe', [x, yd, drop + 2], H, 32);   // the drain's rim, on the bowl's bottom (no face in its plane)
  cylinder(35, 5, 'ovenInside', [x, yd, drop + 2.5], H, 24);   // its opening, over the rim
  cylinder(35, 60, 'pipe', [x, yd, drop - 34], H, 24);   // its body, under the bowl
  cylinder(ro, reach, 'pipe', [x, (yd + yr) / 2, arm], FRONT, 16);   // the arm, back to the trap
  cylinder(rb, arm + ro, 'pipe', [x, yr, (arm + ro) / 2], H, 24);   // the trap's body, down to its bottom
  cylinder(ro, A.outlet.length, 'pipe', [x, yr + A.outlet.length / 2, A.outlet.height], FRONT, 16);   // the outlet
  if (toWall > 0) cylinder(rs, toWall, 'pipe', [x, -toWall / 2, A.outlet.height], FRONT, 16);   // the pipe into the wall
  return D.S;
}

/* ================= THE FITTINGS: drawn round their anchor (0, 0, 0), then settled (settle) ================= */

/** the box a part takes @param {Part} p @returns {number[]} */
function extent(p) {
  if (p.box) return p.box;
  const at = /** @type {number[]} */ (p.at), r = /** @type {number[]} */ (p.radius)[0], half = /** @type {number} */ (p.length) / 2, axis = /** @type {number[]} */ (p.axis);
  return [0, 1, 2].flatMap(i => { const d = Math.abs(axis[i]) > 0.5 ? half : r; return [at[i] - d, at[i] + d]; });
}
/** a shape drawn round its anchor: moved to its zero (its left, its back, its bottom: the least x and h, the most y), its size its parts' box @param {Shape} S @returns {Shape} */
function settle(S) {
  const boxes = S.parts.map(extent), lo = [0, 1, 2].map(i => Math.min(0, ...boxes.map(b => b[2 * i]))), hi = [0, 1, 2].map(i => Math.max(0, ...boxes.map(b => b[2 * i + 1])));
  const zero = [lo[0], hi[1], lo[2]];
  for (const p of S.parts) {
    if (p.box) p.box = [p.box[0] - zero[0], p.box[1] - zero[0], p.box[2] - zero[1], p.box[3] - zero[1], p.box[4] - zero[2], p.box[5] - zero[2]];
    if (p.at) p.at = p.at.map((v, k) => v - zero[k]);
  }
  for (const o of S.holes || []) o.at = o.at.map((v, k) => v - zero[k]);
  S.size = [0, 1, 2].map(i => Math.max(hi[i] - lo[i], 1));
  S.anchor = zero.map(v => -v);
  return S;
}
/** @type {Record<string, string>} a hole's marker, by its kind */
const MARKER = { cup: 'markerHinge', plate: 'markerHinge', bumper: 'markerHinge', runner: 'markerRunner', shelfPin: 'markerShelfPin', handle: 'markerHandle' };
/**
 * A hole a fitting needs drilled (types.js: Hole) and its marker: a disc on the drilled face, 0.6 proud; a small one 12 across.
 * @param {ReturnType<typeof describe>} D @param {string} kind  of MARKER @param {Vec} at  its centre on the face @param {number} diameter @param {number} depth
 * @param {Vec} axis  into the part @param {string} [mover]  it moves with (a hole in a door)
 */
const marker = (D, kind, at, diameter, depth, axis, mover) => {
  /** @type {any} */ (D.S.holes).push({ kind, diameter, depth, at, axis, ...(mover ? { mover } : {}) });
  const r = Math.max(diameter / 2, 6);
  D.add({ form: 'cylinder', radius: [r, r], length: 1, material: MARKER[kind], at: at.map((v, k) => v - 0.6 * axis[k]), axis: axis.map(Math.abs), segments: 20, layer: 'holes' }, mover);
};

/* ---------- a concealed hinge: its mounting plate and arm on the carcass's side, its cup in the door; their holes. Anchor: the
   side's face, the carcass's front, the hinge's height. options.hand: the side it is on (left: the carcass inside toward +x),
   gap: the door's back before the carcass's front, edge: the door's hinged edge from the side's face, inward (its cup the maker's
   fromEdge in from it) ---------- */
/** @param {any} A @param {ShapeOptions} options */
function hinge(A, { hand = 'left', gap = 2, edge = 0 }) {
  const D = describe([1, 1, 1]), s = hand === 'right' ? -1 : 1;
  /** @param {number} a @param {number} b @returns {[number, number]} */
  const x = (a, b) => s > 0 ? [a, b] : [-b, -a];
  const P = A.plate, ph = P.height / 2, rc = A.cup.diameter / 2, cx = s * (edge + A.cup.fromEdge);
  D.box([...x(0, P.thickness), P.fromFront[0], P.fromFront[1], -ph, ph], 'zinc');     // the mounting plate, behind the carcass's front
  D.box([...x(3, 20), 2, 70, -9, 9], 'zinc');                                      // the arm
  D.cylinder(rc - 0.5, A.cup.inDoor, 'zinc', [cx, -(gap + A.cup.inDoor / 2), 0], FRONT, 20, 'door');  // the cup, in the door: it turns with it (the door's mover, round the hinge)
  D.cylinder(24, 1.5, 'zinc', [cx, 1, 0], FRONT, 20, 'door');
  for (const dh of [-P.holes.spacing / 2, P.holes.spacing / 2]) marker(D, 'plate', [0, P.holes.fromFront, dh], P.holes.diameter, P.holes.depth, [-s, 0, 0]);
  marker(D, 'cup', [cx, -gap, 0], A.cup.diameter, A.cup.depth, FRONT, 'door');
  return settle(D.S);
}
/* ---------- a door's bumper in the carcass's front edge, up to the door; its hole. Anchor: its axis at the carcass's front.
   options.gap: the door's back before the carcass's front ---------- */
/** @param {any} A @param {ShapeOptions} options */
function bumper(A, { gap = 2 }) {
  const D = describe([1, 1, 1]), r = A.hole.diameter / 2;
  D.cylinder(r + 1.5, gap - 0.2, 'gasket', [0, -(gap - 0.2) / 2, 0], FRONT);
  marker(D, 'bumper', [0, 0, 0], A.hole.diameter, A.hole.depth, [0, 1, 0]);
  return settle(D.S);
}
/* ---------- a drawer system's metal: its runners on the carcass's sides, its sides, a D drawer's gallery rails, an inner drawer's
   front and its cutlery insert; the runners' holes. Anchor: the carcass's inner left side, its back, the drawer's bottom.
   options.width: between the carcass's sides; depth: the carcass's inside, back to front ---------- */
/** @param {any} A @param {ShapeOptions} options */
function drawerSystem(A, { width = 564, depth = 550 }) {
  const D = describe([1, 1, 1]), s0 = A.sideFromCarcass, s1 = s0 + A.sideThickness, y0 = A.fromFront - depth, y1 = -A.fromBack, top = A.box.sideHeight - 4;   // y0 its front, y1 its back
  const hb = A.holes.belowDrawer;   // the runners drawn round the row of their holes, under the drawer's bottom (no higher than it)
  for (const [a, b] of [[0, s0], [width - s0, width]]) D.add({ form: 'box', box: [a, b, y0 - 2, y1, -hb - 6, Math.min(-hb + 6, 0)], material: 'zinc', layer: 'hardware' });   // the runners
  for (const [a, b] of [[s0, s1], [width - s1, width - s0]]) D.box([a, b, y0, y1, -4, top], 'drawerSide');   // the sides
  for (const x of [0, width]) for (const f of A.holes.fromFront) marker(D, 'runner', [x, f - depth, -A.holes.belowDrawer], A.holes.diameter, A.holes.depth, [x ? 1 : -1, 0, 0]);
  if (A.gallery) for (const [a, b] of [[28, 32], [width - 32, width - 28]]) D.box([a, b, 24 - depth, -46, top, top + 64], 'drawerSide');   // gallery rails
  if (A.inner) {   /* an inner drawer: its front and the cutlery insert in it */
    D.box([s1, width - s1, y0 + 2, y0 + 16, -4, top], 'drawerSide');
    const x0 = 40, x1 = width - 40, ya = 44 - depth, yb = -76, inset = s1 - 40;   // the insert, its front to its back
    for (let j = 1; j < 5; j++) { const x = x0 + inset + (x1 - x0 - 2 * inset) * j / 5; D.box([x - 3, x + 3, ya, yb, 16, 66], 'insertGrey'); }
    D.box([x0, x1, ya, yb, 16, 20], 'insertGrey');
  }
  return settle(D.S);
}
/* ---------- waste bins in a drawer, side by side, 10 apart, open at the top. Anchor: the drawer's inner left, the carcass's
   back, the drawer's bottom board's top. options.width, depth: the carcass's inside ---------- */
/** @param {any} A @param {ShapeOptions} options */
function bins(A, { width = 564, depth = 550 }) {
  const D = describe([1, 1, 1]), x0 = 45, x1 = width - 45, yf = 40 - depth, yk = -66, h1 = A.height, bw = (x1 - x0 - 10 * (A.count - 1)) / A.count;   // yf its front, yk its back
  for (let j = 0; j < A.count; j++) {
    const a = x0 + j * (bw + 10), b = a + bw;
    /** @type {Box[]} */
    const parts = [[a, a + 4, yf, yk, 0, h1], [b - 4, b, yf, yk, 0, h1], [a + 4, b - 4, yk - 4, yk, 0, h1], [a + 4, b - 4, yf, yf + 4, 0, h1], [a + 4, b - 4, yf + 4, yk - 4, 0, 4]];
    for (const q of parts) D.box(q, 'binGrey');
  }
  return settle(D.S);
}
/* ---------- a pair of ball runners beside a drawer's box, on the row of their holes (holes.aboveBottom over the box's bottom);
   the holes in the carcass's sides (or a spacer), fromFront from the runners' front. Anchor: the box's left, its back, its
   bottom. options.width: the box's width ---------- */
/** @param {any} A @param {ShapeOptions} options */
function ballRunners(A, { width = 500 }) {
  const D = describe([1, 1, 1]), h = A.holes.aboveBottom;
  for (const [a, b] of [[-A.clearance, 0], [width, width + A.clearance]]) D.box([a, b, -A.length, 0, h - A.height / 2, h + A.height / 2], 'zinc');
  for (const [x, s] of [[-A.clearance, -1], [width + A.clearance, 1]]) for (const f of A.holes.fromFront.filter((/** @type {number} */ f) => f < A.length)) marker(D, 'runner', [x, f - A.length, h], A.holes.diameter, A.holes.depth, [s, 0, 0]);
  return settle(D.S);
}
/* ---------- a pull-out shelf's runners, between it and the sides (or a spacer); their holes. Anchor: the shelf's left, the
   carcass's front, the shelf's bottom. options.width: the shelf's; left, right: from it to the side on each hand ---------- */
/** @param {any} A @param {ShapeOptions} options */
function pullOutRunners(A, { width = 500, left = 5, right = 5 }) {
  const D = describe([1, 1, 1]);
  for (const [a, b, side] of [[-left, 0, -left], [width, width + right, width + right]]) {
    D.box([a, b, 0, A.length, -14, 0], 'zinc');   // behind the carcass's front
    for (const f of A.holes.fromFront) marker(D, 'runner', [side, f, -A.holes.belowShelf], A.holes.diameter, A.holes.depth, [side > 0 ? 1 : -1, 0, 0]);
  }
  return settle(D.S);
}
/* ---------- a shelf pin under a shelf, in the side; its hole. Anchor: the side's face, the pin's axis, the shelf's underside.
   options.hand: the side (left: the inside toward +x) ---------- */
/** @param {any} A @param {ShapeOptions} options */
function shelfPin(A, { hand = 'left' }) {
  const D = describe([1, 1, 1]), r = A.hole.diameter / 2, h = -A.belowShelf;
  const [x0, x1] = hand === 'right' ? [-8, 0] : [0, 8];
  D.box([x0, x1, -r, r, h - r, h + r], 'zinc');
  marker(D, 'shelfPin', [0, 0, h], A.hole.diameter, A.hole.depth, [hand === 'right' ? 1 : -1, 0, 0]);
  return settle(D.S);
}
/* ---------- a cup handle: a flange on the front, the shell over it open toward the hand (lying: down; on a side, toward the
   edge), in the fittings' metal; its holes through the front. Anchor: its middle on the front's face. options.hand: lying, left
   or right (the edge it is by); front: the front's thickness. Its holes drilled from the front's face, under the flange ---------- */
/** @param {any} A @param {ShapeOptions} options */
function cupHandle(A, { hand = 'lying', front = 19 }) {
  const D = describe([1, 1, 1]), L = A.length / 2, W = A.width / 2, d = A.depth, s = 3;
  /** a box in the handle's axes (u along it, w out of the front: −y, v across it, the shell's open side at −v) @param {Box} b @returns {Box} */
  const at3 = ([u0, u1, w0, w1, v0, v1]) => hand === 'lying' ? [u0, u1, -w1, -w0, v0, v1] : hand === 'left' ? [v0, v1, -w1, -w0, u0, u1] : [-v1, -v0, -w1, -w0, u0, u1];
  const shell = (/** @type {Box} */ b) => D.box(at3(b), 'metal');
  shell([-L, L, 0, s, -W, W]);              // the flange, on the front
  shell([-L, L, s, d, W - s, W]);           // the shell's back, over the hand
  shell([-L, L, d - s, d, -W, W]);          // its face
  for (const u of [-L, L - s]) shell([u, u + s, s, d - s, -W, W - s]);   // its ends
  for (const u of [-A.holes.spacing / 2, A.holes.spacing / 2]) { const [hx, , , , hh] = at3([u, u, 0, 0, 0, 0]); marker(D, 'handle', [hx, 0, hh], A.holes.diameter, front, BACK); }
  return settle(D.S);
}
/* ---------- a leg under a carcass: its column and its foot. Anchor: its axis on the floor. options.height: the carcass's bottom ---------- */
/** @param {any} A @param {ShapeOptions} options */
function leg(A, { height = 150 }) {
  const D = describe([1, 1, 1]);
  D.cylinder(A.radius, height - A.footHeight, 'foot', [0, 0, A.footHeight + (height - A.footHeight) / 2], H, 20);
  D.cylinder(A.footRadius, A.footHeight, 'foot', [0, 0, A.footHeight / 2], H, 20);
  return settle(D.S);
}
/* ---------- a grille in the plinth: its frame and slats, as wide as the room allows. Anchor: its middle, on the plinth's face,
   its bottom. options.width: the most it may be ---------- */
/** @param {any} A @param {ShapeOptions} options */
function plinthGrille(A, { width = A.width }) {
  const D = describe([1, 1, 1]), w = Math.min(A.width, width), g0 = -w / 2, t = A.height, z = (/** @type {Box} */ q) => D.box(q, 'zinc');
  z([g0, g0 + w, -3, 0, 0, 5]); z([g0, g0 + w, -3, 0, t - 5, t]); z([g0, g0 + 5, -3, 0, 5, t - 5]); z([g0 + w - 5, g0 + w, -3, 0, 5, t - 5]);
  for (let x = g0 + 17; x < g0 + w - 8; x += 12) z([x - 2, x + 2, -2, 0, 5, t - 5]);
  return settle(D.S);
}

/* ================= THE MAKERS' RULES: what a room asks of a product ================= */

/**
 * Where the hinges of a door go: by the door's height its count (perDoor), fromEnd from its ends, evenly between; one at a
 * shelf moved over it (half its board and aboveShelf over its middle), then up a millimetre at a time till its plate's holes
 * miss the shelf pins' holes (1 between their edges) and it is clear of every shelf. null: the door is over the last row.
 * @param {any} A  the hinge @param {number} h0 @param {number} h1  the door's bottom and top @param {number[]} shelves  their middles @param {number} t  their thickness
 * @param {{ x: number, y: number, d: number }[]} [pins]  the shelf pins' holes in the side: from the carcass's front, their height, diameter
 * @returns {number[] | null}
 */
export function hingeHeights(A, h0, h1, shelves, t, pins = []) {
  const height = h1 - h0, row = A.perDoor.find((/** @type {any} */ r) => r.maxHeight === undefined || height <= r.maxHeight);
  if (!row) return null;
  const reach = t / 2 + A.aboveShelf, near = shelves.filter(s => s > h0 && s < h1), P = A.plate.holes;
  /** @param {number} h */
  const clear = h => near.every(s => Math.abs(h - s) >= reach)
    && [h - P.spacing / 2, h + P.spacing / 2].every(y => pins.every(p => Math.hypot(p.x - P.fromFront, p.y - y) >= (P.diameter + p.d) / 2 + 1));
  return Array.from({ length: row.count }, (_, j) => Math.round(h0 + A.fromEnd + ((height - 2 * A.fromEnd) * j) / (row.count - 1)))
    .map(h => {
      const hit = near.find(s => Math.abs(h - s) < reach);
      if (hit === undefined) return h;
      let up = Math.ceil(hit + reach);
      while (!clear(up) && up < h1) up++;
      return up;
    });
}
/** the depth of the post a hinge needs on a door short of the carcass's side @param {any} A */
export const hingePost = A => /** @type {number} */ (A.post);
/** how far it opens, as its maker gives it: a hinge its angle (degrees), a drawer's system or runners their length (mm: out all the way) @param {any} A @returns {number} */
export const travelOf = A => /** @type {number} */ (A.draw === 'hinge' ? A.angle : A.length);

/**
 * A drawer of a system: how high its bottom lies over the board under it (on the carcass's bottom, or over another), and its
 * boards (bottom, back) for an inside width, in the anchor's axes (the inner left side, the carcass's back, the bottom).
 * @param {any} A  the system @param {boolean} onBottom @param {number} width @param {number} tb  the boards' thickness
 */
export function systemDrawer(A, onBottom, width, tb) {
  const B = A.box, by0 = B.bottom.fromBack;
  return {
    lift: onBottom ? B.lift.bottom : B.lift.above,
    boards: [[B.bottom.inset / 2, width - B.bottom.inset / 2, by0, by0 + B.bottom.depth, 0, tb], [B.back.inset / 2, width - B.back.inset / 2, by0, by0 + tb, tb, tb + B.backHeight]]
  };
}
/** an inner drawer over a drawer of a system: its bottom over the outer's @param {any} outer @param {any} inner */
export const innerOver = (outer, inner) => /** @type {number} */ (outer.box.sideHeight + inner.inner.gap);
/** a system for a drawer: D for a front over frontAbove, else M @param {any} D @param {any} M @param {number} front @param {number} frontAbove */
export const systemFor = (D, M, front, frontAbove) => front > frontAbove ? D : M;

/** a drawer's box on runners: as long as they, their gap each side @param {any} A */
export const runnerFit = A => ({ length: /** @type {number} */ (A.length), gap: /** @type {number} */ (A.clearance) });
/**
 * A board as the cabinets cut it: its thickness, its depth (a worktop's, a strip's; a sheet's width), a shaker front's frame
 * (0: a plain board).
 * @param {any} A @returns {{ thickness: number, depth: number, frameWidth: number }}
 */
export const boardOf = A => ({ thickness: A.thickness, depth: A.depth || A.width, frameWidth: A.frameWidth || 0 });
/** a pull-out shelf on its runners: as long as they, their gap each side @param {any} A */
export const pullOutFit = A => ({ length: /** @type {number} */ (A.length), gap: /** @type {number} */ (A.clearance) });

/**
 * How an appliance sits where the room places it, from its anchor's height: its body's bottom and top, an oven's or a
 * microwave's fascia, a dishwasher's door, its feet; null: no appliance of a fit. What the documents give.
 * @param {any} A @param {ShapeOptions} [options]
 * @returns {{ feet?: number, bodyH0: number, bodyH1: number, fasciaH0?: number, fasciaH1?: number, doorH0?: number, doorH1?: number } | null}
 */
export function fitOf(A, { feet = 0 } = {}) {
  const B = A.body;
  switch (A.draw) {
    case 'oven': case 'microwave': return { feet, bodyH0: feet, bodyH1: feet + B.height, fasciaH0: feet + A.fascia.bottom, fasciaH1: feet + A.fascia.bottom + A.fascia.height };
    case 'fridgeFreezer': return { bodyH0: 0, bodyH1: B.height };
    case 'dishwasher': return { feet, bodyH0: 0, bodyH1: B.height, doorH0: B.height - A.door.height, doorH1: B.height };
    default: return null;
  }
}
/** the hole a sink, a hob needs in the worktop @param {any} A @returns {{ width: number, depth: number }} */
export const cutoutOf = A => A.cutout;
/** a sink's drain, from its anchor (its middle on the worktop) @param {any} A @returns {Vec} */
export const drainOf = A => [0, 0, -A.bowl.height];
/** a basin's hole (tap, drain), from its anchor (its middle at its back, on the top): over it, on the basin (before its back: −y) @param {any} A @param {string} kind @returns {Vec | undefined} */
export function holeOf(A, kind) { const h = A.holes.find((/** @type {any} */ o) => o.for === kind); return h && [h.along, -h.fromBack, A.body.height]; }
/**
 * How a trap fits under a drain y from the wall: as short as its maker allows; its outlet at the wall, a pipe to it beyond its
 * reach. null: the drain is too near the wall.
 * @param {any} A @param {number} y @returns {ShapeOptions | null}
 */
export function trapFit(A, y) {
  const reach = Math.min(y - A.outlet.length, A.reach[1]);
  return reach < A.reach[0] ? null : { drop: A.drop[0], reach, toWall: y - reach - A.outlet.length };
}

/**
 * How a board or a tile looks, for a view to draw: its photo (a decor's, a tile's face: a texture's key), else its colour; its
 * finish: decor, lacquer, matt, tile; a board's core, as its bare edge shows it: its colour, chipboard or fibre (none: no core).
 * @param {any} A @returns {{ finish: 'decor' | 'lacquer' | 'matt' | 'tile', texture?: string, color?: string, core?: { color: string, surface: string } }}
 */
export function lookOf(A) {
  if (A.group === 'tiles') return { finish: 'tile', texture: A.texture };
  const core = A.core ? { core: { color: A.core, surface: A.coreSurface || 'fibre' } } : {};
  return A.texture ? { finish: 'decor', texture: A.texture, ...core } : { finish: A.lacquered ? 'lacquer' : 'matt', color: A.color, ...core };
}

/**
 * A tile as laid: the size chosen (one of its formats, its length the longer side; none: its own), its joint.
 * null: not a tile, or a size it is not made in.
 * @param {any} A @param {number[]} [size] @returns {{ len: number, wid: number, joint: number } | null}
 */
export function tileOf(A, size) {
  if (A.group !== 'tiles') return null;
  const key = (/** @type {number[]} */ s) => [...s].sort((a, b) => a - b).join();
  if (size && !(Array.isArray(size) && size.length === 2 && formatsOf(A).some(f => key(f) === key(size)))) return null;
  const [len, wid] = size ? [Math.max(...size), Math.min(...size)] : [A.len, A.wid];
  return { len, wid, joint: A.joint };
}
/** the sizes a tile is made in, [a, b] each @param {any} A @returns {number[][]} */
export const formatsOf = A => (A.formats || [`${A.len}x${A.wid}`]).map((/** @type {string} */ f) => f.split('x').map(Number));
/** a product's body [width, depth, height], as a room may build it (its own sizes over the maker's) @param {any} A @param {{ width?: number, depth?: number, height?: number }} [own] @returns {number[]} */
export function bodyOf(A, own = {}) {
  const b = { ...A.body, ...Object.fromEntries(Object.entries(own).filter(([, v]) => v !== undefined)) };
  return [b.width, b.depth, b.height];
}

/** @type {Record<string, string[]>} what each drawing needs of its product */
const NEEDS = {
  oven: ['body.width', 'body.height', 'body.depth', 'fascia.width', 'fascia.height', 'fascia.thickness', 'fascia.bottom', 'door.hinge', 'door.angle', 'controlPanelHeight'],
  microwave: ['body.width', 'body.height', 'body.depth', 'fascia.width', 'fascia.height', 'fascia.thickness', 'fascia.bottom', 'door.hinge', 'door.angle', 'controlColumnWidth'],
  dishwasher: ['body.width', 'body.height', 'body.depth', 'door.height', 'door.angle'],
  fridgeFreezer: ['body.width', 'body.height', 'body.depth', 'doorDepth', 'doors.freezer.bottom', 'doors.freezer.top', 'doors.fridge.bottom', 'doors.fridge.top', 'doors.angle'],
  sink: ['body.width', 'body.depth', 'bowl.width', 'bowl.height', 'bowl.depth', 'rim', 'wall', 'cutout.width', 'cutout.depth'],
  hob: ['body.width', 'body.height', 'body.depth', 'glass.width', 'glass.depth', 'cutout.width', 'cutout.depth'],
  kitchenTap: ['height', 'length', 'base.diameter', 'base.height', 'tube', 'bend', 'spout.height', 'spout.reach', 'lever.height', 'lever.length'],
  trap: ['drain.diameter', 'drop', 'reach', 'outlet.height', 'outlet.length', 'outlet.diameter', 'outlet.socket'],
  basin: ['body.width', 'body.depth', 'body.height', 'wall', 'shelf', 'material', 'holes'],
  hinge: ['cup.diameter', 'cup.depth', 'cup.fromEdge', 'cup.inDoor', 'plate.height', 'plate.thickness', 'plate.fromFront', 'aboveShelf', 'plate.holes.diameter', 'plate.holes.depth',
    'plate.holes.fromFront', 'plate.holes.spacing', 'fromEnd', 'perDoor', 'post', 'angle'],
  bumper: ['hole.diameter', 'hole.depth'],
  drawerSystem: ['box.sideHeight', 'box.backHeight', 'box.bottom.inset', 'box.bottom.depth', 'box.bottom.fromBack', 'box.back.inset', 'box.lift.bottom', 'box.lift.above',
    'holes.diameter', 'holes.depth', 'holes.fromFront', 'holes.belowDrawer', 'sideFromCarcass', 'sideThickness', 'fromBack', 'fromFront', 'length'],
  ballRunners: ['length', 'height', 'clearance', 'holes.diameter', 'holes.depth', 'holes.fromFront', 'holes.aboveBottom'],
  pullOutRunners: ['length', 'clearance', 'holes.diameter', 'holes.depth', 'holes.fromFront', 'holes.belowShelf'],
  shelfPin: ['hole.diameter', 'hole.depth', 'belowShelf'],
  bins: ['count', 'height'],
  cupHandle: ['length', 'width', 'depth', 'holes.spacing', 'holes.diameter'],
  leg: ['radius', 'footRadius', 'footHeight'],
  plinthGrille: ['width', 'height'],
  towelRail: ['rail.radius', 'bracket.radius', 'bracket.at', 'inlet.radius', 'inlet.h0', 'inlet.h1', 'bar.radius', 'bar.length', 'bar.pitch', 'bar.groups'],
  wcFrame: ['plate.width', 'plate.height', 'plate.centre', 'plate.thickness', 'plate.slot', 'frame.profile', 'frame.fromWall', 'frame.rail',
    'cistern.inset', 'cistern.fromWall', 'cistern.h0', 'cistern.h1', 'feet.width', 'feet.fromWall', 'feet.height'],
  showerCorner: ['glass', 'front', 'width', 'side', 'fixed', 'height', 'door.angle', 'door.sign'],
  glassDoor: ['body.width', 'body.depth', 'body.height', 'material', 'angle'],
  showerSet: ['arm.x', 'arm.h', 'arm.reach', 'arm.rise', 'head.radius', 'thermostat.x0', 'thermostat.x1', 'thermostat.h', 'handset.x', 'handset.h'],
  floorTap: ['column.x', 'column.radius', 'column.height', 'plate.radius', 'spout.reach', 'spout.h'],
  bath: ['rim', 'floor', 'material'],
  wcBowl: ['rim', 'bolts.inset', 'bolts.h', 'material'],
  box: ['material'],
  pipe: ['segments', 'material'],
  riser: ['segments', 'socket.radius', 'socket.height', 'socket.at', 'material']
};
/** what a product lacks for its drawing: its dotted paths; none: [] @param {Product} product @returns {string[]} */
export function faultsOf(product) {
  const A = /** @type {any} */ (product);
  return (NEEDS[A.draw] || []).filter(path => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), A) === undefined);
}

/* ---------- the fixtures of a bathroom: x along the wall, y 0 at it, the fixture before it at negative y ---------- */
/* a mirror with its light: the glass on a frame of light */
/** @param {any} A @param {Vec} size */
function mirror(A, [w, d, h]) {
  const D = describe([w, d, h]);
  D.box([0, w, 8 - d, 0, 0, h], 'led');
  D.box([15, w - 15, -d, 8 - d, 15, h - 15], 'mirror');
  return D.S;
}
/* a wall cabinet: its carcass, open at the front, and its door */
/** @param {any} A @param {Vec} size */
function wallCabinet(A, [w, d, h]) {
  const D = describe([w, d, h]);
  D.openFront([0, w, 18 - d, 0, 0, h], 16, A.material);
  D.box([1, w - 1, -d, 18 - d, 1, h - 1], A.material);
  return D.S;
}
/* a glass door hung where the room hangs it (a niche): its pane, framed by the maker, the whole of its body; it turns about its
   edge on the hinges' side (options.hand: left, its x 0; right, its x = width), out to the front by its hinges' angle. A: body,
   material, angle */
/** @param {any} A @param {ShapeOptions} options */
function glassDoor(A, { hand }) {
  if (hand !== 'left' && hand !== 'right') throw new Error(`shapes: ${A.name}: a glass door needs its hand, left or right`);
  const { width: w, depth: d, height: h } = A.body, D = describe([w, d, h]);
  D.box([0, w, -d, 0, 0, h], A.material, 'door');
  D.S.movers.push({ id: 'door', pivot: [hand === 'left' ? 0 : w, -d, 0], axis: H, sign: hand === 'left' ? -1 : 1, travel: A.angle });
  return D.S;
}
/* a walk-in screen across the shower: a fixed pane at the end (x = w − fixed … w) and a door on it, turning about its inner
   edge; the profiles in the fittings' metal. options: opens 'in' or 'out', angle (degrees, 90 if none) */
/** @param {any} A @param {Vec} size @param {ShapeOptions} options */
function showerScreen(A, [w, d, h], { opens, angle }) {
  const D = describe([w, d, h]), t = 8, y0 = -d / 2 - t / 2, y1 = -d / 2 + t / 2, fx = w - A.fixed;
  D.box([fx, w, y0, y1, 0, h], 'glass');
  D.box([w - 12, w, -d, 0, 0, h], 'metal');         // the wall profile
  D.box([fx, w, -d, 0, 0, 12], 'metal');            // the bottom profile
  D.S.movers.push({ id: 'door', pivot: [fx - 5, -d / 2, 0], axis: H, sign: opens === 'in' ? 1 : -1, travel: angle || 90 });
  D.box([5, fx - 5, y0, y1, 5, h], 'glass', 'door');
  D.box([20, 40, y0 - 6, y1 + 6, 840, 1260], 'metal', 'door');   // the handle
  return D.S;
}
/* a linear drain: its frame and its grate (tiled over) */
/** @param {any} A @param {Vec} size */
function linearDrain(A, [w, d, h]) {
  const D = describe([w, d, h]);
  D.box([0, w, -d, 0, 0, h], 'steelPolished');
  return D.S;
}

/* ---------- the bathroom's drawings: each its form here, its sizes from the product (the maker's). x along the wall, y 0 at
   it, the fixture before it at negative y, h up from its bottom. 'metal': the fittings' metal; a product's own: its material ---------- */
/**
 * a cylinder: its middle, its axis, its length; its radius at its bottom, r0, and at its top, r1 (none: the same, straight)
 * @param {ReturnType<typeof describe>} D @param {Vec} at @param {Vec} axis @param {number} length @param {number} segments
 * @param {string} material @param {number} r0 @param {number} [r1]
 */
const cylinderOf = (D, at, axis, length, segments, material, r0, r1 = r0) => D.add({ form: 'cylinder', radius: [r0, r1], length, segments, material, at, axis });

/* a towel rail: two upright tubes (the rails) at its ends, held off the wall by two brackets each, fed from below; the bars
   between them in groups, pitch apart. A: rail {radius}, bracket {radius, at: heights}, inlet {radius, h0, h1}, bar {radius,
   length, pitch, groups: [h0, h1] each} */
/** @param {any} A @param {Vec} size */
function towelRail(A, [w, d, h]) {
  const D = describe([w, d, h]), { rail, bracket, inlet, bar } = A;
  for (const x of [rail.radius, w - rail.radius]) {
    cylinderOf(D, [x, -d, h / 2], H, h, 20, 'metal', rail.radius);
    for (const at of bracket.at) cylinderOf(D, [x, -d / 2, at], FRONT, d, 12, 'metal', bracket.radius);
    cylinderOf(D, [x, -d, (inlet.h0 + inlet.h1) / 2], H, inlet.h1 - inlet.h0, 12, 'metal', inlet.radius);
  }
  for (const [h0, h1] of bar.groups) for (let at = h0; at <= h1; at += bar.pitch) cylinderOf(D, [w / 2, -d, at], [-1, 0, 0], bar.length, 14, 'metal', bar.radius);
  return D.S;
}

/* a WC's frame in the wall: its button plate on the wall's face (its depth: from the frame's back to that face, as the scene
   places it), two posts, a rail and its top, the cistern between them, the feet. A: plate {width, height, centre, thickness,
   slot: [width, height]}, frame {profile, fromWall: [back, front], rail}, cistern {inset, fromWall, h0, h1}, feet {width,
   fromWall, height}. Distances from the wall: positive */
/** @param {any} A @param {Vec} size */
function wcFrame(A, [w, d, h]) {
  const D = describe([w, d, h]), { plate, frame, cistern, feet } = A, c = w / 2, t = frame.profile;
  /** @type {[number, number]} */
  const fy = [-frame.fromWall[1], -frame.fromWall[0]];
  D.box([c - plate.width / 2, c + plate.width / 2, -d - plate.thickness, -d, plate.centre - plate.height / 2, plate.centre + plate.height / 2], 'metal');
  D.box([c - plate.slot[0] / 2, c + plate.slot[0] / 2, -d - plate.thickness - 1, -d - plate.thickness, plate.centre - plate.slot[1] / 2, plate.centre + plate.slot[1] / 2], 'slot');
  D.box([0, t, ...fy, 0, h], 'frameSteel');
  D.box([w - t, w, ...fy, 0, h], 'frameSteel');
  D.box([0, w, ...fy, h - t, h], 'frameSteel');
  D.box([0, w, ...fy, frame.rail, frame.rail + t], 'frameSteel');
  D.box([cistern.inset, w - cistern.inset, -cistern.fromWall[1], -cistern.fromWall[0], cistern.h0, cistern.h1], 'cisternBlue');
  D.box([0, feet.width, -feet.fromWall[1], -feet.fromWall[0], 0, feet.height], 'frameSteel');
  D.box([w - feet.width, w, -feet.fromWall[1], -feet.fromWall[0], 0, feet.height], 'frameSteel');
  return D.S;
}

/* a corner shower: a fixed pane and a door along the front line (front from the wall), width long, a side pane along x = width,
   side long, a post in the corner, profiles at the walls, at the bottom and the top; the door turns on its hinges at the fixed
   pane's end. A: glass (thick), front, width (the front's, from the wall to the post), side (the side pane's, from the post to
   its wall), fixed (the fixed pane's width), height (the panes'), door {angle, sign} */
/** @param {any} A @param {Vec} size */
function showerCorner(A, [w, d, h]) {
  const D = describe([w, d, h]), g = A.glass / 2, y = -A.front, x = A.width, H1 = A.height, P = 12.5, back = y - A.side;
  D.S.movers.push({ id: 'door', pivot: [A.fixed, y, 0], axis: H, sign: A.door.sign, travel: A.door.angle });
  D.box([0, A.fixed, y - g, y + g, 0, H1], 'glass');
  D.box([0, 12, y - P, y + P, 0, H1], 'metal');                               // the wall profile of the front
  D.box([0, A.fixed, y - P, y + P, 0, 12], 'metal');                          // the fixed pane's bottom profile
  D.box([x - g, x + g, back, y, 0, H1], 'glass');                             // the side pane
  D.box([x - P, x + P, back, back + 12, 0, H1], 'metal');                     // the wall profile of the side
  D.box([x - P, x + P, back, y, 0, 12], 'metal');                             // its bottom profile
  D.box([x - 10, x + 10, y - 10, y + 10, 0, H1], 'metal');                    // the corner post
  D.box([0, x, y - 10, y + 10, H1 - 10, H1 + 10], 'metal');                   // the top bars
  D.box([x - 10, x + 10, back, y, H1 - 10, H1 + 10], 'metal');
  for (const c of [1750, 300]) D.box([A.fixed, A.fixed + 40, y - 11, y + 11, c - 37.5, c + 37.5], 'metal');   // the hinges
  D.box([A.fixed + 5, x - 15, y - g, y + g, 0, H1], 'glass', 'door');
  const hx = x - 70;                                                          // the handle, both sides of the door
  D.box([hx - 6, hx + 6, y + 15, y + 45, 840, 1260], 'metal', 'door');
  D.box([hx - 6, hx + 6, y - 45, y - 15, 840, 1260], 'metal', 'door');
  return D.S;
}

/* a shower set: the arm out of the wall to the rain head, the thermostat on its plate with two knobs, the hand shower in its
   holder on a hose from its outlet. A: arm {x, h, reach, rise}, head {radius}, thermostat {x0, x1, h}, handset {x, h} */
/** @param {any} A @param {Vec} size */
function showerSet(A, [w, d, h]) {
  const D = describe([w, d, h]), { arm, head, thermostat: T, handset: S } = A, ax = arm.x, top = arm.h + arm.rise, tc = (T.x0 + T.x1) / 2;
  D.box([T.x0, T.x1, -8, 0, T.h - 65, T.h + 65], 'metal');
  D.box([S.x - 15, S.x + 15, -35, -5, S.h, S.h + 60], 'metal');
  D.add({ form: 'tube', points: [[ax, 0, arm.h], [ax, -arm.reach / 2, arm.h + arm.rise / 2], [ax, -arm.reach, top]], radius: [11], segments: 12, material: 'metal' });
  cylinderOf(D, [ax, -6, arm.h], FRONT, 12, 32, 'metal', 30);
  cylinderOf(D, [ax, -arm.reach - 20, top - 5], H, 12, 48, 'metal', head.radius);
  cylinderOf(D, [ax, -arm.reach - 20, top - 12], H, 2, 48, 'showerHead', head.radius - 20);
  for (const x of [tc - 60, tc + 60]) cylinderOf(D, [x, -28, T.h], FRONT, 40, 32, 'metal', 28);
  cylinderOf(D, [S.x, -15, S.h - 220], FRONT, 30, 32, 'metal', 20);
  cylinderOf(D, [S.x, -60, S.h + 100], [0, 0.2474, 0.9689], 200, 32, 'metal', 13, 16);
  cylinderOf(D, [S.x, -90, S.h + 210], [0, -0.9689, 0.2474], 20, 32, 'metal', 40);
  D.add({ form: 'tube', points: [[S.x, -30, S.h - 220], [S.x + 20, -80, S.h - 520], [S.x - 20, -100, S.h - 670], [S.x - 10, -90, S.h - 370], [S.x, -60, S.h]], radius: [7], segments: 40, material: 'metal' });
  return D.S;
}

/* a bath tap standing on the floor: its plate, its column, the spout out over the bath, the lever on top, the hand shower in
   its holder at the column's side. A: column {x, radius, height}, plate {radius}, spout {reach, h} */
/** @param {any} A @param {Vec} size */
function floorTap(A, [w, d, h]) {
  const D = describe([w, d, h]), { column: C, plate, spout } = A, y = -d / 2, x = C.x;
  D.box([x - 10, spout.reach, y - 17, y + 17, spout.h, spout.h + 22], 'metal');
  D.box([x - 16, x - 4, y - 6, y + 6, C.height + 15, C.height + 55], 'metal');
  D.box([x - 43, x - 13, y - 10, y + 10, C.height - 116, C.height - 104], 'metal');
  cylinderOf(D, [x, y, 6], H, 12, 32, 'metal', plate.radius);
  cylinderOf(D, [x, y, C.height / 2], H, C.height, 32, 'metal', C.radius);
  cylinderOf(D, [x - 45, y, C.height - 220], H, 200, 32, 'metal', 16);
  return D.S;
}

/* ---------- the loft the bath and the WC bowl are made by ---------- */
const SEG = 72;   // the points of a loft's section
/** @param {number} t @param {number} n */
const superellipse = (t, n) => { const c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / n), Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]; };
/* a solid lofted through superellipse sections {y, a, b, n, nb, cx, cz}, capped at both ends (a WC bowl): its points in its
   own axes */
/** @param {any[]} sections @returns {{ positions: number[], index: number[] }} */
function loft(sections) {
  const ring = (/** @type {any} */ s) => Array.from({ length: SEG }, (_, j) => {
    const t = j / SEG * Math.PI * 2, n = Math.sin(t) < 0 ? (s.nb || s.n || 2.5) : (s.n || 2.5), [cx, cz] = superellipse(t, n);
    return [s.a * cx + (s.cx || 0), s.y, s.b * cz + (s.cz || 0)];
  });
  /** @type {number[]} */
  const positions = [], index = [], rings = sections.map(ring);
  rings.forEach(r => r.forEach(p => positions.push(...p)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + (j + 1) % SEG, c = (i + 1) * SEG + j, d = (i + 1) * SEG + (j + 1) % SEG;
    index.push(a, c, b, b, c, d);
  }
  const cap = (/** @type {number[][]} */ r, /** @type {any} */ s, /** @type {boolean} */ up) => {
    const base = positions.length / 3;
    r.forEach(p => positions.push(...p)); positions.push(s.cx || 0, s.y, s.cz || 0);
    for (let j = 0; j < SEG; j++) { const a = base + j, b = base + (j + 1) % SEG; up ? index.push(base + SEG, b, a) : index.push(base + SEG, a, b); }
  };
  cap(rings[0], sections[0], false); cap(rings[rings.length - 1], sections[sections.length - 1], true);
  return { positions, index };
}
/**
 * A solid lofted through its sections, set in the product's axes by M (3 rows of 4); a matrix that mirrors (its determinant
 * below zero): the triangles turned back, the faces out.
 * @param {ReturnType<typeof describe>} D @param {any[]} sections @param {number[][]} M @param {string} material
 */
function lofted(D, sections, M, material) {
  const det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  const L = loft(sections), index = det < 0 ? L.index.flatMap((_, k, I) => k % 3 ? [] : [I[k], I[k + 2], I[k + 1]]) : L.index;
  D.add({ form: 'mesh', positions: L.positions, index, matrix: M.flat(), material });
}

/* a freestanding bath: its shell lofted up its outside to the rim and down its inside to its floor, the waste on the floor.
   Its form: the sections' insets from its outline (half its width and depth), outside from the bottom up, inside from the
   rim down. A: rim (its width), floor (its height inside), material */
/** @param {any} A @param {Vec} size */
function bath(A, [w, d, h]) {
  const D = describe([w, d, h]), r = A.rim, f = A.floor;
  /** @type {[number, number, number, number][]} [height, inset along, inset across, n] */
  const shell = [[0, 120, 90, 3.4], [50, 60, 45, 3.7], [200, 15, 12, 4], [h - 20, 0, 0, 4], [h, 0, 0, 4],
    [h, r, r, 4], [h - 40, r + 6, r + 6, 4], [h - 260, 80, 70, 4], [f + 60, 170, 120, 4], [f, 290, 180, 3.4]];
  lofted(D, shell.map(([y, ia, ib, n]) => ({ y, a: w / 2 - ia, b: d / 2 - ib, n, cx: w / 2, cz: -d / 2 })), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]], A.material);
  cylinderOf(D, [w / 2, -d / 2, f + 2], H, 4, 32, 'metal', 22);
  return D.S;
}

/* a wall-hung WC bowl: the bowl, its rim, the seat on it, lofted from the wall out (each section: its insets from half the
   width and half the depth, its height from the rim's top); the bolts through it into the frame. A: rim (its top's height),
   bolts {inset, h}, material */
/** @param {any} A @param {Vec} size */
function wcBowl(A, [w, d, h]) {
  const D = describe([w, d, h]), top = A.rim, M = [[1, 0, 0, w / 2], [0, 0, -1, 0], [0, 1, 0, 0]];
  /** @param {[number, number, number, number, number][]} rows [height, inset along, inset across, n, n under] @param {number} [cz] its middle from the wall (none: at the wall) */
  const part = (rows, cz) => rows.map(([y, ia, ib, n, nb]) => { const b = d / 2 - ib; return { y: top + y, a: w / 2 - ia, b, n, nb, cz: cz ?? b }; });
  lofted(D, part([[-172, 75, 75, 2.4, 5], [-147, 45, 40, 2.4, 5], [-107, 17, 13, 2.5, 5.5], [-62, 4, 1, 2.5, 6], [-25, 1, -2, 2.5, 6], [-17, 4, 1, 2.5, 6]]), M, A.material);
  lofted(D, part([[-16, -1, -5, 2.5, 6], [-3, -1, -5, 2.5, 6], [0, 1, -3, 2.5, 6]]), M, A.material);
  lofted(D, part([[1, 1, -1, 2.5, 6], [13, 3, 2, 2.5, 6], [19, 12, 13, 2.5, 6]], d / 2 + 3), M, A.material);
  for (const x of [A.bolts.inset, w - A.bolts.inset]) cylinderOf(D, [x, -30, top + A.bolts.h], [-1, 0, 0], 30, 32, 'metal', 12);
  return D.S;
}

/* ---------- the simplest: a box, a pipe, a riser; each its size, in its material ---------- */
/* a box its size (an access hatch) */
/** @param {any} A @param {Vec} size */
function box(A, [w, d, h]) {
  const D = describe([w, d, h]);
  D.box([0, w, -d, 0, 0, h], A.material);
  return D.S;
}

/* a pipe lying along its length (x), as thick as its size's depth */
/** @param {any} A @param {Vec} size */
function pipe(A, [w, d, h]) {
  const D = describe([w, d, h]);
  cylinderOf(D, [w / 2, -d / 2, h / 2], X, w, A.segments, A.material, d / 2);
  return D.S;
}

/* a riser standing its height, as thick as its size's width; its socket round it (socket: radius, height, at: its middle's height) */
/** @param {any} A @param {Vec} size */
function riser(A, [w, d, h]) {
  const D = describe([w, d, h]), S = A.socket;
  cylinderOf(D, [w / 2, -d / 2, h / 2], H, h, A.segments, A.material, w / 2);
  cylinderOf(D, [w / 2, -d / 2, S.at], H, S.height, A.segments, A.material, S.radius);
  return D.S;
}

/**
 * A node's product's shape: the one rule the views draw by (a node that gives its own parts: none, it is drawn by them; a
 * product with no drawing: none). Computed when asked; a view keeps it while it draws.
 * @param {{ product?: string, chosen?: Record<string, string>, size?: Vec, options?: ShapeOptions, parts?: Part[] }} n  a node: its product, the options chosen of it, its size, its options
 * @param {{ product: (key: string, chosen?: Record<string, string>) => Product }} catalog @returns {Shape | null}
 */
export function shapeOfNode(n, catalog) {
  if (n.parts || !n.product || !n.size) return null;
  const product = catalog.product(n.product, n.chosen);
  return product?.draw ? shapeOf(product, n.size.map(Math.abs), n.options) : null;
}

/**
 * A product's shape, by its field draw.
 * @param {Product} product
 * @param {Vec} [size]  its node's size, for what fits to it; none: the maker's body
 * @param {ShapeOptions} [options]
 * @returns {Shape}
 */
export function shapeOf(product, size, options = {}) {
  return described(product, size, options);
}
/**
 * The holes a fitting needs drilled, placed as the room places it: from its anchor.
 * @param {Product} product @param {ShapeOptions} [options] @returns {import('../types.js').Hole[]}
 */
export function holesOf(product, options = {}) {
  const S = described(product, undefined, options), anchor = S.anchor || [0, 0, 0];
  return (S.holes || []).map(o => ({ ...o, at: o.at.map((v, k) => v - anchor[k]) }));
}

/** @param {Product} product @param {Vec} [size] @param {ShapeOptions} [options] @returns {Shape} */
function described(product, size, options = {}) {
  const A = /** @type {any} */ (product), body = A.body ? [A.body.width, A.body.depth, A.body.height] : undefined, own = size || body;
  /** @param {string} what */
  const needs = what => { if (!own) throw new Error(`shapes: ${A.name}: ${what} needs a size`); return own; };
  switch (A.draw) {
    case 'oven': case 'microwave': return builtIn(A.draw, A, options);
    case 'sink': return sink(A);
    case 'hob': return hob(A);
    case 'hood': return hood(A, size, options);
    case 'fridgeFreezer': return fridgeFreezer(A, options);
    case 'dishwasher': return dishwasher(A);
    case 'coffeeMachine': return coffeeMachine(A);
    case 'airFryer': return airFryer(A);
    case 'basin': return basin(A);
    case 'basinTap': return basinTap(A);
    case 'kitchenTap': return kitchenTap(A);
    case 'trap': return trap(A, options);
    case 'hinge': return hinge(A, options);
    case 'bumper': return bumper(A, options);
    case 'drawerSystem': return drawerSystem(A, options);
    case 'bins': return bins(A, options);
    case 'ballRunners': return ballRunners(A, options);
    case 'pullOutRunners': return pullOutRunners(A, options);
    case 'shelfPin': return shelfPin(A, options);
    case 'cupHandle': return cupHandle(A, options);
    case 'leg': return leg(A, options);
    case 'plinthGrille': return plinthGrille(A, options);
    case 'mirror': return mirror(A, needs('a mirror'));
    case 'wallCabinet': return wallCabinet(A, needs('a wall cabinet'));
    case 'glassDoor': return glassDoor(A, options);
    case 'showerScreen': return showerScreen(A, needs('a shower screen'), options);
    case 'linearDrain': return linearDrain(A, needs('a drain'));
    case 'towelRail': return towelRail(A, needs('a towel rail'));
    case 'wcFrame': return wcFrame(A, needs('a WC frame'));
    case 'showerCorner': return showerCorner(A, needs('a corner shower'));
    case 'showerSet': return showerSet(A, needs('a shower set'));
    case 'floorTap': return floorTap(A, needs('a floor tap'));
    case 'bath': return bath(A, needs('a bath'));
    case 'wcBowl': return wcBowl(A, needs('a WC bowl'));
    case 'box': return box(A, needs('a box'));
    case 'pipe': return pipe(A, needs('a pipe'));
    case 'riser': return riser(A, needs('a riser'));
    default: throw new Error(`shapes: ${A.name}: no drawing ${A.draw}`);
  }
}
