// ts/case/library/shapes.ts: the use cases of library/shapes, as the cabinets fit their
// fittings, the kitchen its appliances, the bathroom and the building their fixtures: each shape
// drawn from its maker's dimensions, written here, and what the room gives of where it stands;
// what a room reads of it: its size, its anchor, its parts' looks, its holes from its anchor,
// what moves and how.
// Every shape of every product of the library is compared with the prototype's by
// ts/test/library/catalog.parity.ts.
// Run: npx tsx ts/case/library/shapes.ts > ts/case/library/shapes.out

import type { Box, Vec3 } from '../../api/core/geometry';
import type {
  DrawerSystemDimensions, FridgeFreezerDimensions, HingeDimensions, HolePurpose, OvenDimensions,
  Part, Shape, TrapDimensions
} from '../../api/library/shapes';
import { geometry } from '../../src/core/geometry';
import { shapes as implemented } from '../../src/library/shapes';
import { covered, show, story, told } from '../../show';

const shapes = covered(implemented);

console.log('library/shapes');

/** its looks, each once, in the order drawn */
const looks = (shape: Shape): readonly string[] =>
  [...new Set(shape.parts.map(part => part.material))];

/** its holes from its anchor, as the room drills them: what for, where, which way */
const drilled = (shape: Shape): readonly (readonly [HolePurpose, Vec3, Vec3])[] =>
  shape.holes.map(hole => {
    const [x, y, h] = hole.at;
    const [anchorX, anchorY, anchorH] = shape.anchor;
    const at: Vec3 = [x - anchorX, y - anchorY, h - anchorH];
    return [hole.purpose, at, hole.axis];
  });

/** the moving parts its parts move with */
const moving = (shape: Shape): readonly string[] =>
  [...new Set(shape.parts.flatMap(part => part.mover === undefined ? [] : [part.mover]))];

/** how its moving parts turn: which, about what point, round what axis, which way, how far */
const turning = (shape: Shape): readonly (readonly [string, Vec3, Vec3, number, number])[] =>
  shape.movers.map(mover => [mover.id, mover.pivot, mover.axis, mover.sign, mover.travel]);

/** its lights: what each is, where, toward what (a spot's) */
const lit = (shape: Shape): readonly (readonly [string, Vec3, Vec3?])[] =>
  shape.lights.map(light => light.kind === 'spot' ? [light.kind, light.at, light.target]
    : [light.kind, light.at]);

/** its forms, each once, in the order drawn */
const forms = (shape: Shape): readonly string[] => [...new Set(shape.parts.map(part => part.form))];

const HINGE: HingeDimensions = {
  cup: { diameter: 35, depth: 13, fromEdge: 22, inDoor: 11.5 },
  plate: {
    height: 44, thickness: 8.5, fromFront: [30, 75],
    holes: { spacing: 32, fromFront: 37, diameter: 2.5, depth: 10 }
  }
};

story('A board cut to size: plain, a worktop round its cut-outs, a shaker front', () => {
  // prototype: room/cabinets.js:657 (the front's frame and panel); 733 (worktopBoards)
  const boxes = (parts: readonly { readonly solid: Parameters<typeof geometry.solid.bounds>[0]
  }[]): readonly unknown[] => parts.map(part => geometry.solid.bounds(part.solid));
  const side = shapes.board({ x: [0, 18], y: [-550, 0], h: [0, 720] }, { board: 'carcass' }, 0,
    []);
  show('a side: one box', boxes(side), [{ x: [0, 18], y: [-550, 0], h: [0, 720] }]);
  const top = shapes.board({ x: [0, 1000], y: [-600, 0], h: [0, 38] },
    { board: 'worktop', finished: [[0, -1, 0]] }, 0, [{ x: [200, 700], y: [-500, -100],
      h: [0, 38] }]);
  show('a worktop round a sink\'s cut-out: four boxes', boxes(top), [
    { x: [0, 200], y: [-600, 0], h: [0, 38] }, { x: [200, 700], y: [-100, 0], h: [0, 38] },
    { x: [200, 700], y: [-600, -500], h: [0, 38] }, { x: [700, 1000], y: [-600, 0], h: [0, 38] }]);
  show('its front edge finished where it is the worktop\'s, the cut-out\'s bare',
    top.map(part => (typeof part.look === 'object' && 'board' in part.look
      ? part.look.finished?.length : undefined)), [1, 0, 1, 1]);
  const door = shapes.board({ x: [0, 244], y: [-18, 0], h: [0, 717] }, { board: 'front' }, 50,
    []);
  show('a shaker door: its frame round, its panel set back 9', boxes(door), [
    { x: [0, 244], y: [-18, 0], h: [667, 717] }, { x: [0, 244], y: [-18, 0], h: [0, 50] },
    { x: [0, 50], y: [-18, 0], h: [50, 667] }, { x: [194, 244], y: [-18, 0], h: [50, 667] },
    { x: [50, 194], y: [-9, 0], h: [50, 667] }]);
  show('too small for a frame: one box', shapes.board({ x: [0, 100], y: [-18, 0],
    h: [0, 100] }, { board: 'front' }, 50, []).length, 1);
});

story('A hinge on a door, left and right', () => {
  // prototype: library/shapes.js:907 (hinge); room/cabinets.js:497, 498 (shapeOf, holesOf)
  const left = shapes.hinge(HINGE, 'left', 2, 0);
  show('its size', left.size, { width: 48, depth: 88.5, height: 48 });
  show('its anchor: the side, the front, its height', left.anchor, [2, -75, 24]);
  show('its looks: the metal, the markers', looks(left), ['zinc', 'markerHinge']);
  show('the cup turns with the door', moving(left), ['door']);
  show('its holes: the plate\'s in the side, the cup', drilled(left), [
    ['plate', [0, 37, -16], [-1, 0, 0]], ['plate', [0, 37, 16], [-1, 0, 0]],
    ['cup', [22, -2, 0], [0, -1, 0]]
  ]);
  const right = shapes.hinge(HINGE, 'right', 3, 0);
  show('on the right, 3 before the front: its anchor', right.anchor, [46, -75, 24]);
  show('its holes, the other way', drilled(right), [
    ['plate', [0, 37, -16], [1, 0, 0]], ['plate', [0, 37, 16], [1, 0, 0]],
    ['cup', [-22, -3, 0], [0, -1, 0]]
  ]);
});

story('A bumper in the carcass\'s front edge, up to the door', () => {
  // prototype: library/shapes.js:908 (bumper); room/cabinets.js:497, 498
  const bumper = shapes.bumper({ diameter: 5, depth: 11.5 }, 2);
  show('its size: the gap\'s depth', bumper.size, { width: 12, depth: 1.8, height: 12 });
  show('its looks', looks(bumper), ['gasket', 'markerHinge']);
  show('its hole, into the edge', drilled(bumper), [['bumper', [0, 0, 0], [0, 1, 0]]]);
});

const DRAWER: DrawerSystemDimensions = {
  sideFromCarcass: 22, sideThickness: 15.5, sideHeight: 83, fromBack: 36, fromFront: 16,
  holes: { diameter: 2.5, depth: 10, fromFront: [37, 261, 485], belowDrawer: 10 },
  hasGallery: false, isInner: false
};

story('Drawers of a system: an M drawer, a D drawer with its gallery, an inner drawer', () => {
  // prototype: library/shapes.js:909 (drawerSystem); room/cabinets.js:497, 498
  const drawer = shapes.drawerSystem(DRAWER, 564, 550);
  show('M: its size in a carcass 564 × 550', drawer.size, { width: 564, depth: 536, height: 95 });
  show('its anchor: the inner left side, the back', drawer.anchor, [0, 0, 16]);
  show('its parts: runners, sides, markers', drawer.parts.length, 10);
  show('its runners\' holes, in both sides', drilled(drawer), [
    ['runner', [0, -513, -10], [-1, 0, 0]], ['runner', [0, -289, -10], [-1, 0, 0]],
    ['runner', [0, -65, -10], [-1, 0, 0]], ['runner', [564, -513, -10], [1, 0, 0]],
    ['runner', [564, -289, -10], [1, 0, 0]], ['runner', [564, -65, -10], [1, 0, 0]]
  ]);
  const high = shapes.drawerSystem({ ...DRAWER, sideHeight: 224, hasGallery: true },
    464, 500);
  show('D in a carcass 464 × 500: its size', high.size, { width: 464, depth: 486, height: 300 });
  show('its parts: with the gallery\'s two rails', high.parts.length, 12);
  const inner = shapes.drawerSystem({ ...DRAWER, isInner: true }, 564, 550);
  show('inner: with its front and the insert', inner.parts.length, 16);
  show('its looks', looks(inner), ['zinc', 'drawerSide', 'markerRunner', 'insertGrey']);
});

story('Waste bins in a drawer', () => {
  // prototype: library/shapes.js:910 (bins); room/cabinets.js:497
  const bins = shapes.bins({ count: 3, height: 235 }, 564, 550);
  show('three side by side: their size', bins.size, { width: 519, depth: 510, height: 235 });
  show('five walls each', bins.parts.length, 15);
  show('nothing to drill', drilled(bins), []);
});

story('Ball runners beside a drawer\'s box', () => {
  // prototype: library/shapes.js:911 (ballRunners); room/cabinets.js:497, 498
  const runners = shapes.ballRunners({
    length: 400, height: 45, clearance: 13,
    holes: { diameter: 2.5, depth: 10, fromFront: [37, 229, 421], aboveBottom: 23 }
  }, 470);
  show('by a box 470 wide: their size', runners.size, { width: 496, depth: 400, height: 45.5 });
  show('their anchor: the box\'s left, its back', runners.anchor, [13, 0, 0]);
  show('the holes the runners reach, in both sides', drilled(runners), [
    ['runner', [-13, -363, 23], [-1, 0, 0]], ['runner', [-13, -171, 23], [-1, 0, 0]],
    ['runner', [483, -363, 23], [1, 0, 0]], ['runner', [483, -171, 23], [1, 0, 0]]
  ]);
});

story('A pull-out shelf\'s runners', () => {
  // prototype: library/shapes.js:912 (pullOutRunners); room/cabinets.js:497, 498
  const runners = shapes.pullOutRunners({
    length: 500, holes: { diameter: 2.5, depth: 10, fromFront: [37, 261, 485], belowShelf: 10 }
  }, 520, 5, 5);
  show('by a shelf 520 wide: their size', runners.size, { width: 530, depth: 500, height: 16 });
  show('their anchor: the shelf\'s left, the front', runners.anchor, [5, -500, 16]);
  show('their holes, under the shelf', drilled(runners), [
    ['runner', [-5, 37, -10], [-1, 0, 0]], ['runner', [-5, 261, -10], [-1, 0, 0]],
    ['runner', [-5, 485, -10], [-1, 0, 0]], ['runner', [525, 37, -10], [1, 0, 0]],
    ['runner', [525, 261, -10], [1, 0, 0]], ['runner', [525, 485, -10], [1, 0, 0]]
  ]);
});

story('Shelf pins under a shelf, in the left side and the right', () => {
  // prototype: library/shapes.js:913 (shelfPin); room/cabinets.js:497, 498
  const pin = { hole: { diameter: 5, depth: 10 }, belowShelf: 3 };
  const left = shapes.shelfPin(pin, 'left');
  show('its size', left.size, { width: 8, depth: 12, height: 12 });
  show('its anchor: the side\'s face, under the shelf', left.anchor, [0, -6, 9]);
  show('its hole, into the left side', drilled(left), [['shelfPin', [0, 0, -3], [-1, 0, 0]]]);
  const right = shapes.shelfPin(pin, 'right');
  show('in the right side: its anchor', right.anchor, [8, -6, 9]);
  show('its hole, into the right side', drilled(right), [['shelfPin', [0, 0, -3], [1, 0, 0]]]);
});

story('A cup handle on a drawer\'s front, lying; on a door, by its left edge', () => {
  // prototype: library/shapes.js:914 (cupHandle); room/cabinets.js:497, 498
  const handle = { length: 89, width: 22, depth: 30, holes: { spacing: 64, diameter: 5 } };
  const lying = shapes.cupHandle(handle, 'lying', 19);
  show('lying: its size', lying.size, { width: 89, depth: 30, height: 22 });
  show('its looks: the fittings\' metal', looks(lying), ['metal', 'markerHandle']);
  show('its holes, through the front', drilled(lying), [
    ['handle', [-32, 0, 0], [0, 1, 0]], ['handle', [32, 0, 0], [0, 1, 0]]
  ]);
  const upright = shapes.cupHandle(handle, 'left', 18);
  show('by the left edge: its size', upright.size, { width: 22, depth: 30, height: 89 });
  show('its holes, one over the other', drilled(upright), [
    ['handle', [0, 0, -32], [0, 1, 0]], ['handle', [0, 0, 32], [0, 1, 0]]
  ]);
  show('each as deep as the front', upright.holes.map(hole => hole.depth), [18, 18]);
});

story('A leg under a carcass 120 over the floor', () => {
  // prototype: library/shapes.js:915 (leg); room/cabinets.js:497
  const leg = shapes.leg({ radius: 15, footRadius: 24, footHeight: 12 }, 120);
  show('its size', leg.size, { width: 48, depth: 48, height: 120 });
  show('its anchor: its axis on the floor', leg.anchor, [24, -24, 0]);
  show('its column, its foot', leg.parts.map(part => part.form), ['cylinder', 'cylinder']);
});

story('A grille in the plinth, as wide as it may be', () => {
  // prototype: library/shapes.js:916 (plinthGrille); room/cabinets.js:497
  const grille = { width: 480, height: 60 };
  const whole = shapes.plinthGrille(grille, 600);
  show('where 600 is free: its maker\'s size', whole.size, { width: 480, depth: 3, height: 60 });
  show('its frame and slats', whole.parts.length, 42);
  const narrow = shapes.plinthGrille(grille, 400);
  show('where 400 is the most: its size', narrow.size, { width: 400, depth: 3, height: 60 });
  show('its anchor: its middle', narrow.anchor, [200, 0, 0]);
  show('fewer slats', narrow.parts.length, 36);
});

const OVEN: OvenDimensions = {
  body: { width: 558, height: 570, depth: 528.5 },
  fascia: { width: 594, height: 595, thickness: 19.5, bottom: 0 },
  door: { hinge: 'bottom', angle: 90 }, controlPanelHeight: 98
};

story('The oven under the worktop, and on feet', () => {
  // prototype: library/shapes.js:896 (builtIn); room/assembly.js:201 (shapeOf)
  const oven = shapes.oven(OVEN, 0);
  show('its size: its fascia before its body', oven.size,
    { width: 594, depth: 548, height: 595 });
  show('its anchor: the fascia\'s middle, the carcass\'s front', oven.anchor, [297, -528.5, 0]);
  show('its door turns down on its bottom edge', turning(oven),
    [['door', [0, -548, 0], [1, 0, 0], 1, 90]]);
  show('its parts', oven.parts.length, 26);
  show('its forms', forms(oven), ['box', 'cylinder', 'text']);
  const onFeet = shapes.oven(OVEN, 30);
  show('on feet 30 high: so much higher', onFeet.size.height, 625);
  show('its four feet more', onFeet.parts.length, 30);
  show('its door\'s edge on them', turning(onFeet), [['door', [0, -548, 30], [1, 0, 0], 1, 90]]);
});

story('The microwave over it: its door beside its control column', () => {
  // prototype: library/shapes.js:896 (builtIn); room/assembly.js:201
  const microwave = shapes.microwave({
    body: { width: 442, height: 338, depth: 315 },
    fascia: { width: 595, height: 382, thickness: 20, bottom: -13 },
    door: { hinge: 'left', angle: 90 }, controlColumnWidth: 153
  }, 0);
  show('its size', microwave.size, { width: 595, depth: 335, height: 382 });
  show('its anchor: its fascia below its body', microwave.anchor, [297.5, -315, 13]);
  show('its door turns on its left edge', turning(microwave),
    [['door', [78.5, -335, 0], [0, 0, 1], -1, 90]]);
  show('its parts', microwave.parts.length, 24);
});

story('The sink in the worktop, the hob beside it', () => {
  // prototype: library/shapes.js:897, 898 (sink, hob); room/assembly.js:201
  const sink = shapes.sink({
    body: { width: 720, depth: 460 }, bowl: { width: 660, height: 180, depth: 400 },
    rimHeight: 8, wallThickness: 10
  });
  show('the sink: its size', sink.size, { width: 720, depth: 460, height: 198 });
  show('its anchor: its middle, on the worktop', sink.anchor, [360, -230, 190]);
  show('its rim, its walls, its bottom: in granite', [sink.parts.length, looks(sink)],
    [9, ['granite']]);
  const hob = shapes.hob({ body: { width: 560, height: 44, depth: 490 },
    glass: { width: 590, depth: 520 } });
  show('the hob: its size', hob.size, { width: 590, depth: 520, height: 49 });
  show('its anchor: its middle, on the worktop', hob.anchor, [295, -260, 44]);
  show('its glass, its body, four zones, the slider', forms(hob), ['box', 'ring', 'rectangle']);
});

story('The hood on the wall, its chimney up to the ceiling', () => {
  // prototype: library/shapes.js:899 (hood); room/assembly.js:201
  const hood = {
    body: { width: 598, height: 380, depth: 390 }, chimney: { width: 250, depth: 220 }
  };
  const drawn = shapes.hood(hood, 650, 1100);
  show('its size: up to the ceiling', drawn.size, { width: 598, depth: 390, height: 1100 });
  show('its anchor: its middle, at the wall, its bottom: its zero', drawn.anchor, [299, 0, 0]);
  show('its two spots, toward the worktop', lit(drawn), [
    ['spot', [149, -300, -5], [149, -220, -650]], ['spot', [449, -300, -5], [449, -220, -650]]
  ]);
  show('its parts: its body, its chimney, its strip light', drawn.parts.length, 3);
});

const FRIDGE: FridgeFreezerDimensions = {
  body: { width: 558, height: 1772, depth: 545 }, doorDepth: 64,
  doors: { angle: 90, freezer: { bottom: 8, top: 702 }, fridge: { bottom: 733, top: 1745 } }
};

story('The fridge-freezer in its tall cabinet, its doors on either hand', () => {
  // prototype: library/shapes.js:900 (fridgeFreezer); room/assembly.js:201
  const right = shapes.fridgeFreezer(FRIDGE, 'right');
  show('its size', right.size, { width: 558, depth: 545, height: 1772 });
  show('its anchor: its middle, at its front', right.anchor, [279, -545, 0]);
  show('its doors turn on the right', turning(right), [
    ['freezer', [558, -545, 0], [0, 0, 1], 1, 90], ['fridge', [558, -545, 0], [0, 0, 1], 1, 90]
  ]);
  show('its parts', right.parts.length, 19);
  const left = shapes.fridgeFreezer(FRIDGE, 'left');
  show('on the left', turning(left), [
    ['freezer', [0, -545, 0], [0, 0, 1], -1, 90], ['fridge', [0, -545, 0], [0, 0, 1], -1, 90]
  ]);
});

story('The dishwasher, its door down on its bottom edge', () => {
  // prototype: library/shapes.js:901 (dishwasher); room/assembly.js:201
  const dishwasher = shapes.dishwasher({ body: { width: 598, height: 815, depth: 550 },
    door: { height: 719, angle: 90 } });
  show('its size', dishwasher.size, { width: 598, depth: 550, height: 815 });
  show('its anchor: its middle, at its front, on the floor', dishwasher.anchor, [299, -550, 0]);
  show('its door', turning(dishwasher), [['door', [0, -550, 96], [1, 0, 0], 1, 90]]);
  show('its tub, racks, spray arm, door', dishwasher.parts.length, 18);
});

story('A coffee machine, an air fryer on the shelf; the tap by the sink', () => {
  // prototype: library/shapes.js:919, 920, 923 (coffeeMachine, airFryer, kitchenTap);
  // room/assembly.js:201
  const machine = shapes.coffeeMachine({ width: 236, height: 348, depth: 429 });
  show('the machine: its size', machine.size, { width: 236, depth: 429, height: 348 });
  show('its anchor: its middle, at its front, on the shelf', machine.anchor, [118, -429, 0]);
  show('its parts', machine.parts.length, 20);
  const fryer = shapes.airFryer({ width: 315, height: 307, depth: 403 });
  show('an air fryer: its size', fryer.size, { width: 315, depth: 403, height: 307 });
  show('its anchor: its middle, at its front, on the shelf', fryer.anchor, [157.5, -403, 0]);
  show('its parts', fryer.parts.length, 9);
  const tap = shapes.kitchenTap({
    height: 253, length: 272, base: { diameter: 46, height: 135 }, tubeDiameter: 38, bendReach: 69,
    spout: { height: 220, reach: 233 }, lever: { height: 130, length: 94 }
  });
  show('the tap: its size', tap.size, { width: 58, depth: 272, height: 253 });
  show('its anchor: its axis, on the worktop', tap.anchor, [23, -39, 0]);
  show('in the fittings\' metal', looks(tap), ['metal']);
});

const TRAP: TrapDimensions = {
  drain: { diameter: 114 }, drop: [250, 300], reach: [210, 280],
  outlet: { height: 118, length: 86, diameter: 40, socketDiameter: 50 }
};

story('The trap under the sink: as short as it goes; to a wall further back', () => {
  // prototype: library/shapes.js:906 (trap); room/assembly.js:201
  const shortest = shapes.trap(TRAP, 250, 210, 0);
  show('at its least: its size', shortest.size, { width: 114, depth: 353, height: 250 });
  show('its anchor: the drain\'s axis, on the bowl\'s bottom', shortest.anchor, [57, -296, 250]);
  show('in pipe, its opening dark', looks(shortest), ['pipe', 'ovenInside']);
  const placed = shapes.trap(TRAP, 280, 250, 40);
  show('dropping 280, reaching 250, 40 to the wall', placed.size,
    { width: 114, depth: 433, height: 280 });
  show('with its pipe into the wall', placed.parts.length, 7);
});

story('The bathroom\'s basin on its top, its tap on the shelf', () => {
  // prototype: library/shapes.js:903, 904 (basin, basinTap); room/assembly.js:201
  const basin = shapes.basin({ body: { width: 600, depth: 400, height: 140 }, wallThickness: 12,
    shelfDepth: 110, material: 'ceramicWhite' });
  show('the basin: its size', basin.size, { width: 600, depth: 400, height: 140 });
  show('its anchor: its middle, at its back, on the top', basin.anchor, [300, 0, 0]);
  show('its walls, its bottom, its shelf, its plug: all white', [basin.parts.length, looks(basin)],
    [6, ['ceramicWhite']]);
  const tap = shapes.basinTap({ height: 175, spoutLength: 115 });
  show('the tap: its size', tap.size, { width: 50, depth: 180, height: 175 });
  show('its anchor: its axis, on the basin', tap.anchor, [25, -65, 0]);
});

story('On the walls: a mirror, a wall cabinet, a glass door in the niche', () => {
  // prototype: library/shapes.js:917, 918, 919 (mirror, wallCabinet, glassDoor);
  //   room/assembly.js:201
  const mirror = shapes.mirror({ width: 600, depth: 30, height: 800 });
  show('the mirror: its light, its glass', looks(mirror), ['led', 'mirror']);
  show('at its zero', mirror.anchor, [0, 0, 0]);
  const cabinet = shapes.wallCabinet('melamineWhite',
    { width: 400, depth: 150, height: 800 });
  show('the cabinet: its carcass, its door', cabinet.parts.length, 6);
  const door = shapes.glassDoor({ body: { width: 397, depth: 19, height: 797 },
    material: 'reededGlass', angle: 110 }, 'right');
  show('the door turns on its right edge', turning(door),
    [['door', [397, -19, 0], [0, 0, 1], 1, 110]]);
});

story('The shower: a screen, a corner shower, its set, its drain', () => {
  // prototype: library/shapes.js:920, 921, 924, 925 (showerScreen, linearDrain, showerCorner,
  //   showerSet); room/assembly.js:201
  const screen = shapes.showerScreen(400, { width: 1000, depth: 25, height: 2000 });
  show('the screen: its fixed pane, its door', screen.parts.length, 5);
  show('its door opens out', turning(screen), [['door', [595, -12.5, 0], [0, 0, 1], -1, 90]]);
  const corner = shapes.showerCorner({ glassThickness: 8, frontFromWall: 45, frontWidth: 1000,
    sideLength: 1000, fixedWidth: 400, paneHeight: 2000, door: { angle: 77, sign: 1 } },
  { width: 1013, depth: 1046, height: 2010 });
  show('the corner shower: its panes, posts, profiles', corner.parts.length, 14);
  show('its door', turning(corner), [['door', [400, -45, 0], [0, 0, 1], 1, 77]]);
  const set = shapes.showerSet({ arm: { x: 150, h: 2200, reach: 400, rise: 40 },
    head: { radius: 150 }, thermostat: { x: [30, 270], h: 1100 }, handset: { x: 380, h: 1220 } },
  { width: 400, depth: 420, height: 2240 });
  show('the set: its arm and hose as tubes', forms(set), ['box', 'tube', 'cylinder']);
  show('its parts', set.parts.length, 12);
  const drain = shapes.linearDrain({ width: 880, depth: 60, height: 4 });
  show('the drain', [drain.size, looks(drain)],
    [{ width: 880, depth: 60, height: 4 }, ['steelPolished']]);
});

story('A part as a solid: a box, an extrusion along x; a round part none', () => {
  // prototype: core/geometry.js:147 (solidOf: a box, a prism); room/assembly.js:255
  const hood = shapes.hood({
    body: { width: 598, height: 380, depth: 390 }, chimney: { width: 250, depth: 220 }
  }, 650, 1100);
  const bounds = (part: Part | undefined): Box | undefined => {
    const solid = part && shapes.solid(part);
    return solid && geometry.solid.bounds(solid);
  };
  show('the hood\'s body: its section pushed along x, 598 wide',
    bounds(hood.parts.find(part => part.form === 'extrude')),
    { x: [0, 598], y: [-390, 0], h: [0, 380] });
  show('its chimney: a box', bounds(hood.parts.find(part => part.form === 'box')),
    { x: [174, 424], y: [-220, 0], h: [380, 1100] });
  const leg = shapes.leg({ radius: 15, footRadius: 24, footHeight: 12 }, 120);
  show('a leg: round, no solid', leg.parts.map(part => shapes.solid(part)),
    leg.parts.map(() => undefined));
});

story('By the wall: a towel rail, a WC on its frame', () => {
  // prototype: library/shapes.js:922, 923, 928 (towelRail, wcFrame, wcBowl); room/assembly.js:201
  const rail = shapes.towelRail({ rail: { radius: 12.5 },
    bracket: { radius: 6, heights: [120, 1080] },
    inlet: { radius: 9, heights: [-55, -5] },
    bar: { radius: 9, length: 370, pitch: 50, groups: [[50, 350], [470, 720], [860, 1110]] } },
  { width: 400, depth: 55, height: 1200 });
  show('the rail: its tubes, brackets, inlets, bars', rail.parts.length, 27);
  const frame = shapes.wcFrame({
    plate: { width: 246, height: 164, centreHeight: 1000, thickness: 8, slot: [3, 130] },
    frame: { profileSize: 40, fromWall: [80, 120], railHeight: 400 },
    cistern: { inset: 60, fromWall: [40, 120], heights: [650, 1070] },
    feet: { width: 45, fromWall: [40, 160], height: 25 }
  }, { width: 500, depth: 150, height: 1120 });
  show('the frame: its plate, its steel, its cistern', looks(frame),
    ['metal', 'slot', 'frameSteel', 'cisternBlue']);
  const bowl = shapes.wcBowl({ rimHeight: 417, bolts: { inset: 60, h: 8 },
    material: 'ceramicWhite' }, { width: 360, depth: 530, height: 350 });
  show('the bowl: three lofts and two bolts', forms(bowl), ['mesh', 'cylinder']);
  show('its lofts\' points and triangles', bowl.parts.flatMap(part => part.form === 'mesh'
    ? [[part.positions.length / 3, part.index.length / 3]] : []),
  [[578, 864], [362, 432], [362, 432]]);
});

story('The bath and its tap standing on the floor', () => {
  // prototype: library/shapes.js:926, 927 (floorTap, bath); room/assembly.js:201
  const bath = shapes.bath({ rimWidth: 50, floorHeight: 100, material: 'acrylicWhite' },
    { width: 1700, depth: 750, height: 580 });
  show('the bath: its shell, its waste', forms(bath), ['mesh', 'cylinder']);
  show('its shell\'s points and triangles', bath.parts.flatMap(part => part.form === 'mesh'
    ? [[part.positions.length / 3, part.index.length / 3]] : []), [[866, 1440]]);
  const tap = shapes.floorTap({ column: { x: 60, radius: 22, height: 960 },
    plate: { radius: 45 }, spout: { reach: 312, h: 934 } },
  { width: 320, depth: 100, height: 1020 });
  show('the tap: its spout, lever, holder, plate, column, hand shower', tap.parts.length, 6);
});

story('The lamps: one in the ceiling, one hanging over a table', () => {
  // prototype: room/assembly.js:141 (lampOf, drawn in the room there)
  const downlight = shapes.downlight({ diameter: 70, depth: 100 }, 2600);
  show('a downlight: its size, up to the ceiling', downlight.size,
    { width: 70, depth: 70, height: 2600 });
  show('its anchor: under it, on the floor', downlight.anchor, [35, -35, 0]);
  show('its light: from its bulb, down', lit(downlight),
    [['spot', [35, -35, 2495], [35, -35, 0]]]);
  const pendant = shapes.pendant({ shadeDiameter: 300 }, 2600, 1750);
  show('a pendant: its cable, its shade, its rim, its bulb',
    pendant.parts.map(part => part.form), ['cylinder', 'cylinder', 'ring', 'cylinder']);
  show('its shade\'s rim at 1750', pendant.parts[2]?.form === 'ring' ? pendant.parts[2].at : [],
    [150, -150, 1750]);
  show('its lights: a soft one round its bulb, a spot down from it', lit(pendant),
    [['point', [150, -150, 1786]], ['spot', [150, -150, 1786], [150, -150, 0]]]);
});

story('The building: a hatch, a pipe, a riser', () => {
  // prototype: library/shapes.js:929, 930, 931 (box, pipe, riser); room/assembly.js:201
  const hatch = shapes.box('metal', { width: 200, depth: 6, height: 200 });
  show('the hatch: a box its size', [hatch.parts.length, looks(hatch)], [1, ['metal']]);
  const pipe = shapes.pipe({ segments: 24, material: 'pipe' },
    { width: 500, depth: 90, height: 90 });
  show('the pipe: along its length', pipe.parts.map(part => part.form === 'cylinder'
    ? [part.axis, part.radius] : []), [[[1, 0, 0], [45, 45]]]);
  const riser = shapes.riser({ segments: 32, socket: { radius: 95, height: 120, centreHeight: 350 },
    material: 'pipe' }, { width: 160, depth: 160, height: 2700 });
  show('the riser and its socket', riser.parts.map(part => part.form === 'cylinder'
    ? part.radius : []), [[80, 80], [95, 95]]);
});

told();
