// ts/case/library/catalog.ts: the use cases of library/catalog, as the rooms, the cabinets and the
// views will ask it. The library here is a small one, written below: each number a story shows
// comes from it. The library's own files are checked whole by ts/test/library/catalog.data.ts.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/library/catalog.ts > ts/case/library/catalog.out

import type { Options } from '../../api/library/catalog';
import { catalogs } from '../../src/library/catalog';
import { covered, show, story, thrown, told } from '../../show';

console.log('library/catalog');

/* ================= A SMALL LIBRARY ================= */

const FILES: { readonly [path: string]: object } = {
  'catalog.json': {
    format: 'catalog', version: 1,
    groups: ['appliances', 'boards', 'fasteners', 'hardware', 'sanitary', 'tiles']
  },
  'shops.json': {
    format: 'shops', version: 1,
    shops: { 'm-hm': { name: 'M-HM Bielsko-Biała', links: [{ name: 'm-hm.pl' }] } }
  },
  'materials.json': {
    format: 'materials', version: 2,
    materials: {
      black: { name: 'Black', finish: 'metal', color: '#1b1b1b', roughness: 0.4 },
      brass: { name: 'Gold (brass)', finish: 'metal', color: '#c9a54a', roughness: 0.3 },
      concrete: { color: '#8a8780', roughness: 0.9, plan: '#7d7b76' },
      insulation: { color: '#f3e6b0', roughness: 1, hatch: ['#f3e6b0', '#b39a3c'] },
      plasterWhite: { color: '#f2f0eb', roughness: 0.9, noise: { strength: 0.55, grain: 2,
        tile: 1100 } }
    }
  },
  'products/boards.json': {
    format: 'products', version: 7,
    products: {
      'board-16-drawer-parts': { name: '16 mm board, drawer parts', color: '#efefec',
        core: '#d9cfb4', coreSurface: 'chipboard', thickness: 16 },
      'egger-h1180-st37-38x650': { name: 'Oak worktop', code: 'H1180 ST37',
        maker: 'Egger', spec: 'Worktop 4100 × 650 × 38, the front edge finished',
        source: 'Egger\'s worktop range, its sizes', note: 'its offcut for the end panels',
        decor: 'Natural Halifax Oak', texture: 'egger-h1180', core: '#cdbb94',
        coreSurface: 'chipboard', thickness: 38, length: 4100, depth: 650, factoryEdges: ['front'],
        unit: 'pc',
        price: { amount: 1201.01 } },
      'egger-u708-st9-18': { name: 'Light grey chipboard', code: 'U708 ST9', decor: 'Light Grey',
        color: '#9a9d9c', core: '#cdbb94', coreSurface: 'chipboard', thickness: 18, length: 2800,
        depth: 2070,
        unit: 'sheet', price: { amount: 268.18 } },
      'shaker-english-navy-18': { name: 'Shaker front, English Navy', color: '#3a4868',
        core: '#b89d76', thickness: 18, frameWidth: 50, lacquered: true, unit: 'm²',
        price: { amount: 720 } }
    }
  },
  'products/tiles.json': {
    format: 'products', version: 7,
    products: {
      'graphite': { name: 'Graphite', length: 898, width: 898, joint: 2,
        formats: [[598, 598], [598, 1198], [898, 898]], texture: 'graphite', unit: 'm²' },
      'oak-plank': { name: 'Oak plank', length: 1200, width: 300, joint: 2,
        texture: 'egger-h1180', unit: 'm²' }
    }
  },
  'products/hardware.json': {
    format: 'products', version: 7,
    products: {
      'drawer-m': { name: 'Drawer M', shape: 'drawerSystem', length: 500,
        sideFromCarcass: 22, sideThickness: 15.5, fromBack: 36, fromFront: 16,
        holes: { diameter: 2.5, depth: 10, fromFront: [37, 261, 485], belowDrawer: 10 },
        box: { sideHeight: 83, backHeight: 84, bottom: { inset: 75, depth: 476, fromBack: 38 },
          back: { inset: 87 }, lift: { bottom: 35, above: 22 } } },
      'drawer-m-inner': { name: 'Drawer M, inner', shape: 'drawerSystem', length: 500,
        sideFromCarcass: 22, sideThickness: 15.5, fromBack: 36, fromFront: 16,
        holes: { diameter: 2.5, depth: 10, fromFront: [37, 261, 485], belowDrawer: 10 },
        box: { sideHeight: 83, backHeight: 84, bottom: { inset: 75, depth: 476, fromBack: 38 },
          back: { inset: 87 }, lift: { bottom: 35, above: 22 } }, inner: { gap: 40 } },
      'hinge': { name: 'Hinge with its plate', shape: 'hinge', post: 80, angle: 110,
        perDoor: [{ maxHeight: 900, count: 2 }, { maxHeight: 1600, count: 3 }, { count: 4 }],
        fromEnd: 100, aboveShelf: 30,
        cup: { diameter: 35, depth: 13, fromEdge: 22, inDoor: 11.5 },
        plate: { height: 44, thickness: 8.5, fromFront: [30, 75],
          holes: { spacing: 32, fromFront: 37, diameter: 2.5, depth: 10 } } },
      'downlight': { name: 'Downlight', shape: 'downlight', diameter: 70, depth: 100 },
      'pendant': { name: 'Pendant', shape: 'pendant', shadeDiameter: 300 },
      'shelf-pins': { name: 'Shelf pins', shape: 'shelfPin', belowShelf: 3,
        hole: { diameter: 5, depth: 10 } },
      'runners': { name: 'Ball runners', shape: 'ballRunners', clearance: 13, height: 45,
        holes: { diameter: 2.5, depth: 10, fromFront: [37, 229, 421], aboveBottom: 23 },
        unit: 'set',
        options: { length: {
          '300': { price: { amount: 26.57, shop: 'm-hm', checked: '2026-11' } },
          '400': { price: { amount: 28.54, shop: 'm-hm', checked: '2026-11' } }
        } } }
    }
  },
  'products/sanitary.json': {
    format: 'products', version: 7,
    products: {
      'basin': { name: 'Basin 60 × 40', shape: 'basin',
        body: { width: 600, depth: 400, height: 140 }, wallThickness: 12, shelfDepth: 110,
        holes: [{ for: 'drain', diameter: 60, along: 0, fromBack: 260 },
          { for: 'tap', diameter: 35, along: 0, fromBack: 55 }],
        options: { material: {
          ceramicWhite: { name: 'Basin 60 × 40, white' },
          ceramicBlack: { name: 'Basin 60 × 40, black' }
        } } },
      'mirror': { name: 'Mirror 60 × 80', shape: 'mirror',
        body: { width: 600, depth: 30, height: 800 } },
      'trap': { name: 'Space-saving trap', shape: 'trap', drain: { diameter: 114 },
        drop: [250, 300], reach: [210, 280],
        outlet: { height: 118, length: 86, diameter: 40, socketDiameter: 50 } }
    }
  },
  'products/appliances.json': {
    format: 'products', version: 7,
    products: {
      'dishwasher': { name: 'Dishwasher', shape: 'dishwasher',
        body: { width: 598, depth: 550, height: 815 }, door: { height: 719, angle: 90 } },
      'fridge': { name: 'Fridge-freezer', shape: 'fridgeFreezer',
        body: { width: 558, depth: 545, height: 1772 }, doorDepth: 64,
        doors: {
          angle: 90, freezer: { bottom: 8, top: 702 }, fridge: { bottom: 733, top: 1745 }
        } },
      'hob': { name: 'Induction hob', shape: 'hob', body: { width: 560, depth: 490, height: 44 },
        glass: { width: 590, depth: 520 }, cutout: { width: 560, depth: 490 } },
      'oven': { name: 'Oven', shape: 'oven', body: { width: 558, depth: 528.5, height: 570 },
        fascia: { width: 594, height: 595, thickness: 19.5, bottom: 0 },
        door: { hinge: 'bottom', angle: 90 }, controlPanelHeight: 98 },
      'sink': { name: 'Sink', shape: 'sink', body: { width: 720, depth: 460 },
        bowl: { width: 660, height: 180, depth: 400 }, rimHeight: 8, wallThickness: 10,
        cutout: { width: 680, depth: 420 } }
    }
  },
  'products/fasteners.json': {
    format: 'products', version: 7,
    products: { 'screws': { name: 'Drywall screws 3.5 × 35', unit: 'box', pack: 1000 } }
  },
  'textures/egger-h1180.json': {
    format: 'texture', version: 1, kind: 'wood', size: [1250, 897], faces: ['data:image/jpeg,']
  }
};

const LIBRARY = new URL('file:///library/');

/** the app reads its files by fetch; here they are the files above */
async function fromFiles(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  const file = FILES[url.href.slice(LIBRARY.href.length)];
  return file === undefined ? new Response(undefined, { status: 404 })
    : new Response(JSON.stringify(file));
}
globalThis.fetch = fromFiles;

const library = covered(catalogs);
const catalog = covered(await library.open(LIBRARY), 'catalog');
/** a product, its operations noted for told() */
const product = (key: string, options?: Options) =>
  covered(catalog.product(key, options), 'product');
const oak = await catalog.texture('egger-h1180');

/* ================= STORIES ================= */

story('The library opened: its groups, its materials', () => {
  // prototype: app/app.js:212 (openCatalog); app/finish.js:28, room/finish.js:38 (products of a
  //   group); app/view2d.js:44, room/finish.js:24 (the materials)
  show('boards, by key', catalog.productKeys('boards'), ['board-16-drawer-parts',
    'egger-h1180-st37-38x650', 'egger-u708-st9-18', 'shaker-english-navy-18']);
  const metals = catalog.materialKeys().filter(key => catalog.material(key).finish === 'metal');
  show('the metals of the fittings', metals, ['black', 'brass']);
  show('a group not in it', thrown(() => catalog.productKeys('lamps')), 'throws');
});

story('The kitchen\'s boards: as the cabinets cut them, as the views show them', () => {
  // prototype: room/cabinets.js:219, 220, 316, 401, 470, 750 (boardOf, lacquered, factoryEdges);
  //   app/view3d.js:250, 438 (lookOf)
  const carcass = product('egger-u708-st9-18');
  const { solids, ...board } = carcass.kind('board');
  show('the carcass board: 18 thick, a sheet 2070 wide', board,
    { thickness: 18, depth: 2070, length: 2800, frameWidth: 0, lacquered: false,
      factoryEdges: [] });
  show('a side cut of it: one box as drawn, in its look', solids({ x: [0, 18], y: [-550, 0],
    h: [0, 720] }, undefined, undefined, []).map(each => each.look),
  [{ board: 'egger-u708-st9-18' }]);
  show('it looks: grey, its core chipboard', carcass.look,
    { finish: 'matt', color: '#9a9d9c', core: { color: '#cdbb94', surface: 'chipboard' } });
  const worktop = product('egger-h1180-st37-38x650');
  show('the worktop: 650 deep, its front edge finished',
    [worktop.kind('board').depth, worktop.kind('board').factoryEdges], [650, ['front']]);
  show('it looks: the oak decor', worktop.look?.finish, 'decor');
  const front = product('shaker-english-navy-18');
  show('the shaker fronts: a frame 50 wide', front.kind('board').frameWidth, 50);
  show('a door cut of them: its frame and its panel', front.kind('board').solids({ x: [0, 244],
    y: [-18, 0], h: [0, 717] }, undefined, 'h', []).length, 5);
  show('they look lacquered, their core fibre', front.look,
    { finish: 'lacquer', color: '#3a4868', core: { color: '#b89d76', surface: 'fibre' } });
  show('drawer parts: no depth given', product('board-16-drawer-parts').kind('board').depth,
    undefined);
});

story('What a product is: its spec, its maker, where its sizes were read, what to know', () => {
  // prototype: room/docs.js:138 (a product's spec in the estimate); library/products/*.json
  const worktop = product('egger-h1180-st37-38x650');
  show('as its library has it', [worktop.maker, worktop.spec, worktop.source, worktop.note], [
    'Egger', 'Worktop 4100 × 650 × 38, the front edge finished',
    'Egger\'s worktop range, its sizes', 'its offcut for the end panels']);
  show('none given: none', [product('board-16-drawer-parts').spec,
    product('board-16-drawer-parts').maker], [undefined, undefined]);
});

story('Bought as it is sold: a sheet\'s size, a box\'s screws, its group', () => {
  // prototype: room/docs.js:138 (an estimate's quantity: sheets, boxes); library/catalog.json
  show('the groups, as catalog.json has them', catalog.groups(), ['appliances', 'boards',
    'fasteners', 'hardware', 'sanitary', 'tiles']);
  const sheet = product('egger-u708-st9-18');
  show('a sheet 2800 × 2070, its group', [sheet.kind('board').length, sheet.kind('board').depth,
    sheet.group], [2800, 2070, 'boards']);
  const screws = product('screws');
  show('screws: a box of 1000, its group', [screws.unit, screws.pack, screws.group],
    ['box', 1000, 'fasteners']);
  show('drawer parts: no size of a sheet, sold by no pack',
    [product('board-16-drawer-parts').kind('board').length, product('board-16-drawer-parts').pack],
    [undefined, undefined]);
});

story('A price as checked: in a shop, in a month', () => {
  // prototype: room/docs.js:138, 139 (a product's price, its links); house/docs.js:54, 83
  const runners = product('runners', { length: '400' });
  show('the runners 400 long', runners.price?.amount, 28.54);
  show('where', runners.price?.shop?.name, 'M-HM Bielsko-Biała');
  show('when', runners.price?.checked, '2026-11');
  show('the worktop: a price, no shop, no month', product('egger-h1180-st37-38x650').price,
    { amount: 1201.01 });
  show('drawer parts: no price known', product('board-16-drawer-parts').price, undefined);
});

story('Runners in the length options: the drawer\'s box as long as they', () => {
  // prototype: room/cabinets.js:579, 586, 594 (runnerFit, travelOf); 1098 (pullOutFit)
  const runners = product('runners', { length: '400' }).kind('ballRunners');
  show('400 long, 13 each side, out all the way',
    { length: runners.length, clearance: runners.clearance, extension: runners.extension },
    { length: 400, clearance: 13, extension: 400 });
  show('300 long', product('runners', { length: '300' }).kind('ballRunners').length, 300);
  show('a length not made', thrown(() => product('runners', { length: '420' })), 'throws');
  show('what may be bought of them: a length each (the Products sheet a row each)',
    catalog.variants('runners').map(options => options.length), ['300', '400']);
  show('a product with no options: itself', catalog.variants('board-16-drawer-parts'), [{}]);
});

story('Hinges on the kitchen\'s doors, clear of the shelves and the pins\' holes', () => {
  // prototype: room/cabinets.js:525, 580 (hingePost); 531-532 (the pins' holes: belowShelf,
  //   hole.diameter), 533 (hingeHeights); 648 (travelOf)
  const hinge = covered(product('hinge').kind('hinge'), 'hinge');
  show('the post it needs on a short door', hinge.post, 80);
  show('it opens, degrees', hinge.openingAngle, 110);
  show('a base door 720 high: two, 100 from its ends', hinge.heights([100, 820], [], 18, []),
    [200, 720]);
  show('a tall door 2300 high: four', hinge.heights([50, 2350], [], 18, []),
    [150, 850, 1550, 2250]);
  show('a shelf at 210: the lower one over it (9 + 30)', hinge.heights([100, 820], [210], 18, []),
    [249, 720]);
  const pin = covered(product('shelf-pins').kind('shelfPin'), 'shelfPin');
  show('a shelf pin\'s hole, 37 from the front, under a shelf at 268', pin.hole(37, 268),
    { fromFront: 37, height: 265, diameter: 5 });
  show('drawn in the left side: the pin, its hole\'s marker', pin.shape('left').parts.length, 2);
  const pins = [pin.hole(37, 268)];
  show('and a pin\'s hole under its plate\'s: up past it', hinge.heights([100, 820], [210], 18,
    pins), [254, 720]);
});

story('Drawers of a system: their boxes, an inner drawer over one', () => {
  // prototype: room/cabinets.js:554, 559 (systemDrawer); 561, 566 (travelOf); 565 (innerOver)
  const deep = covered(product('drawer-m').kind('drawerSystem'), 'drawerSystem');
  const box = deep.drawerBox(true, 500, 16);
  show('on the carcass\'s bottom: lifted', box.lift, 35);
  show('its bottom board: 75 narrower, 476 deep, 38 from the back', box.boards[0],
    { x: [37.5, 462.5], y: [38, 514], h: [0, 16] });
  show('its back board: 87 narrower, 84 high', box.boards[1],
    { x: [43.5, 456.5], y: [38, 54], h: [16, 100] });
  show('over another drawer: lifted', deep.drawerBox(false, 500, 16).lift, 22);
  show('out all the way, mm', deep.extension, 500);
  const inner = product('drawer-m-inner').kind('drawerSystem');
  show('an inner drawer over it: 83 + 40', deep.innerLift(inner), 123);
  show('a drawer not an inner one over it', thrown(() => deep.innerLift(deep)), 'throws');
  show('its metal in a carcass 564 × 550 inside', deep.shape(564, 550).size,
    { width: 564, depth: 536, height: 95 });
});

story('Under the sink: the trap, the drain; the hob\'s cut-out', () => {
  // prototype: room/cabinets.js:727 (cutoutOf); 864 (trapFit, drainOf)
  const trap = covered(product('trap').kind('trap'), 'trap');
  show('a drain 400 from the wall: its longest reach, a pipe 34', trap.layout(400),
    { drop: 250, reach: 280, toWall: 34 });
  show('a drain 340 from it', trap.layout(340), { drop: 250, reach: 254, toWall: 0 });
  show('a drain too near the wall', trap.layout(250), undefined);
  const laid = trap.layout(400);
  show('drawn as laid out: from its drain to the wall', laid === undefined ? undefined
    : trap.shape(laid).size, { width: 114, depth: 457, height: 250 });
  const sink = product('sink').kind('sink');
  show('the sink\'s cut-out', sink.cutout, { width: 680, depth: 420 });
  show('its drain, under its middle', sink.drain, [0, 0, -180]);
  show('the hob\'s cut-out', product('hob').kind('hob').cutout, { width: 560, depth: 490 });
});

story('The bathroom\'s basin: where its tap stands', () => {
  // prototype: room/cabinets.js:871, 876 (holeOf, the basin's holes)
  const white = product('basin', { material: 'ceramicWhite' });
  show('the one chosen', white.name, 'Basin 60 × 40, white');
  const basin = covered(white.kind('basin'), 'basin');
  show('its holes', basin.holes.map(hole => hole.purpose), ['drain', 'tap']);
  show('the tap\'s, on its top, before its back', basin.hole('tap'), [0, -55, 140]);
});

story('Appliances built in: their heights where they stand', () => {
  // prototype: room/cabinets.js:842, 852, 896, 948 (fitOf); 1064 (the fridge's body)
  const oven = covered(product('oven').kind('appliance'), 'appliance');
  show('the oven on feet 30 high', oven.heights(30),
    { feetHeight: 30, body: [30, 600], fascia: [30, 625] });
  show('the dishwasher: its door', product('dishwasher').kind('appliance').heights(100).door,
    [96, 815]);
  const fridge = product('fridge').kind('appliance');
  show('the fridge-freezer: as high as', fridge.body.height, 1772);
  show('its heights: on no feet', fridge.heights(0), { body: [0, 1772] });
});

story('Tiles: the sizes they are made in, as laid', () => {
  // prototype: room/assembly.js:47, 120, 121 (tileOf, formatsOf); app/finish.js:31 (a joint)
  const tile = covered(product('graphite').kind('tile'), 'tile');
  show('made in', tile.formats.length, 3);
  show('its own size', tile.module(), { length: 898, width: 898, joint: 2 });
  show('laid 598 × 1198, either way round', tile.module([1198, 598]),
    { length: 1198, width: 598, joint: 2 });
  show('a size not made', thrown(() => tile.module([600, 600])), 'throws');
  const plank = product('oak-plank');
  show('a tile of one size', plank.kind('tile').formats, [[1200, 300]]);
  show('it looks: its face\'s image', plank.look, { finish: 'tile', texture: 'egger-h1180' });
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

story('Products drawn as the room places them: its kind, the shape its file names', () => {
  // prototype: room/cabinets.js:497, 498 (shapeOf, holesOf), 537 (a hinge); room/assembly.js:200,
  //   201 (a fixture in its size over its maker's); library/shapes.js:907, 903, 917
  const hinge = covered(product('hinge').kind('hinge'), 'hinge');
  const left = hinge.shape('left', 2, 0);
  show('a hinge on the left: its size', left.size, { width: 48, depth: 88.5, height: 48 });
  show('on the right, 3 before the front', hinge.shape('right', 3, 0).anchor, [46, -75, 24]);
  show('its holes, as drilled', left.holes.map(hole => hole.purpose), ['plate', 'plate', 'cup']);
  const basin = covered(product('basin', { material: 'ceramicWhite' }).kind('basin'), 'basin');
  show('the basin, white: its anchor', basin.shape().anchor, [300, 0, 0]);
  show('in its colour', basin.shape().parts.map(part => part.material)[0], 'ceramicWhite');
  const mirror = covered(product('mirror').kind('fixture'), 'fixture');
  show('a mirror in its maker\'s size', mirror.shape().size,
    { width: 600, depth: 30, height: 800 });
  show('built 1000 high', mirror.shape({ height: 1000 }).size,
    { width: 600, depth: 30, height: 1000 });
  show('screws: nothing to draw', thrown(() => product('screws').kind('fixture')), 'throws');
});

story('Asked wrong: it says which', () => {
  // prototype: room/cabinets.js:207, 218 (no product); room/assembly.js:96, 119
  show('a product not in it', thrown(() => catalog.product('bed')), 'throws');
  show('a board asked as a hinge', thrown(() => product('egger-u708-st9-18').kind('hinge')),
    'throws');
  show('an option it has not', thrown(() => catalog.product('egger-u708-st9-18',
    { metal: 'brass' })), 'throws');
});

story('The lamps: under the room\'s ceiling, the pendant\'s shade where the room hangs it', () => {
  // prototype: room/assembly.js:224 (lampOf)
  const downlight = product('downlight').kind('downlight').shape(2500);
  show('a downlight: up to the ceiling', downlight.size.height, 2500);
  const pendant = product('pendant').kind('pendant').shape(2500, 1600);
  show('a pendant: a soft light round its bulb, its shade\'s spot toward the floor',
    pendant.lights.map(light => light.kind === 'spot' ? light.target[2] : light.kind),
    ['point', 0]);
});

told();
