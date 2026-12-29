// ts/src/library/shapes.ts: library/shapes, implemented. Its contract: api/library/shapes.d.ts.
//
// Each shape drawn from its dimensions. A fitting is drawn round its anchor, then settled:
// moved to its zero, its size its parts' box, its anchor where the drawing's zero is now. An
// appliance is drawn from its zero, its anchor given. A hole a fitting needs drilled is a marker
// on the layer of holes.

import type { Box, Range, Solid, Vec2, Vec3 } from '../../api/core/geometry.js';
import type {
  BallRunnersDimensions, BasinDimensions, BasinTapDimensions, BathDimensions, BinsDimensions,
  CupHandleDimensions, DishwasherDimensions, DownlightDimensions, DrawerSystemDimensions, Drilling,
  FloorTapDimensions, FridgeFreezerDimensions, GlassDoorDimensions, Hand, HingeDimensions,
  HobDimensions, Hole, HolePurpose, HoodDimensions, KitchenTapDimensions, LegDimensions, Light,
  MicrowaveDimensions, Mover, OvenDimensions, Part, PendantDimensions, PipeDimensions,
  PlinthGrilleDimensions, PullOutRunnersDimensions, RiserDimensions, Shape, Shapes,
  ShelfPinDimensions, ShowerCornerDimensions, ShowerSetDimensions, SinkDimensions, Size,
  TowelRailDimensions, TrapDimensions, WcBowlDimensions, WcFrameDimensions, BoardLook, SolidPart
} from '../../api/library/shapes.js';
import { geometry } from '../core/geometry.js';

/* ================= DRAWING ================= */

/** the ways a drawing points: along x; out of a face toward the front, into it; up, down */
const ACROSS: Vec3 = [1, 0, 0];
const FRONT: Vec3 = [0, -1, 0];
const BACK: Vec3 = [0, 1, 0];
const UP: Vec3 = [0, 0, 1];

/** a shape being drawn: its parts, its holes, what moves, what lights, added in turn */
interface Drawing {
  readonly parts: Part[];
  readonly holes: Hole[];
  readonly movers: Mover[];
  readonly lights: Light[];
}

const drawing = (): Drawing => ({ parts: [], holes: [], movers: [], lights: [] });

/** a drawing done: its size, the point it is placed by */
const drawnAs = (drawn: Drawing, size: Size, anchor: Vec3): Shape => ({
  size, parts: drawn.parts, movers: drawn.movers, lights: drawn.lights, holes: drawn.holes, anchor
});

/** a part, moving with a mover when one is given */
function add(into: Drawing, part: Part, mover?: string): void {
  into.parts.push(mover === undefined ? part : { ...part, mover });
}

function box(into: Drawing, drawn: Box, material: string, mover?: string): void {
  add(into, { form: 'box', box: drawn, material }, mover);
}

/** a cylinder as thick at both ends: its middle, along its axis, so many facets round */
function cylinder(into: Drawing, radius: number, length: number, material: string, at: Vec3,
  axis: Vec3, segments = 20, mover?: string): void {
  const part: Part =
    { form: 'cylinder', radius: [radius, radius], length, material, at, axis, segments };
  add(into, part, mover);
}

/** a box open at its front (its least y): its sides, bottom, top and back, so thick */
function openFront(into: Drawing, { x, y, h }: Box, thickness: number, material: string): void {
  const [left, right] = x;
  const [, back] = y;
  const [bottom, top] = h;
  const inside: Range = [left + thickness, right - thickness];
  const walls: readonly Box[] = [
    { x: [left, left + thickness], y, h },
    { x: [right - thickness, right], y, h },
    { x: inside, y, h: [bottom, bottom + thickness] },
    { x: inside, y, h: [top - thickness, top] },
    { x: inside, y: [back - thickness, back], h: [bottom + thickness, top - thickness] }
  ];
  for (const wall of walls) box(into, wall, material);
}

/** a box open at its top: its sides, back, front and bottom, so thick */
function openTop(into: Drawing, { x, y, h }: Box, thickness: number, material: string): void {
  const [left, right] = x;
  const [front, back] = y;
  const [bottom] = h;
  const inside: Range = [left + thickness, right - thickness];
  const walls: readonly Box[] = [
    { x: [left, left + thickness], y, h },
    { x: [right - thickness, right], y, h },
    { x: inside, y: [back - thickness, back], h },
    { x: inside, y: [front, front + thickness], h },
    { x: inside, y: [front + thickness, back - thickness], h: [bottom, bottom + thickness] }
  ];
  for (const wall of walls) box(into, wall, material);
}

/** a display's text, facing the front: so wide, so high, its middle */
function text(into: Drawing, shown: string, width: number, height: number, at: Vec3): void {
  add(into, { form: 'text', text: shown, size: [width, height], at, axis: FRONT,
    material: 'glassBlack' });
}

/** a hole's marker, by what it is for */
const MARKER: { readonly [purpose in HolePurpose]: string } = {
  cup: 'markerHinge', plate: 'markerHinge', bumper: 'markerHinge', runner: 'markerRunner',
  shelfPin: 'markerShelfPin', handle: 'markerHandle'
};

/** a hole a fitting needs drilled, and its marker on the layer of holes: a disc on the drilled
    face, 0.6 proud, 12 across at the least */
function drill(into: Drawing, purpose: HolePurpose, at: Vec3, diameter: number, depth: number,
  axis: Vec3, mover?: string): void {
  const withMover = mover === undefined ? {} : { mover };
  into.holes.push({ purpose, diameter, depth, at, axis, ...withMover });
  const radius = Math.max(diameter / 2, 6);
  const [x, y, h] = at;
  const [alongX, alongY, alongH] = axis;
  const marker: Part = {
    form: 'cylinder', radius: [radius, radius], length: 1, material: MARKER[purpose],
    at: [x - 0.6 * alongX, y - 0.6 * alongY, h - 0.6 * alongH],
    axis: [Math.abs(alongX), Math.abs(alongY), Math.abs(alongH)], segments: 20, layer: 'holes'
  };
  add(into, marker, mover);
}

/** the box a fitting's part takes: a box's own; a cylinder's, along its axis half its length,
    across it its radius */
function extentOf(part: Part): Box {
  if (part.form === 'box') return part.box;
  if (part.form !== 'cylinder') throw new Error(`library: a fitting's part ${part.form}`);
  const half = part.length / 2;
  const [radius] = part.radius;
  const reach = (along: number): number => Math.abs(along) > 0.5 ? half : radius;
  const [x, y, h] = part.at;
  const [alongX, alongY, alongH] = part.axis;
  return {
    x: [x - reach(alongX), x + reach(alongX)],
    y: [y - reach(alongY), y + reach(alongY)],
    h: [h - reach(alongH), h + reach(alongH)]
  };
}

const plus = ([x, y, h]: Vec3, [byX, byY, byH]: Vec3): Vec3 => [x + byX, y + byY, h + byH];

/** a part moved by an offset */
function moved(part: Part, offset: Vec3): Part {
  const [x, y, h] = offset;
  if (part.form === 'box') {
    const { x: across, y: along, h: up } = part.box;
    const shifted: Box = {
      x: [across[0] + x, across[1] + x],
      y: [along[0] + y, along[1] + y],
      h: [up[0] + h, up[1] + h]
    };
    return { ...part, box: shifted };
  }
  if ('at' in part) return { ...part, at: plus(part.at, offset) };
  return part;
}

/**
 * a fitting drawn round its anchor, settled at its zero (its left, its back, its bottom: the
 * least x and h, the most y, the anchor among them); its size its parts' box, 1 at the least;
 * its anchor where the drawing's zero is now
 */
function settled(drawn: Drawing): Shape {
  const extents = drawn.parts.map(extentOf);
  const lowest = (pick: (extent: Box) => Range): number =>
    Math.min(0, ...extents.map(extent => pick(extent)[0]));
  const highest = (pick: (extent: Box) => Range): number =>
    Math.max(0, ...extents.map(extent => pick(extent)[1]));
  const low: Vec3 =
    [lowest(extent => extent.x), lowest(extent => extent.y), lowest(extent => extent.h)];
  const high: Vec3 =
    [highest(extent => extent.x), highest(extent => extent.y), highest(extent => extent.h)];
  const offset: Vec3 = [-low[0], -high[1], -low[2]];
  const holes = drawn.holes.map(hole => ({ ...hole, at: plus(hole.at, offset) }));
  return {
    size: {
      width: Math.max(high[0] - low[0], 1),
      depth: Math.max(high[1] - low[1], 1),
      height: Math.max(high[2] - low[2], 1)
    },
    parts: drawn.parts.map(part => moved(part, offset)),
    movers: drawn.movers,
    lights: drawn.lights,
    holes,
    anchor: offset
  };
}

/* ================= FITTINGS ================= */

/** a concealed hinge: its mounting plate and arm on the carcass's side, its cup in the door
    (turning with it); their holes. Anchor: the side's face, the carcass's front, the hinge's
    height. Options: the side it is on (left: the carcass's inside toward +x), the door's back
    before the carcass's front, the door's hinged edge in from the side's face */
function hingeShape(hinge: HingeDimensions, hand: Hand, doorGap: number, edgeOffset: number):
  Shape {
  const drawn = drawing();
  const side = hand === 'right' ? -1 : 1;
  const across = (from: number, to: number): Range => side > 0 ? [from, to] : [-to, -from];
  const { cup, plate } = hinge;
  const half = plate.height / 2;
  const cupX = side * (edgeOffset + cup.fromEdge);
  box(drawn, { x: across(0, plate.thickness), y: plate.fromFront, h: [-half, half] }, 'zinc');
  box(drawn, { x: across(3, 20), y: [2, 70], h: [-9, 9] }, 'zinc');
  cylinder(drawn, cup.diameter / 2 - 0.5, cup.inDoor, 'zinc',
    [cupX, -(doorGap + cup.inDoor / 2), 0],
    FRONT, 20, 'door');
  cylinder(drawn, 24, 1.5, 'zinc', [cupX, 1, 0], FRONT, 20, 'door');
  const { holes } = plate;
  for (const offset of [-holes.spacing / 2, holes.spacing / 2]) {
    drill(drawn, 'plate', [0, holes.fromFront, offset], holes.diameter, holes.depth, [-side, 0, 0]);
  }
  drill(drawn, 'cup', [cupX, -doorGap, 0], cup.diameter, cup.depth, FRONT, 'door');
  return settled(drawn);
}

/** a door's bumper in the carcass's front edge, up to the door; its hole. Anchor: its axis at
    the carcass's front. Options: the door's back before the carcass's front */
function bumperShape(hole: Drilling, doorGap: number): Shape {
  const drawn = drawing();
  const { diameter, depth } = hole;
  cylinder(drawn, diameter / 2 + 1.5, doorGap - 0.2, 'gasket', [0, -(doorGap - 0.2) / 2, 0], FRONT);
  drill(drawn, 'bumper', [0, 0, 0], diameter, depth, BACK);
  return settled(drawn);
}

/** a drawer system's metal: its runners on the carcass's sides, its sides, a D drawer's gallery
    rails, an inner drawer's front and its cutlery insert; the runners' holes. Anchor: the
    carcass's inner left side, its back, the drawer's bottom. Options: the carcass's inside,
    side to side, back to front */
function drawerSystemShape(system: DrawerSystemDimensions, insideWidth: number,
  insideDepth: number): Shape {
  const drawn = drawing();
  const width = insideWidth;
  const depth = insideDepth;
  const sideIn = system.sideFromCarcass;
  const sideOut = sideIn + system.sideThickness;
  const front = system.fromFront - depth;
  const back = -system.fromBack;
  const top = system.sideHeight - 4;
  const { holes } = system;
  const below = holes.belowDrawer;
  const runners: readonly Range[] = [[0, sideIn], [width - sideIn, width]];
  for (const runner of runners) {
    const part: Part = {
      form: 'box',
      box: { x: runner, y: [front - 2, back], h: [-below - 6, Math.min(-below + 6, 0)] },
      material: 'zinc', layer: 'hardware'
    };
    add(drawn, part);
  }
  const walls: readonly Range[] = [[sideIn, sideOut], [width - sideOut, width - sideIn]];
  for (const wall of walls) {
    box(drawn, { x: wall, y: [front, back], h: [-4, top] }, 'drawerSide');
  }
  for (const x of [0, width]) {
    for (const fromFront of holes.fromFront) {
      drill(drawn, 'runner', [x, fromFront - depth, -below], holes.diameter, holes.depth,
        [x ? 1 : -1, 0, 0]);
    }
  }
  if (system.hasGallery) {
    const rails: readonly Range[] = [[28, 32], [width - 32, width - 28]];
    for (const rail of rails) {
      box(drawn, { x: rail, y: [24 - depth, -46], h: [top, top + 64] }, 'drawerSide');
    }
  }
  if (system.isInner) {
    box(drawn, { x: [sideOut, width - sideOut], y: [front + 2, front + 16], h: [-4, top] },
      'drawerSide');
    const left = 40;
    const right = width - 40;
    const insertFront = 44 - depth;
    const insertBack = -76;
    const inset = sideOut - 40;
    for (let i = 1; i < 5; i++) {
      const x = left + inset + (right - left - 2 * inset) * i / 5;
      box(drawn, { x: [x - 3, x + 3], y: [insertFront, insertBack], h: [16, 66] }, 'insertGrey');
    }
    box(drawn, { x: [left, right], y: [insertFront, insertBack], h: [16, 20] }, 'insertGrey');
  }
  return settled(drawn);
}

/** waste bins in a drawer, side by side, 10 apart, open at the top. Anchor: the drawer's inner
    left, the carcass's back, the drawer's bottom board's top. Options: the carcass's inside */
function binsShape(bins: BinsDimensions, insideWidth: number, insideDepth: number): Shape {
  const drawn = drawing();
  const left = 45;
  const right = insideWidth - 45;
  const front = 40 - insideDepth;
  const back = -66;
  const height = bins.height;
  const binWidth = (right - left - 10 * (bins.count - 1)) / bins.count;
  for (let i = 0; i < bins.count; i++) {
    const from = left + i * (binWidth + 10);
    const to = from + binWidth;
    const walls: readonly Box[] = [
      { x: [from, from + 4], y: [front, back], h: [0, height] },
      { x: [to - 4, to], y: [front, back], h: [0, height] },
      { x: [from + 4, to - 4], y: [back - 4, back], h: [0, height] },
      { x: [from + 4, to - 4], y: [front, front + 4], h: [0, height] },
      { x: [from + 4, to - 4], y: [front + 4, back - 4], h: [0, 4] }
    ];
    for (const wall of walls) box(drawn, wall, 'binGrey');
  }
  return settled(drawn);
}

/** a pair of ball runners beside a drawer's box, on the row of their holes; the holes in the
    carcass's sides, from the runners' front. Anchor: the box's left, its back, its bottom.
    Options: the box's width */
function ballRunnersShape(runners: BallRunnersDimensions, boxWidth: number): Shape {
  const drawn = drawing();
  const { length, clearance, holes } = runners;
  const row = holes.aboveBottom;
  const half = runners.height / 2;
  const pair: readonly Range[] = [[-clearance, 0], [boxWidth, boxWidth + clearance]];
  for (const runner of pair) {
    box(drawn, { x: runner, y: [-length, 0], h: [row - half, row + half] }, 'zinc');
  }
  const sides: readonly (readonly [number, number])[] =
    [[-clearance, -1], [boxWidth + clearance, 1]];
  for (const [x, outward] of sides) {
    for (const fromFront of holes.fromFront.filter(each => each < length)) {
      drill(drawn, 'runner', [x, fromFront - length, row], holes.diameter, holes.depth,
        [outward, 0, 0]);
    }
  }
  return settled(drawn);
}

/** a pull-out shelf's runners, between it and the sides; their holes. Anchor: the shelf's left,
    the carcass's front, the shelf's bottom. Options: the shelf's width, from it to the side on
    each hand */
function pullOutRunnersShape(runners: PullOutRunnersDimensions, shelfWidth: number,
  leftGap: number, rightGap: number): Shape {
  const drawn = drawing();
  const { holes } = runners;
  const sides: readonly (readonly [number, number, number])[] =
    [[-leftGap, 0, -leftGap], [shelfWidth, shelfWidth + rightGap, shelfWidth + rightGap]];
  for (const [from, to, side] of sides) {
    box(drawn, { x: [from, to], y: [0, runners.length], h: [-14, 0] }, 'zinc');
    for (const fromFront of holes.fromFront) {
      drill(drawn, 'runner', [side, fromFront, -holes.belowShelf], holes.diameter, holes.depth,
        [side > 0 ? 1 : -1, 0, 0]);
    }
  }
  return settled(drawn);
}

/** a shelf pin under a shelf, in the side; its hole. Anchor: the side's face, the pin's axis,
    the shelf's underside. Options: the side (left: the inside toward +x) */
function shelfPinShape(pin: ShelfPinDimensions, hand: Hand): Shape {
  const drawn = drawing();
  const onRight = hand === 'right';
  const { diameter, depth } = pin.hole;
  const radius = diameter / 2;
  const h = -pin.belowShelf;
  box(drawn, { x: onRight ? [-8, 0] : [0, 8], y: [-radius, radius], h: [h - radius, h + radius] },
    'zinc');
  drill(drawn, 'shelfPin', [0, 0, h], diameter, depth, [onRight ? 1 : -1, 0, 0]);
  return settled(drawn);
}

/** a cup handle: a flange on the front, the shell over it open toward the hand (lying: down; on
    a side, toward the edge), in the fittings' metal; its holes through the front, from its face.
    Anchor: its middle on the front's face. Options: lying, left or right (the edge it is by);
    the front's thickness */
function cupHandleShape(handle: CupHandleDimensions, hand: Hand | 'lying', frontThickness: number):
  Shape {
  const drawn = drawing();
  const halfLength = handle.length / 2;
  const halfWidth = handle.width / 2;
  const depth = handle.depth;
  const wall = 3;
  /** a box in the handle's axes: along it, out of the front, across it (open at its low side) */
  const placed = (along: Range, out: Range, across: Range): Box => {
    const outward: Range = [-out[1], -out[0]];
    if (hand === 'lying') return { x: along, y: outward, h: across };
    if (hand === 'left') return { x: across, y: outward, h: along };
    return { x: [-across[1], -across[0]], y: outward, h: along };
  };
  const shell = (along: Range, out: Range, across: Range): void =>
    box(drawn, placed(along, out, across), 'metal');
  shell([-halfLength, halfLength], [0, wall], [-halfWidth, halfWidth]);
  shell([-halfLength, halfLength], [wall, depth], [halfWidth - wall, halfWidth]);
  shell([-halfLength, halfLength], [depth - wall, depth], [-halfWidth, halfWidth]);
  for (const end of [-halfLength, halfLength - wall]) {
    shell([end, end + wall], [wall, depth - wall], [-halfWidth, halfWidth - wall]);
  }
  const { spacing, diameter } = handle.holes;
  for (const along of [-spacing / 2, spacing / 2]) {
    const centre = placed([along, along], [0, 0], [0, 0]);
    drill(drawn, 'handle', [centre.x[0], 0, centre.h[0]], diameter, frontThickness, BACK);
  }
  return settled(drawn);
}

/** a downlight: its tube in the ceiling, its bulb at the tube's bottom, its light down; drawn
    round its axis, at the middle of its square */
function downlightShape(downlight: DownlightDimensions, ceilingHeight: number): Shape {
  const radius = downlight.diameter / 2;
  const bottom = ceilingHeight - downlight.depth;
  const axisAt = (h: number): Vec3 => [radius, -radius, h];
  const drawn = drawing();
  tapered(drawn, axisAt(bottom + downlight.depth / 2), UP, downlight.depth, 40, 'tube', radius);
  add(drawn, { form: 'ring', at: axisAt(bottom), axis: [0, 0, -1], radius: [0, radius * 0.8],
    segments: 32, material: 'bulb' });
  drawn.lights.push({ kind: 'spot',
    color: '#fff0dc', intensity: 11, distance: 0, angle: 1, penumbra: 1, decay: 2,
    at: axisAt(bottom - 5), target: axisAt(0)
  });
  return drawnAs(drawn, { width: downlight.diameter, depth: downlight.diameter,
    height: ceilingHeight }, axisAt(0));
}

/** a pendant: its cable from the ceiling, its shade (a cone open below), its rim in the room's
    metal, its bulb in the shade, its light down; drawn round its axis, at the middle of its
    square */
function pendantShape(pendant: PendantDimensions, ceilingHeight: number, shadeHeight: number):
  Shape {
  const radius = pendant.shadeDiameter / 2;
  const shade = radius * 0.6;
  const cable = ceilingHeight - shadeHeight - shade;
  const axisAt = (h: number): Vec3 => [radius, -radius, h];
  const drawn = drawing();
  tapered(drawn, axisAt(ceilingHeight - cable / 2), UP, cable, 6, 'gasket', 2);
  tapered(drawn, axisAt(shadeHeight + shade / 2), UP, shade, 32, 'blackMetal', radius,
    radius * 0.15);
  add(drawn, { form: 'ring', at: axisAt(shadeHeight), axis: [0, 0, -1],
    radius: [radius - 4, radius], segments: 48, material: 'metal' });
  tapered(drawn, axisAt(shadeHeight + shade * 0.4), UP, 50, 20, 'bulb', 30);
  drawn.lights.push({ kind: 'point', color: '#ffd9a8', intensity: 1.2, distance: 0.9, decay: 2,
    at: axisAt(shadeHeight + shade * 0.4) }, { kind: 'spot',
    color: '#ffd9a8', intensity: 7, distance: 5, angle: 1.2, penumbra: 0.8, decay: 2,
    at: axisAt(shadeHeight + shade * 0.4), target: axisAt(0)
  });
  return drawnAs(drawn, { width: pendant.shadeDiameter, depth: pendant.shadeDiameter,
    height: ceilingHeight }, axisAt(0));
}

/** a leg under a carcass: its column and its foot. Anchor: its axis on the floor. Options: the
    carcass's bottom */
function legShape(leg: LegDimensions, height: number): Shape {
  const drawn = drawing();
  const column = height - leg.footHeight;
  cylinder(drawn, leg.radius, column, 'foot', [0, 0, leg.footHeight + column / 2], UP);
  cylinder(drawn, leg.footRadius, leg.footHeight, 'foot', [0, 0, leg.footHeight / 2], UP);
  return settled(drawn);
}

/** a grille in the plinth: its frame and slats, as wide as the room allows. Anchor: its middle,
    on the plinth's face, its bottom. Options: the most it may be wide */
function plinthGrilleShape(grille: PlinthGrilleDimensions, maxWidth: number): Shape {
  const drawn = drawing();
  const width = Math.min(grille.width, maxWidth);
  const left = -width / 2;
  const right = left + width;
  const top = grille.height;
  const frame: readonly Box[] = [
    { x: [left, right], y: [-3, 0], h: [0, 5] },
    { x: [left, right], y: [-3, 0], h: [top - 5, top] },
    { x: [left, left + 5], y: [-3, 0], h: [5, top - 5] },
    { x: [right - 5, right], y: [-3, 0], h: [5, top - 5] }
  ];
  for (const bar of frame) box(drawn, bar, 'zinc');
  for (let x = left + 17; x < right - 8; x += 12) {
    box(drawn, { x: [x - 2, x + 2], y: [-2, 0], h: [5, top - 5] }, 'zinc');
  }
  return settled(drawn);
}

/* ================= THE KITCHEN ================= */

/** a box from its ranges */
const spanned = (x: Range, y: Range, h: Range): Box => ({ x, y, h });

/**
 * an oven or a microwave built into a carcass: the body on its feet, the fascia in front of it,
 * the door turning on its hinged edge. y: the body back from the carcass's front, the fascia in
 * front of it. A detail out of the fascia's face: how far out, how far back
 */
function builtIn(appliance: OvenDimensions | MicrowaveDimensions, feetHeight: number): Shape {
  const { fascia, body } = appliance;
  const left = 0;
  const right = fascia.width;
  const middle = right / 2;
  const front = -body.depth;
  const face = front - fascia.thickness;
  const bodyBottom = feetHeight + Math.max(0, -(feetHeight + fascia.bottom));
  const fasciaBottom = bodyBottom + fascia.bottom;
  const fasciaTop = fasciaBottom + fascia.height;
  const floor = bodyBottom - feetHeight;
  const bodyLeft = middle - body.width / 2;
  const bodyRight = middle + body.width / 2;
  const bodyTop = bodyBottom + body.height;
  const drawn = drawing();
  if (feetHeight > 0) {
    for (const x of [bodyLeft + 30, bodyRight - 30]) {
      for (const y of [-30, front + 30]) {
        cylinder(drawn, 10, feetHeight, 'blackMetal', [x, y, floor + feetHeight / 2], UP, 16);
      }
    }
  }
  /* the door: an oven's below its control panel, full width; a microwave's over the body's
     opening, left of its control column */
  const door = 'controlPanelHeight' in appliance
    ? { left, right, bottom: fasciaBottom, top: fasciaTop - appliance.controlPanelHeight }
    : { left: bodyLeft + 2, right: right - appliance.controlColumnWidth, bottom: bodyBottom + 4,
      top: bodyTop - 4 };
  const { hinge, angle } = appliance.door;
  const onBottom = hinge === 'bottom';
  drawn.movers.push({
    id: 'door',
    pivot: onBottom ? [0, face, door.bottom] : [hinge === 'left' ? door.left : door.right, face, 0],
    axis: onBottom ? ACROSS : UP,
    sign: hinge === 'left' ? -1 : 1,
    travel: angle
  });
  const fixed = (drawnBox: Box, material: string): void => box(drawn, drawnBox, material);
  const onDoor = (drawnBox: Box, material: string): void => box(drawn, drawnBox, material, 'door');
  /** a detail before the fascia's face: so far out, so far back */
  const detail = (put: (drawnBox: Box, material: string) => void, out: number, back: number,
    low: number, high: number, from: number, to: number, material: string): void =>
    put(spanned([from, to], [face - out, face + back], [low, high]), material);
  openFront(drawn, spanned([bodyLeft, bodyRight], [front, 0], [bodyBottom, bodyTop]), 4,
    'applianceBody');
  fixed(spanned([bodyLeft + 4, bodyRight - 4], [-6, -4], [bodyBottom + 4, bodyTop - 4]),
    'ovenInside');
  const fasciaPart = (from: number, to: number, low: number, high: number): void =>
    fixed(spanned([from, to], [face + 6, front], [low, high]), 'blackMetal');
  onDoor(spanned([door.left, door.right], [face + 6, front - 2], [door.bottom, door.top]),
    'blackMetal');
  detail(onDoor, 2, 6, door.bottom, door.top, door.left, door.right, 'blackMetal');
  if ('controlPanelHeight' in appliance) {
    fasciaPart(left, right, door.top, fasciaTop);
    detail(fixed, 2, 6, door.top, fasciaTop, left, right, 'blackMetal');
    const panel = door.top + 3;
    const panelMiddle = (panel + fasciaTop - 10) / 2;
    detail(fixed, 8, -2, panel, fasciaTop - 10, left + 10, right - 10, 'glassBlack');
    for (const x of [left + 85, right - 85]) {
      cylinder(drawn, 19, 20, 'steelPolished', [x, face - 18, panelMiddle], FRONT, 32);
      cylinder(drawn, 21, 3, 'steelPolished', [x, face - 9, panelMiddle], FRONT, 32);
    }
    text(drawn, '12:30', 110, 34, [middle, face - 8.5, panelMiddle]);
    for (const lift of [bodyBottom + 150, bodyBottom + 290]) {
      cylinder(drawn, 3, body.width - 40, 'steelPolished', [middle, front + body.depth / 2, lift],
        ACROSS, 8);
    }
    const glassBottom = door.bottom + 10;
    const glassTop = door.top - 3;
    detail(onDoor, 10, -8, glassBottom + 70, glassTop - 80, left + 70, right - 70, 'smokedGlass');
    detail(onDoor, 12, -8, glassTop - 80, glassTop, left + 10, right - 10, 'glassBlack');
    detail(onDoor, 12, -8, glassBottom, glassBottom + 70, left + 10, right - 10, 'glassBlack');
    detail(onDoor, 12, -8, glassBottom + 70, glassTop - 80, left + 10, left + 70, 'glassBlack');
    detail(onDoor, 12, -8, glassBottom + 70, glassTop - 80, right - 70, right - 10, 'glassBlack');
    cylinder(drawn, 10, right - left - 140, 'steelPolished', [middle, face - 48, glassTop - 40],
      ACROSS, 24, 'door');
    for (const x of [left + 80, right - 80]) {
      cylinder(drawn, 7, 36, 'steelPolished', [x, face - 28, glassTop - 40], FRONT, 16, 'door');
    }
  } else {
    const around: readonly (readonly [number, number, number, number])[] = [
      [left, door.left - 2, fasciaBottom, fasciaTop],
      [door.right + 2, right, fasciaBottom, fasciaTop],
      [door.left - 2, door.right + 2, fasciaBottom, door.bottom - 2],
      [door.left - 2, door.right + 2, door.top + 2, fasciaTop]
    ];
    for (const [from, to, low, high] of around) fasciaPart(from, to, low, high);
    const panelLeft = door.right + 3;
    for (const [from, to, low, high] of around) {
      detail(fixed, 4, 6, low, high, from, to, 'blackMetal');
    }
    detail(fixed, 10, -4, fasciaBottom + 10, fasciaTop - 10, panelLeft + 8, right - 10,
      'glassBlack');
    text(drawn, '0:45', 90, 28, [(panelLeft + right) / 2, face - 10.5, fasciaTop - 70]);
    cylinder(drawn, 14, 4, 'steelPolished', [(panelLeft + right) / 2, face - 12, fasciaBottom + 90],
      FRONT, 32);
    const frame = 40;
    const { left: from, right: to, bottom: low, top: high } = door;
    detail(onDoor, 10, -8, low + frame, high - frame, from + frame, to - frame, 'smokedGlass');
    detail(onDoor, 12, -8, high - frame, high, from, to, 'glassBlack');
    detail(onDoor, 12, -8, low, low + frame, from, to, 'glassBlack');
    detail(onDoor, 12, -8, low + frame, high - frame, from, from + frame, 'glassBlack');
    detail(onDoor, 12, -8, low + frame, high - frame, to - frame, to, 'glassBlack');
  }
  const size: Size = {
    width: right, depth: body.depth + fascia.thickness, height: Math.max(fasciaTop, bodyTop)
  };
  return drawnAs(drawn, size, [middle, front, floor]);
}

function ovenShape(oven: OvenDimensions, feetHeight: number): Shape {
  return builtIn(oven, feetHeight);
}

function microwaveShape(microwave: MicrowaveDimensions, feetHeight: number): Shape {
  return builtIn(microwave, feetHeight);
}

/** a sink in its worktop's cut-out: its rim, its bowl. h: the bowl's bottom 0, the worktop's
    top at the bowl's height and its wall, the rim on it */
function sinkShape(sink: SinkDimensions): Shape {
  const { rimHeight: rim, wallThickness: wall, body, bowl } = sink;
  const top = bowl.height + wall;
  const middleX = body.width / 2;
  const middleY = -body.depth / 2;
  const drawn = drawing();
  const granite = (x: Range, y: Range, h: Range): void => box(drawn, spanned(x, y, h), 'granite');
  const bowlLeft = middleX - bowl.width / 2;
  const bowlRight = middleX + bowl.width / 2;
  const bowlFront = middleY - bowl.depth / 2;
  const bowlBack = middleY + bowl.depth / 2;
  const bottom = top - bowl.height;
  const rimParts: readonly (readonly [Range, Range])[] = [
    [[0, body.width], [bowlBack + wall, 0]],
    [[0, body.width], [-body.depth, bowlFront - wall]],
    [[0, bowlLeft - wall], [bowlFront - wall, bowlBack + wall]],
    [[bowlRight + wall, body.width], [bowlFront - wall, bowlBack + wall]]
  ];
  for (const [x, y] of rimParts) granite(x, y, [top, top + rim]);
  const along: Range = [bowlFront - wall, bowlBack + wall];
  granite([bowlLeft - wall, bowlLeft], along, [bottom, top + rim]);
  granite([bowlRight, bowlRight + wall], along, [bottom, top + rim]);
  granite([bowlLeft, bowlRight], [bowlBack, bowlBack + wall], [bottom, top + rim]);
  granite([bowlLeft, bowlRight], [bowlFront - wall, bowlFront], [bottom, top + rim]);
  granite([bowlLeft - wall, bowlRight + wall], along, [bottom - wall, bottom]);
  const size: Size = { width: body.width, depth: body.depth, height: top + rim };
  return drawnAs(drawn, size, [middleX, middleY, top]);
}

/** an induction hob: its glass on the worktop, its body in the cut-out under it. h: the body
    0 to its height (the worktop's top), the glass on it */
function hobShape(hob: HobDimensions): Shape {
  const { glass, body } = hob;
  const middle = glass.width / 2;
  const top = body.height;
  const drawn = drawing();
  box(drawn, spanned([0, glass.width], [-glass.depth, 0], [top, top + 5]), 'glassBlack');
  box(drawn, spanned([middle - body.width / 2, middle + body.width / 2],
    [-glass.depth / 2 - body.depth / 2, -glass.depth / 2 + body.depth / 2], [0, top]),
  'applianceBody');
  const zones: readonly (readonly [number, number, number])[] =
    [[-150, -140, 100], [150, -140, 85], [-150, -370, 85], [150, -370, 110]];
  for (const [offset, y, radius] of zones) {
    add(drawn, { form: 'ring', radius: [radius - 3, radius], segments: 64, material: 'ringGrey',
      at: [middle + offset, y, top + 5.5], axis: UP });
  }
  add(drawn, { form: 'rectangle', size: [220, 30], material: 'ringGrey',
    at: [middle, -490, top + 5.5], axis: UP });
  const size: Size = { width: glass.width, depth: glass.depth, height: top + 5 };
  return drawnAs(drawn, size, [middle, -glass.depth / 2, top]);
}

/** a hood on the wall, its zero at its bottom: its body (its front sloping back), its chimney up
    to the ceiling, its strip light on the slope; two spots under it, toward the worktop */
function hoodShape(hood: HoodDimensions, worktopBelow: number, toCeiling: number): Shape {
  const { body, chimney } = hood;
  const middle = body.width / 2;
  const depth = body.depth;
  const top = Math.max(toCeiling, body.height);
  const drawn = drawing();
  const outline: readonly Vec2[] =
    [[0, body.height], [-110, body.height], [-depth, 40], [-depth, 0], [0, 0]];
  add(drawn, { form: 'extrude', outline, at: [0, 0, 0], axis: ACROSS, length: body.width,
    material: 'glassBlack', ends: 'blackMetal' });
  if (top > body.height) {
    const across: Range = [middle - chimney.width / 2, middle + chimney.width / 2];
    box(drawn, spanned(across, [-chimney.depth, 0], [body.height, top]), 'blackMetal');
  }
  const slope = Math.atan2(body.height - 40, depth - 110);
  add(drawn, { form: 'rectangle', size: [200, 12], material: 'led',
    at: [middle, -(depth - (depth - 110) * 0.18 + Math.sin(slope) * 1.2),
      40 + (body.height - 40) * 0.18 + Math.cos(slope) * 1.2],
    axis: [0, -Math.sin(slope), Math.cos(slope)] });
  for (const x of [middle - 150, middle + 150]) {
    drawn.lights.push({ kind: 'spot',
      color: '#fff0dc', intensity: 4.5, distance: 0, angle: 1.05, penumbra: 0.8, decay: 2,
      at: [x, 90 - depth, -5], target: [x, 170 - depth, -worktopBelow]
    });
  }
  return drawnAs(drawn, { width: body.width, depth, height: top }, [middle, 0, 0]);
}

/** a built-in fridge-freezer: its body open at its doors' plane, its doors before it, turning
    on the hand's side and carrying the cabinet's fronts */
function fridgeFreezerShape(fridge: FridgeFreezerDimensions, hand: Hand): Shape {
  const onLeft = hand === 'left';
  const { width, height, depth } = fridge.body;
  const { doors } = fridge;
  const front = -depth;
  const doorPlane = front + fridge.doorDepth;
  const drawn = drawing();
  const white = (x: Range, y: Range, h: Range, material: string): void =>
    box(drawn, spanned(x, y, h), material);
  openFront(drawn, spanned([0, width], [doorPlane, 0], [0, height]), 24, 'fridgeWhite');
  const split = (doors.freezer.top + doors.fridge.bottom) / 2;
  const top = height - 24;
  const low = split + 14;
  white([24, width - 24], [doorPlane, -42], [split - 14, split + 14], 'fridgeWhite');
  for (const share of [0.34, 0.56, 0.78]) {
    const lift = low + (top - low) * share;
    white([26, width - 26], [front + 124, -44], [lift, lift + 5], 'glassShelf');
  }
  white([40, width - 40], [front + 134, -60], [low + 8, low + 190], 'frost');
  const drawersBottom = 24;
  const drawersTop = split - 14;
  const drawerHeight = (drawersTop - drawersBottom) / 3;
  for (let i = 0; i < 3; i++) {
    white([34, width - 34], [front + 84, -50],
      [drawersBottom + i * drawerHeight + 8, drawersBottom + (i + 1) * drawerHeight - 8], 'frost');
  }
  white([140, width - 140], [-316, -226], [top - 5, top], 'led');
  for (const id of ['freezer', 'fridge']) {
    drawn.movers.push({ id, pivot: [onLeft ? 0 : width, front, 0], axis: UP,
      sign: onLeft ? -1 : 1, travel: doors.angle });
  }
  for (const freezer of [true, false]) {
    const door = freezer ? doors.freezer : doors.fridge;
    const mover = freezer ? 'freezer' : 'fridge';
    box(drawn, spanned([0, width], [front + 2, doorPlane], [door.bottom, door.top]), 'fridgeWhite',
      mover);
    if (!freezer) {
      for (const share of [0.25, 0.5, 0.75]) {
        const lift = door.bottom + (door.top - door.bottom) * share;
        box(drawn, spanned([55, width - 55], [doorPlane, doorPlane + 54], [lift, lift + 80]),
          'frost', mover);
      }
    }
  }
  return drawnAs(drawn, { width, depth, height }, [width / 2, front, 0]);
}

/** a built-in dishwasher: its tub and racks stand, its door turns on its bottom edge. h: its
    base 0 to the door's bottom, the body over it */
function dishwasherShape(dishwasher: DishwasherDimensions): Shape {
  const { width, height, depth } = dishwasher.body;
  const front = -depth;
  const doorBottom = height - dishwasher.door.height;
  const middle = width / 2;
  const tubTop = height - 6;
  const drawn = drawing();
  drawn.movers.push({ id: 'door', pivot: [0, front, doorBottom], axis: ACROSS, sign: 1,
    travel: dishwasher.door.angle });
  openFront(drawn, spanned([3, width - 3], [front + 24, -8], [doorBottom, tubTop]), 2,
    'steelPolished');
  const racks: readonly Range[] =
    [[doorBottom + 80, doorBottom + 220], [tubTop - 380, tubTop - 250]];
  for (const rack of racks) {
    openTop(drawn, spanned([29, width - 29], [front + 50, -40], rack), 3, 'wire');
  }
  box(drawn, spanned([middle - 200, middle + 200], [front / 2 - 25, front / 2 + 25],
    [doorBottom + 63, doorBottom + 71]), 'steelPolished');
  box(drawn, spanned([0, width], [front, front + 22], [doorBottom, height - 6]), 'steelPolished',
    'door');
  box(drawn, spanned([0, width], [front, front + 22], [height - 6, height]), 'glassBlack', 'door');
  return drawnAs(drawn, { width, depth, height }, [middle, front, 0]);
}

/** a coffee machine standing on a shelf */
function coffeeMachineShape(body: Size): Shape {
  const { width, height, depth } = body;
  const middle = width / 2;
  const front = -depth;
  const top = height;
  const head = top - 115;
  const frontPanel = front + 45;
  const drawn = drawing();
  const part = (x: Range, y: Range, h: Range, material: string): void =>
    box(drawn, spanned(x, y, h), material);
  part([0, width], [frontPanel, 0], [0, top], 'blackMetal');
  part([0, 28], [front, frontPanel], [0, head], 'steelPolished');
  part([width - 28, width], [front, frontPanel], [0, head], 'steelPolished');
  part([0, width], [front, frontPanel], [head, top], 'steelPolished');
  part([18, width - 18], [front - 2, front], [head + 28, top - 14], 'glassBlack');
  text(drawn, 'ESPRESSO', 110, 30, [middle, front - 2.5, top - 40]);
  for (let i = 0; i < 4; i++) {
    cylinder(drawn, 6, 3, 'steelPolished', [50 + i * (width - 100) / 3, front - 3, head + 40],
      FRONT, 16);
  }
  part([28, width - 28], [frontPanel - 3, frontPanel], [32, head], 'ovenInside');
  part([middle - 32, middle + 32], [front + 8, frontPanel], [head - 34, head], 'steelPolished');
  for (const offset of [-12, 12]) {
    cylinder(drawn, 5, 16, 'steelPolished', [middle + offset, front + 24, head - 42], UP, 12);
  }
  part([6, width - 6], [front - 6, frontPanel + 60], [0, 30], 'steelPolished');
  part([22, width - 22], [front + 4, frontPanel + 40], [30, 32], 'zinc');
  cylinder(drawn, 32, 62, 'fridgeWhite', [middle, front + 26, 63], UP, 28);
  part([middle - 70, middle + 70], [-190, -30], [top, top + 6], 'blackMetal');
  cylinder(drawn, 5, 150, 'steelPolished', [width + 10, front + 40, head - 60], UP, 12);
  cylinder(drawn, 8, 20, 'blackMetal', [width + 10, front + 40, head + 20], UP, 16);
  return drawnAs(drawn, { width, depth, height }, [middle, front, 0]);
}

/** an air fryer standing on a shelf: its body, its drawer (the basket) at the front, the controls
    on top */
function airFryerShape(body: Size): Shape {
  const { width, height, depth } = body;
  const middle = width / 2;
  const front = -depth;
  const top = height;
  const drawerTop = Math.round(height * 0.55);
  const drawerDepth = 150;
  const drawn = drawing();
  const part = (x: Range, y: Range, h: Range, material: string): void =>
    box(drawn, spanned(x, y, h), material);
  part([0, width], [front + drawerDepth, 0], [0, top], 'blackMetal');
  part([12, width - 12], [front + 20, front + drawerDepth], [8, top - 40], 'blackMetal');
  part([20, width - 20], [front + 30, front + 50], [12, drawerTop], 'blackMetal');
  part([middle - 45, middle + 45], [front, front + 30], [drawerTop - 70, drawerTop - 40],
    'steelPolished');
  part([30, width - 30], [front + 20, front + 100], [top - 40, top], 'glassBlack');
  text(drawn, 'AIRFRYER', 90, 18, [middle, front + 19.5, top - 20]);
  cylinder(drawn, 14, 4, 'steelPolished', [middle, front + 60, top], UP, 20);
  for (const offset of [-0.3, 0.3]) {
    const x = middle + offset * width;
    part([x - 40, x + 40], [-60, -20], [top, top + 2], 'steelPolished');
  }
  return drawnAs(drawn, { width, depth, height }, [middle, front, 0]);
}

/** a kitchen tap on the worktop: its body, the tube leaning forward to its bend, the spout over
    the sink, its head down to the outlet, the lever at its side; in the fittings' metal */
function kitchenTapShape(tap: KitchenTapDimensions): Shape {
  const radius = tap.base.diameter / 2;
  const tubeRadius = tap.tubeDiameter / 2;
  const back = tap.length - tap.spout.reach;
  const x = radius;
  const y = -back;
  const top = tap.height - tubeRadius;
  const drawn = drawing();
  cylinder(drawn, radius, tap.base.height, 'metal', [x, y, tap.base.height / 2], UP, 32);
  const forward = tap.bendReach;
  const rise = top - tap.base.height;
  const length = Math.hypot(forward, rise);
  cylinder(drawn, tubeRadius, length, 'metal', [x, y - forward / 2, tap.base.height + rise / 2],
    [0, -forward / length, rise / length], 24);
  cylinder(drawn, tubeRadius, tap.spout.reach - forward, 'metal',
    [x, y - (forward + tap.spout.reach) / 2, top], FRONT, 24);
  cylinder(drawn, tubeRadius * 0.8, top - tap.spout.height, 'metal',
    [x, y - tap.spout.reach, (top + tap.spout.height) / 2], UP, 24);
  box(drawn, spanned([2 * radius, 2 * radius + 12], [y - tap.lever.length + 9, y + 9],
    [tap.lever.height - 18, tap.lever.height]), 'metal');
  const size: Size = { width: tap.base.diameter + 12, depth: tap.length, height: tap.height };
  return drawnAs(drawn, size, [x, y, 0]);
}

/** a sink's trap: the drain in the bowl, the arm back to the trap, its body down to its bottom,
    the outlet toward the wall, the pipe into it. Its zero: the trap's bottom, at the wall, at
    its left. Placement: drop, reach (within the maker's), toWall */
function trapShape(trap: TrapDimensions, drop: number, reach: number, toWall: number): Shape {
  const { outlet } = trap;
  const drainRadius = trap.drain.diameter / 2;
  const outletRadius = outlet.diameter / 2;
  const socketRadius = outlet.socketDiameter / 2;
  const x = drainRadius;
  const trapY = -(toWall + outlet.length);
  const drainY = trapY - reach;
  const arm = drop - 45;
  const drawn = drawing();
  cylinder(drawn, drainRadius, 4, 'pipe', [x, drainY, drop + 2], UP, 32);
  cylinder(drawn, 35, 5, 'ovenInside', [x, drainY, drop + 2.5], UP, 24);
  cylinder(drawn, 35, 60, 'pipe', [x, drainY, drop - 34], UP, 24);
  cylinder(drawn, outletRadius, reach, 'pipe', [x, (drainY + trapY) / 2, arm], FRONT, 16);
  cylinder(drawn, 30, arm + outletRadius, 'pipe', [x, trapY, (arm + outletRadius) / 2], UP, 24);
  cylinder(drawn, outletRadius, outlet.length, 'pipe',
    [x, trapY + outlet.length / 2, outlet.height], FRONT, 16);
  if (toWall > 0) {
    cylinder(drawn, socketRadius, toWall, 'pipe', [x, -toWall / 2, outlet.height], FRONT, 16);
  }
  const size: Size = { width: 2 * drainRadius, depth: -drainY + drainRadius, height: drop };
  return drawnAs(drawn, size, [x, drainY, drop]);
}

/* ================= THE BATHROOM, THE BUILDING ================= */

/** a basin standing on a top: its walls, its bottom, a shelf at its back for the tap, its plug
    in its colour */
function basinShape(basin: BasinDimensions): Shape {
  const { width, depth, height } = basin.body;
  const { wallThickness: wall, shelfDepth: shelf, material } = basin;
  const drawn = drawing();
  const part = (x: Range, y: Range, h: Range): void => box(drawn, spanned(x, y, h), material);
  part([0, width], [-shelf, 0], [0, height]);
  part([0, width], [-depth, wall - depth], [0, height]);
  part([0, wall], [wall - depth, -shelf], [0, height]);
  part([width - wall, width], [wall - depth, -shelf], [0, height]);
  part([wall, width - wall], [wall - depth, -shelf], [0, wall]);
  cylinder(drawn, 21, 3, material, [width / 2, -(shelf + depth) / 2, wall + 1.5], UP, 32);
  return drawnAs(drawn, { width, depth, height }, [width / 2, 0, 0]);
}

/** a basin's tap: its body, its spout toward the front, its lever toward the back; in the
    fittings' metal */
function basinTapShape(tap: BasinTapDimensions): Shape {
  const x = 25;
  const y = -65;
  const drawn = drawing();
  cylinder(drawn, 25, 6, 'metal', [x, y, 3], UP, 32);
  cylinder(drawn, 18, tap.height - 30, 'metal', [x, y, (tap.height - 30) / 2], UP, 32);
  cylinder(drawn, 9, tap.spoutLength, 'metal', [x, y - tap.spoutLength / 2, tap.height - 40],
    FRONT, 20);
  cylinder(drawn, 6, 70, 'metal', [x, y + 30, tap.height - 10], FRONT, 16);
  return drawnAs(drawn, { width: 50, depth: -y + tap.spoutLength, height: tap.height }, [x, y, 0]);
}

/** a shape drawn in the size the room gives, at its zero */
const sized = (drawn: Drawing, size: Size): Shape => drawnAs(drawn, size, [0, 0, 0]);

function mirrorShape(size: Size): Shape {
  const { width, depth, height } = size;
  const drawn = drawing();
  box(drawn, spanned([0, width], [8 - depth, 0], [0, height]), 'led');
  box(drawn, spanned([15, width - 15], [-depth, 8 - depth], [15, height - 15]), 'mirror');
  return sized(drawn, size);
}

function wallCabinetShape(material: string, size: Size): Shape {
  const { width, depth, height } = size;
  const drawn = drawing();
  openFront(drawn, spanned([0, width], [18 - depth, 0], [0, height]), 16, material);
  box(drawn, spanned([1, width - 1], [-depth, 18 - depth], [1, height - 1]), material);
  return sized(drawn, size);
}

/** a glass door in a niche: its pane, the whole of its body, turning about its edge on the
    hand's side (left: its x 0) out to the front */
function glassDoorShape(door: GlassDoorDimensions, hand: Hand): Shape {
  const { width, depth, height } = door.body;
  const drawn = drawing();
  box(drawn, spanned([0, width], [-depth, 0], [0, height]), door.material, 'door');
  drawn.movers.push({ id: 'door', pivot: [hand === 'left' ? 0 : width, -depth, 0], axis: UP,
    sign: hand === 'left' ? -1 : 1, travel: door.angle });
  return sized(drawn, { width, depth, height });
}

/** a walk-in screen across the shower: a fixed pane at the end, a door on it turning about its
    inner edge, out a quarter turn; the profiles in the fittings' metal */
function showerScreenShape(fixedWidth: number, size: Size): Shape {
  const { width, depth, height } = size;
  const pane = 8;
  const paneFront = -depth / 2 - pane / 2;
  const paneBack = -depth / 2 + pane / 2;
  const fixedFrom = width - fixedWidth;
  const drawn = drawing();
  box(drawn, spanned([fixedFrom, width], [paneFront, paneBack], [0, height]), 'glass');
  box(drawn, spanned([width - 12, width], [-depth, 0], [0, height]), 'metal');
  box(drawn, spanned([fixedFrom, width], [-depth, 0], [0, 12]), 'metal');
  drawn.movers.push({ id: 'door', pivot: [fixedFrom - 5, -depth / 2, 0], axis: UP,
    sign: -1, travel: 90 });
  box(drawn, spanned([5, fixedFrom - 5], [paneFront, paneBack], [5, height]), 'glass', 'door');
  box(drawn, spanned([20, 40], [paneFront - 6, paneBack + 6], [840, 1260]), 'metal', 'door');
  return sized(drawn, size);
}

function linearDrainShape(size: Size): Shape {
  const { width, depth, height } = size;
  const drawn = drawing();
  box(drawn, spanned([0, width], [-depth, 0], [0, height]), 'steelPolished');
  return sized(drawn, size);
}

/** a cylinder of two radii, at its bottom and its top */
function tapered(into: Drawing, at: Vec3, axis: Vec3, length: number, segments: number,
  material: string, bottom: number, top = bottom): void {
  add(into, { form: 'cylinder', radius: [bottom, top], length, segments, material, at, axis });
}

/** a towel rail: its upright tubes at its ends, held off the wall by brackets, fed from below;
    its bars between them in groups, pitch apart */
function towelRailShape(towelRail: TowelRailDimensions, size: Size): Shape {
  const { width, depth, height } = size;
  const { rail, bracket, inlet, bar } = towelRail;
  const drawn = drawing();
  const [inletBottom, inletTop] = inlet.heights;
  for (const x of [rail.radius, width - rail.radius]) {
    tapered(drawn, [x, -depth, height / 2], UP, height, 20, 'metal', rail.radius);
    for (const at of bracket.heights) {
      tapered(drawn, [x, -depth / 2, at], FRONT, depth, 12, 'metal', bracket.radius);
    }
    tapered(drawn, [x, -depth, (inletBottom + inletTop) / 2], UP, inletTop - inletBottom, 12,
      'metal', inlet.radius);
  }
  for (const [from, to] of bar.groups) {
    for (let at = from; at <= to; at += bar.pitch) {
      tapered(drawn, [width / 2, -depth, at], [-1, 0, 0], bar.length, 14, 'metal', bar.radius);
    }
  }
  return sized(drawn, size);
}

/** a WC's frame in the wall: its button plate on the wall's face, its posts, its rail and top,
    its cistern between them, its feet. From the wall: positive */
function wcFrameShape(wcFrame: WcFrameDimensions, size: Size): Shape {
  const { width, depth, height } = size;
  const { plate, frame, cistern, feet } = wcFrame;
  const middle = width / 2;
  const profile = frame.profileSize;
  const steel: Range = [-frame.fromWall[1], -frame.fromWall[0]];
  const drawn = drawing();
  box(drawn, spanned([middle - plate.width / 2, middle + plate.width / 2],
    [-depth - plate.thickness, -depth],
    [plate.centreHeight - plate.height / 2, plate.centreHeight + plate.height / 2]), 'metal');
  const [slotWidth, slotHeight] = plate.slot;
  box(drawn, spanned([middle - slotWidth / 2, middle + slotWidth / 2],
    [-depth - plate.thickness - 1, -depth - plate.thickness],
    [plate.centreHeight - slotHeight / 2, plate.centreHeight + slotHeight / 2]), 'slot');
  box(drawn, spanned([0, profile], steel, [0, height]), 'frameSteel');
  box(drawn, spanned([width - profile, width], steel, [0, height]), 'frameSteel');
  box(drawn, spanned([0, width], steel, [height - profile, height]), 'frameSteel');
  box(drawn, spanned([0, width], steel, [frame.railHeight, frame.railHeight + profile]),
    'frameSteel');
  box(drawn, spanned([cistern.inset, width - cistern.inset],
    [-cistern.fromWall[1], -cistern.fromWall[0]], cistern.heights), 'cisternBlue');
  const feetY: Range = [-feet.fromWall[1], -feet.fromWall[0]];
  box(drawn, spanned([0, feet.width], feetY, [0, feet.height]), 'frameSteel');
  box(drawn, spanned([width - feet.width, width], feetY, [0, feet.height]), 'frameSteel');
  return sized(drawn, size);
}

/** a corner shower: a fixed pane and a door along the front line, a side pane, a post in the
    corner, profiles at the walls, the bottom and the top; the door turns on its hinges at the
    fixed pane's end */
function showerCornerShape(shower: ShowerCornerDimensions, size: Size): Shape {
  const half = shower.glassThickness / 2;
  const y = -shower.frontFromWall;
  const x = shower.frontWidth;
  const top = shower.paneHeight;
  const profile = 12.5;
  const back = y - shower.sideLength;
  const drawn = drawing();
  const metal = (across: Range, along: Range, up: Range): void =>
    box(drawn, spanned(across, along, up), 'metal');
  drawn.movers.push({ id: 'door', pivot: [shower.fixedWidth, y, 0], axis: UP,
    sign: shower.door.sign,
    travel: shower.door.angle });
  box(drawn, spanned([0, shower.fixedWidth], [y - half, y + half], [0, top]), 'glass');
  metal([0, 12], [y - profile, y + profile], [0, top]);
  metal([0, shower.fixedWidth], [y - profile, y + profile], [0, 12]);
  box(drawn, spanned([x - half, x + half], [back, y], [0, top]), 'glass');
  metal([x - profile, x + profile], [back, back + 12], [0, top]);
  metal([x - profile, x + profile], [back, y], [0, 12]);
  metal([x - 10, x + 10], [y - 10, y + 10], [0, top]);
  metal([0, x], [y - 10, y + 10], [top - 10, top + 10]);
  metal([x - 10, x + 10], [back, y], [top - 10, top + 10]);
  for (const centre of [1750, 300]) {
    metal([shower.fixedWidth, shower.fixedWidth + 40], [y - 11, y + 11],
      [centre - 37.5, centre + 37.5]);
  }
  box(drawn, spanned([shower.fixedWidth + 5, x - 15], [y - half, y + half], [0, top]), 'glass',
    'door');
  const handle = x - 70;
  box(drawn, spanned([handle - 6, handle + 6], [y + 15, y + 45], [840, 1260]), 'metal', 'door');
  box(drawn, spanned([handle - 6, handle + 6], [y - 45, y - 15], [840, 1260]), 'metal', 'door');
  return sized(drawn, size);
}

/** a shower set: its arm out of the wall to the rain head, its thermostat on its plate with
    two knobs, its hand shower in its holder on a hose from its outlet */
function showerSetShape(set: ShowerSetDimensions, size: Size): Shape {
  const { arm, head, thermostat, handset } = set;
  const armX = arm.x;
  const top = arm.h + arm.rise;
  const [thermostatFrom, thermostatTo] = thermostat.x;
  const thermostatMiddle = (thermostatFrom + thermostatTo) / 2;
  const drawn = drawing();
  box(drawn, spanned(thermostat.x, [-8, 0], [thermostat.h - 65, thermostat.h + 65]), 'metal');
  box(drawn, spanned([handset.x - 15, handset.x + 15], [-35, -5], [handset.h, handset.h + 60]),
    'metal');
  add(drawn, { form: 'tube', points: [[armX, 0, arm.h],
    [armX, -arm.reach / 2, arm.h + arm.rise / 2], [armX, -arm.reach, top]], radius: 11,
  segments: 12, material: 'metal' });
  tapered(drawn, [armX, -6, arm.h], FRONT, 12, 32, 'metal', 30);
  tapered(drawn, [armX, -arm.reach - 20, top - 5], UP, 12, 48, 'metal', head.radius);
  tapered(drawn, [armX, -arm.reach - 20, top - 12], UP, 2, 48, 'showerHead', head.radius - 20);
  for (const x of [thermostatMiddle - 60, thermostatMiddle + 60]) {
    tapered(drawn, [x, -28, thermostat.h], FRONT, 40, 32, 'metal', 28);
  }
  tapered(drawn, [handset.x, -15, handset.h - 220], FRONT, 30, 32, 'metal', 20);
  tapered(drawn, [handset.x, -60, handset.h + 100], [0, 0.2474, 0.9689], 200, 32, 'metal', 13, 16);
  tapered(drawn, [handset.x, -90, handset.h + 210], [0, -0.9689, 0.2474], 20, 32, 'metal', 40);
  add(drawn, { form: 'tube', points: [[handset.x, -30, handset.h - 220],
    [handset.x + 20, -80, handset.h - 520], [handset.x - 20, -100, handset.h - 670],
    [handset.x - 10, -90, handset.h - 370], [handset.x, -60, handset.h]], radius: 7,
  segments: 40, material: 'metal' });
  return sized(drawn, size);
}

/** a bath tap standing on the floor: its plate, its column, its spout out over the bath, its
    lever on top, its hand shower in its holder at the column's side */
function floorTapShape(tap: FloorTapDimensions, size: Size): Shape {
  const { column, plate, spout } = tap;
  const y = -size.depth / 2;
  const x = column.x;
  const drawn = drawing();
  box(drawn, spanned([x - 10, spout.reach], [y - 17, y + 17], [spout.h, spout.h + 22]), 'metal');
  box(drawn, spanned([x - 16, x - 4], [y - 6, y + 6], [column.height + 15, column.height + 55]),
    'metal');
  box(drawn, spanned([x - 43, x - 13], [y - 10, y + 10],
    [column.height - 116, column.height - 104]), 'metal');
  tapered(drawn, [x, y, 6], UP, 12, 32, 'metal', plate.radius);
  tapered(drawn, [x, y, column.height / 2], UP, column.height, 32, 'metal', column.radius);
  tapered(drawn, [x - 45, y, column.height - 220], UP, 200, 32, 'metal', 16);
  return sized(drawn, size);
}

/* ---------- the loft a bath and a WC bowl are made by ---------- */

/** the points round a loft's section */
const SECTION_POINTS = 72;

/** a section of a loft: its place along the loft, its half widths across, its roundness (above,
    below), its middle */
interface LoftSection {
  readonly along: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly roundness: number;
  readonly roundnessBelow?: number;
  readonly middleX: number;
  readonly middleH: number;
}

/** a superellipse's point at an angle, its roundness */
function superellipse(angle: number, roundness: number): Vec2 {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [Math.sign(cosine) * Math.pow(Math.abs(cosine), 2 / roundness),
    Math.sign(sine) * Math.pow(Math.abs(sine), 2 / roundness)];
}

/** a solid lofted through its sections, capped at both ends: its points and triangles in its
    own axes */
function loft(sections: readonly LoftSection[]):
  { readonly positions: readonly number[]; readonly index: readonly number[] } {
  const ring = (section: LoftSection): readonly Vec3[] =>
    Array.from({ length: SECTION_POINTS }, (_, j): Vec3 => {
      const angle = j / SECTION_POINTS * Math.PI * 2;
      const roundness = Math.sin(angle) < 0 ? section.roundnessBelow ?? section.roundness
        : section.roundness;
      const [across, up] = superellipse(angle, roundness);
      return [section.halfWidth * across + section.middleX, section.along,
        section.halfHeight * up + section.middleH];
    });
  const positions: number[] = [];
  const index: number[] = [];
  const rings = sections.map(ring);
  for (const each of rings) for (const point of each) positions.push(...point);
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < SECTION_POINTS; j++) {
      const here = i * SECTION_POINTS + j;
      const next = i * SECTION_POINTS + (j + 1) % SECTION_POINTS;
      const above = (i + 1) * SECTION_POINTS + j;
      const aboveNext = (i + 1) * SECTION_POINTS + (j + 1) % SECTION_POINTS;
      index.push(here, above, next, next, above, aboveNext);
    }
  }
  const cap = (points: readonly Vec3[], section: LoftSection, up: boolean): void => {
    const base = positions.length / 3;
    for (const point of points) positions.push(...point);
    positions.push(section.middleX, section.along, section.middleH);
    for (let j = 0; j < SECTION_POINTS; j++) {
      const here = base + j;
      const next = base + (j + 1) % SECTION_POINTS;
      if (up) index.push(base + SECTION_POINTS, next, here);
      else index.push(base + SECTION_POINTS, here, next);
    }
  };
  const first = rings[0];
  const last = rings[rings.length - 1];
  const firstSection = sections[0];
  const lastSection = sections[sections.length - 1];
  if (first === undefined || last === undefined || firstSection === undefined
    || lastSection === undefined) {
    throw new Error('library: a loft of no sections');
  }
  cap(first, firstSection, false);
  cap(last, lastSection, true);
  return { positions, index };
}

/** a solid lofted through its sections, set in the product's axes by its matrix (3 rows of 4);
    a matrix that mirrors: its triangles turned back, their faces out */
function lofted(into: Drawing, sections: readonly LoftSection[],
  matrix: readonly (readonly [number, number, number, number])[], material: string): void {
  const [first, second, third] = matrix;
  if (first === undefined || second === undefined || third === undefined) {
    throw new Error('library: a loft\'s matrix of 3 rows');
  }
  const determinant = first[0] * (second[1] * third[2] - second[2] * third[1])
    - first[1] * (second[0] * third[2] - second[2] * third[0])
    + first[2] * (second[0] * third[1] - second[1] * third[0]);
  const solid = loft(sections);
  const corner = (triangles: readonly number[], k: number): number => {
    const point = triangles[k];
    if (point === undefined) throw new Error('library: a loft\'s triangle short of a corner');
    return point;
  };
  const turned = (triangles: readonly number[]): readonly number[] =>
    triangles.flatMap((_, k) => k % 3 ? []
      : [corner(triangles, k), corner(triangles, k + 2), corner(triangles, k + 1)]);
  const index = determinant < 0 ? turned(solid.index) : solid.index;
  add(into, { form: 'mesh', positions: solid.positions, index, matrix: matrix.flat(), material });
}

/** a freestanding bath: its shell lofted up its outside to its rim and down its inside to its
    floor (each section: its height, its insets from half its width and depth, its roundness),
    its waste on the floor */
function bathShape(bath: BathDimensions, size: Size): Shape {
  const { width, depth, height } = size;
  const { rimWidth: rim, floorHeight: floor } = bath;
  const drawn = drawing();
  const shell: readonly (readonly [number, number, number, number])[] = [
    [0, 120, 90, 3.4], [50, 60, 45, 3.7], [200, 15, 12, 4], [height - 20, 0, 0, 4],
    [height, 0, 0, 4], [height, rim, rim, 4], [height - 40, rim + 6, rim + 6, 4],
    [height - 260, 80, 70, 4], [floor + 60, 170, 120, 4], [floor, 290, 180, 3.4]
  ];
  const sections = shell.map(([along, insetAlong, insetAcross, roundness]): LoftSection => ({
    along, halfWidth: width / 2 - insetAlong, halfHeight: depth / 2 - insetAcross, roundness,
    middleX: width / 2, middleH: -depth / 2
  }));
  lofted(drawn, sections, [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]], bath.material);
  tapered(drawn, [width / 2, -depth / 2, floor + 2], UP, 4, 32, 'metal', 22);
  return sized(drawn, size);
}

/** a wall-hung WC bowl: its bowl, its rim, its seat on it, lofted from the wall out (each
    section: its height from the rim's top, its insets, its roundness above and below); its
    bolts through it into the frame */
function wcBowlShape(bowl: WcBowlDimensions, size: Size): Shape {
  const { width, depth } = size;
  const top = bowl.rimHeight;
  const matrix: readonly (readonly [number, number, number, number])[] =
    [[1, 0, 0, width / 2], [0, 0, -1, 0], [0, 1, 0, 0]];
  const drawn = drawing();
  const part = (rows: readonly (readonly [number, number, number, number, number])[],
    middle?: number): readonly LoftSection[] =>
    rows.map(([along, insetAlong, insetAcross, roundness, roundnessBelow]) => {
      const halfHeight = depth / 2 - insetAcross;
      return { along: top + along, halfWidth: width / 2 - insetAlong, halfHeight, roundness,
        roundnessBelow, middleX: 0, middleH: middle ?? halfHeight };
    });
  lofted(drawn, part([[-172, 75, 75, 2.4, 5], [-147, 45, 40, 2.4, 5], [-107, 17, 13, 2.5, 5.5],
    [-62, 4, 1, 2.5, 6], [-25, 1, -2, 2.5, 6], [-17, 4, 1, 2.5, 6]]), matrix, bowl.material);
  lofted(drawn, part([[-16, -1, -5, 2.5, 6], [-3, -1, -5, 2.5, 6], [0, 1, -3, 2.5, 6]]), matrix,
    bowl.material);
  lofted(drawn, part([[1, 1, -1, 2.5, 6], [13, 3, 2, 2.5, 6], [19, 12, 13, 2.5, 6]], depth / 2 + 3),
    matrix, bowl.material);
  for (const x of [bowl.bolts.inset, width - bowl.bolts.inset]) {
    tapered(drawn, [x, -30, top + bowl.bolts.h], [-1, 0, 0], 30, 32, 'metal', 12);
  }
  return sized(drawn, size);
}

function boxShape(material: string, size: Size): Shape {
  const { width, depth, height } = size;
  const drawn = drawing();
  box(drawn, spanned([0, width], [-depth, 0], [0, height]), material);
  return sized(drawn, size);
}

function pipeShape(pipe: PipeDimensions, size: Size): Shape {
  const { width, depth, height } = size;
  const drawn = drawing();
  tapered(drawn, [width / 2, -depth / 2, height / 2], ACROSS, width, pipe.segments, pipe.material,
    depth / 2);
  return sized(drawn, size);
}

function riserShape(riser: RiserDimensions, size: Size): Shape {
  const { width, depth, height } = size;
  const { socket } = riser;
  const drawn = drawing();
  tapered(drawn, [width / 2, -depth / 2, height / 2], UP, height, riser.segments, riser.material,
    width / 2);
  tapered(drawn, [width / 2, -depth / 2, socket.centreHeight], UP, socket.height, riser.segments,
    riser.material, socket.radius);
  return sized(drawn, size);
}

/* ================= A PART AS A SOLID ================= */

/** the plane facing +x: its x along y, its y along h (an extrusion's outline) */
const FACING_X = { normal: ACROSS, offset: 0 };

/** a box; an extrusion along x; else none (round or flat) */
function solidOf(part: Part): Solid | undefined {
  if (part.form === 'box') return geometry.solid.of(part.box);
  if (part.form !== 'extrude' || !geometry.vector.near(part.axis, ACROSS)) return undefined;
  const outline = part.outline.map((point): Vec2 => [point[0] + part.at[1], point[1] + part.at[2]]);
  return geometry.solid.sweep(FACING_X, geometry.region.ofPolygon(outline),
    [part.at[0], part.at[0] + part.length]);
}

/* ================= A BOARD CUT TO SIZE ================= */

/** a framed board's panel: at least so much wider and higher than its frame, each way */
const FRAMED_PANEL_LEAST = 20;

/** a box of a board round its cut-outs: its look, its faces finished only where they are the
    board's own (a cut-out's faces bare, as cut) */
function boardBox(of: Box, whole: Box, look: BoardLook): SolidPart {
  const RANGES: readonly (keyof Box)[] = ['x', 'y', 'h'];
  const own = look.finished?.filter(way => RANGES.every((key, k) => {
    const sign = way[k] ?? 0;
    return sign === 0 || Math.abs(of[key][sign < 0 ? 0 : 1] - whole[key][sign < 0 ? 0 : 1])
      < 1e-6;
  }));
  return { form: 'solid', solid: geometry.solid.of(of),
    look: { ...look, ...(own ? { finished: own } : {}) } };
}

function boardShape(box: Box, look: BoardLook, frame: number, cutouts: readonly Box[]):
  readonly SolidPart[] {
  const { x, y, h } = box;
  const framed = frame > 0 && x[1] - x[0] > 2 * frame + FRAMED_PANEL_LEAST
    && h[1] - h[0] > 2 * frame + FRAMED_PANEL_LEAST;
  if (framed) {
    /* its frame round, its panel set back half the board */
    const inner: Range = [h[0] + frame, h[1] - frame];
    const parts: readonly Box[] = [{ x, y, h: [h[1] - frame, h[1]] },
      { x, y, h: [h[0], h[0] + frame] }, { x: [x[0], x[0] + frame], y, h: inner },
      { x: [x[1] - frame, x[1]], y, h: inner },
      { x: [x[0] + frame, x[1] - frame], y: [(y[0] + y[1]) / 2, y[1]], h: inner }];
    return parts.map((part): SolidPart => ({ form: 'solid', solid: geometry.solid.of(part),
      look }));
  }
  /* round its cut-outs: a strip between each two of their ends along x, its boxes from the
     back between the holes over it */
  const ends = [...new Set([x[0], x[1], ...cutouts.flatMap(cut => cut.x)])]
    .filter(at => at >= x[0] && at <= x[1]).sort((a, b) => a - b);
  const parts: Box[] = [];
  for (let k = 0; k + 1 < ends.length; k++) {
    const a = ends[k] ?? x[0];
    const b = ends[k + 1] ?? x[1];
    let to = y[1];
    for (const cut of cutouts.filter(each => each.x[0] <= a && each.x[1] >= b)
      .sort((p, q) => q.y[1] - p.y[1])) {
      if (cut.y[1] < to) parts.push({ x: [a, b], y: [cut.y[1], to], h });
      to = Math.min(to, cut.y[0]);
    }
    if (to > y[0]) parts.push({ x: [a, b], y: [y[0], to], h });
  }
  return parts.map(part => boardBox(part, box, look));
}

export const shapes: Shapes = {
  board: boardShape,
  solid: solidOf,
  hinge: hingeShape,
  bumper: bumperShape,
  drawerSystem: drawerSystemShape,
  bins: binsShape,
  ballRunners: ballRunnersShape,
  pullOutRunners: pullOutRunnersShape,
  shelfPin: shelfPinShape,
  cupHandle: cupHandleShape,
  leg: legShape,
  downlight: downlightShape,
  pendant: pendantShape,
  plinthGrille: plinthGrilleShape,
  oven: ovenShape,
  microwave: microwaveShape,
  sink: sinkShape,
  hob: hobShape,
  hood: hoodShape,
  fridgeFreezer: fridgeFreezerShape,
  dishwasher: dishwasherShape,
  coffeeMachine: coffeeMachineShape,
  airFryer: airFryerShape,
  kitchenTap: kitchenTapShape,
  trap: trapShape,
  basin: basinShape,
  basinTap: basinTapShape,
  mirror: mirrorShape,
  wallCabinet: wallCabinetShape,
  glassDoor: glassDoorShape,
  showerScreen: showerScreenShape,
  linearDrain: linearDrainShape,
  towelRail: towelRailShape,
  wcFrame: wcFrameShape,
  showerCorner: showerCornerShape,
  showerSet: showerSetShape,
  floorTap: floorTapShape,
  bath: bathShape,
  wcBowl: wcBowlShape,
  box: boxShape,
  pipe: pipeShape,
  riser: riserShape
};
