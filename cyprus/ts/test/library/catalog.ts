// ts/test/library/catalog.ts: the use cases of library/catalog, as the rooms, the cabinets and the
// views will ask it, on the library's own files (ts/data/library). Each story names, in its
// prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/test/library/catalog.ts > ts/test/library/catalog.txt

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, thrown, told } from '../show';

console.log('library/catalog');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  try {
    return new Response(await readFile(url));
  } catch {
    return new Response(undefined, { status: 404 });
  }
}
globalThis.fetch = fromDisk;

const LIBRARY = new URL('../../data/library/', import.meta.url);
const library = covered(catalogs);
const catalog = covered(await library.open(LIBRARY), 'catalog');
/** a product, its operations noted for told() */
const product = (key: string, chosen?: Readonly<Record<string, string>>) =>
  covered(catalog.product(key, chosen), 'product');

const oak = await catalog.texture('egger-h1176');

story('The library opened: its groups, its materials', () => {
  // prototype: app/app.js:212 (openCatalog); app/finish.js:28, room/finish.js:38 (products of a
  //   group); app/view2d.js:44, room/finish.js:24 (the materials)
  show('boards', catalog.productKeys('boards').length, 20);
  show('the first board, by its key', catalog.productKeys('boards')[0], 'board-16-drawer-parts');
  show('materials', catalog.materialKeys().length, 61);
  const metals = catalog.materialKeys().filter(key => catalog.material(key).finish === 'metal');
  show('the metals of the fittings', metals, ['black', 'brass', 'nickel']);
  show('a group not in it', thrown(() => catalog.productKeys('lamps')), 'throws');
});

story('The kitchen\'s boards: as the cabinets cut them, as the views show them', () => {
  // prototype: room/cabinets.js:219, 220, 316, 401, 470, 750 (boardOf, lacquered, factoryEdges);
  //   app/view3d.js:250, 438 (lookOf)
  const carcass = product('egger-u708-st9-18');
  show('the carcass board: 18 thick, a sheet 2070 wide', carcass.kind('board'),
    { thickness: 18, depth: 2070, frameWidth: 0, lacquered: false, factoryEdges: [] });
  show('it looks: grey, its core chipboard', carcass.look,
    { finish: 'matt', color: '#9a9d9c', core: { color: '#cdbb94', surface: 'chipboard' } });
  const worktop = product('egger-worktop-h1180-st37-38x650').kind('board');
  show('the worktop: 650 deep, its front edge finished', [worktop.depth, worktop.factoryEdges],
    [650, ['front']]);
  show('the oak decor', product('egger-h1180-st37').look?.finish, 'decor');
  const front = product('shaker-english-navy-18');
  show('the shaker fronts: a frame 50 wide, lacquered', front.kind('board').frameWidth, 50);
  show('they look lacquered', front.look?.finish, 'lacquer');
  show('drawer parts: no depth given', product('board-16-drawer-parts').kind('board').depth,
    undefined);
});

story('A price as checked: in a shop, in a month', () => {
  // prototype: room/docs.js:138, 139 (a product's price, its links); house/docs.js:54, 83
  const runners = product('hafele-ball-runners-494-02', { length: '400' });
  show('the runners 400 long', runners.price?.amount, 28.54);
  show('where', runners.price?.shop?.name, 'M-HM Bielsko-Biała');
  show('when', runners.price?.checked, '2026-11');
  show('a page about them', runners.links.length > 0, true);
  show('drawer parts: no price known', product('board-16-drawer-parts').price, undefined);
});

story('Runners in the length chosen: the drawer\'s box as long as they', () => {
  // prototype: room/cabinets.js:579, 586, 594 (runnerFit, travelOf); 1098 (pullOutFit)
  const runners = product('hafele-ball-runners-494-02', { length: '400' });
  show('400 long, 13 each side, out all the way', runners.kind('runners'),
    { length: 400, gap: 13, travel: 400 });
  show('a pull-out shelf\'s', product('blum-movento-760h5000s').kind('runners').gap, 5);
  show('a length not made', thrown(() => product('hafele-ball-runners-494-02',
    { length: '420' })), 'throws');
});

story('Hinges on the kitchen\'s doors, clear of the shelves and the pins\' holes', () => {
  // prototype: room/cabinets.js:525, 580 (hingePost); 531 (hingeHeights); 648 (travelOf)
  const hinge = covered(product('blum-clip-top-blumotion-110-71b3550').kind('hinge'), 'hinge');
  show('the post it needs on a short door', hinge.post, 80);
  show('it opens', hinge.travel, 110);
  show('a base door 720 high: two', hinge.heights([100, 820], [], 18, []), [200, 720]);
  show('a tall door 2300 high: four', hinge.heights([50, 2350], [], 18, []),
    [150, 850, 1550, 2250]);
  show('a shelf at 210: the lower one over it', hinge.heights([100, 820], [210], 18, []),
    [249, 720]);
  const pins = [{ fromFront: 37, height: 265, diameter: 5 }];
  show('and a pin\'s hole under its plate\'s: up past it', hinge.heights([100, 820], [210], 18,
    pins), [254, 720]);
  show('a door taller than its maker\'s last row', hinge.heights([0, 3000], [], 18, []).length,
    4);
});

story('Drawers of a system: their boxes, an inner drawer over one', () => {
  // prototype: room/cabinets.js:554, 559 (systemDrawer); 561, 566 (travelOf); 565 (innerOver)
  const deep = covered(product('blum-tandembox-antaro-m-500').kind('drawerSystem'), 'drawers');
  const box = deep.drawerBox(true, 500, 16);
  show('on the carcass\'s bottom: lifted', box.lift, 35);
  show('its bottom board', box.boards[0], { x: [37.5, 462.5], y: [38, 514], h: [0, 16] });
  show('its back board', box.boards[1], { x: [43.5, 456.5], y: [38, 54], h: [16, 100] });
  show('over another drawer: lifted', deep.drawerBox(false, 500, 16).lift, 22);
  show('out all the way', deep.travel, 500);
  const inner = product('blum-tandembox-antaro-m-500-inner').kind('drawerSystem');
  show('an inner drawer over it: its bottom over this one\'s', deep.innerLift(inner), 123);
  show('a drawer not an inner one over it', thrown(() => deep.innerLift(deep)), 'throws');
});

story('Under the sink: the trap, the drain; the hob\'s cut-out', () => {
  // prototype: room/cabinets.js:727 (cutoutOf); 864 (trapFit, drainOf)
  const trap = covered(product('deante-space-saver-zxy-9917').kind('trap'), 'trap');
  show('a drain 400 from the wall', trap.layout(400), { drop: 250, reach: 280, toWall: 34 });
  show('a drain 340 from it', trap.layout(340), { drop: 250, reach: 254, toWall: 0 });
  show('a drain too near the wall', trap.layout(250), undefined);
  const sink = product('ikea-kilsviken').kind('sink');
  show('the sink\'s cut-out', sink.cutout, { width: 680, depth: 420 });
  show('its drain, under its middle', sink.drain, [0, 0, -180]);
  show('the hob\'s cut-out', product('electrolux-cit61443').kind('hob').cutout,
    { width: 560, depth: 490 });
});

story('The bathroom\'s basin: where its tap stands', () => {
  // prototype: room/cabinets.js:871, 876 (holeOf, the basin's holes)
  const basin = covered(product('catalano-green-lux-60x40', { material: 'ceramicWhite' })
    .kind('basin'), 'basin');
  show('its holes', basin.holes.map(hole => hole.purpose), ['drain', 'tap']);
  show('the tap\'s, on its top, before its back', basin.hole('tap'), [0, -55, 140]);
});

story('Appliances built in: their heights where they stand', () => {
  // prototype: room/cabinets.js:842, 852, 896, 948 (fitOf); 1064 (the fridge's body)
  const oven = covered(product('bosch-hba534bb3').kind('appliance'), 'appliance');
  show('the oven on feet 30', oven.heights({ feet: 30 }),
    { feet: 30, body: [30, 600], fascia: [30, 625] });
  const dishwasher = product('bosch-smv4hvx00e').kind('appliance');
  show('the dishwasher: its door', dishwasher.heights({ feet: 100 }).door, [96, 815]);
  const fridge = product('bosch-kis86afe0').kind('appliance');
  show('the fridge-freezer: as high as', fridge.body.height, 1772);
  show('its heights', fridge.heights(), { body: [0, 1772] });
});

story('Tiles: the sizes they are made in, as laid', () => {
  // prototype: room/assembly.js:47, 120, 121 (tileOf, formatsOf); app/finish.js:31 (a joint)
  const tile = covered(product('paradyz-authority-graphite').kind('tile'), 'tile');
  show('made in', tile.formats.length, 5);
  show('its own size', tile.module(), { length: 898, width: 898, joint: 2 });
  show('laid 598 × 1198, either way round', tile.module([1198, 598]),
    { length: 1198, width: 598, joint: 2 });
  show('a size not made', thrown(() => tile.module([600, 600])), 'throws');
  const oakTile = product('atlas-log-icon-oak-forest');
  show('a tile of one size', oakTile.kind('tile').formats, [[1200, 300]]);
  show('it looks: its face\'s image', oakTile.look, { finish: 'tile', texture: 'egger-h1180' });
});

story('Materials and images, as the views draw them', () => {
  // prototype: app/view3d.js:191, 209 (catalog.texture), 265 (catalog.material); core/plan.js:44
  show('insulation in a plan: hatched', catalog.material('insulation').hatch,
    ['#f3e6b0', '#b39a3c']);
  show('concrete in a plan: its colour', catalog.material('concrete').plan, '#7d7b76');
  show('plaster: a noise on it', catalog.material('plasterWhite').noise,
    { strength: 0.55, grain: 2, tile: 1100 });
  show('brass', catalog.material('brass').name, 'Gold (brass)');
  show('the oak decor\'s image: mm it covers', oak.size, [1250, 897]);
  show('a material not in it', thrown(() => catalog.material('marble')), 'throws');
});

story('A product with nothing to draw; a drawing not here yet', () => {
  // prototype: room/assembly.js:201 (shapeOf); room/cabinets.js:497, 498 (shapeOf, holesOf);
  //   app/view3d.js:342 (shapeOfNode)
  const screws = product('4pro-drywall-screw-3-5x35');
  show('its shape: no parts', screws.shape().parts, []);
  show('in the size given', screws.shape({ width: 50 }).size, { width: 50, depth: 0, height: 0 });
  show('no holes to drill', screws.holes(), []);
  show('the oven\'s: with the drawings, later', thrown(() => product('bosch-hba534bb3').shape()),
    'throws');
});

story('Asked wrong: it says which', () => {
  // prototype: room/cabinets.js:207, 218 (no product); room/assembly.js:96, 119
  show('a product not in it', thrown(() => catalog.product('ikea-bed')), 'throws');
  show('a board asked as a hinge', thrown(() => product('egger-u708-st9-18').kind('hinge')),
    'throws');
  show('an option it has not', thrown(() => catalog.product('egger-u708-st9-18',
    { metal: 'brass' })), 'throws');
});

told();
