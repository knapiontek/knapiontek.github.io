// ts/case/room/cabinets.ts: the use cases of room/cabinets, as a room, the documents and the
// editor ask it: a design read and written; a small kitchen run (a door, a drawer, a worktop, a
// plinth on legs) assembled and seen in each view; what is wrong in a design, told or thrown. The
// design is written below; its products are the library's own (data/library). The rooms' own
// designs are assembled whole against their record by ts/test/room/cabinets.record.ts.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/room/cabinets.ts > ts/case/room/cabinets.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { TreeNode } from '../../api/core/hierarchy';
import type { CabinetNode, ComponentEntry, CabinetsFile } from '../../api/room/cabinets';
import { catalogs } from '../../src/library/catalog';
import { cabinets as implemented } from '../../src/room/cabinets';
import { covered, show, story, thrown, told } from '../../show';

console.log('room/cabinets');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const cabinets = covered(implemented);

/* ================= A SMALL KITCHEN RUN ================= */

const FRONT_GAPS = { left: 2, right: 2, top: 2, bottom: 2 };

/** a run of two columns of 600 on a plinth of 100: a door (its hinges on the left, its handle on
    the right), a drawer, a worktop over both */
const KITCHEN: CabinetsFile = {
  materials: {
    carcass: 'egger-u708-st9-18', backPanel: 'hdf-grey-3', drawerBox: 'egger-u708-st9-16',
    cabinet: 'shaker-english-navy-18', drawer: 'shaker-english-navy-18',
    plinth: 'mdf-english-navy-18', worktop: 'egger-worktop-h1180-st37-38x650'
  },
  settings: {
    hardware: {
      shelfPin: { product: 'shelf-pins-5-zinc' },
      hinge: { product: 'blum-clip-top-blumotion-110-71b3550' },
      bumper: { product: 'blum-servo-drive-993-0530' },
      drawer: { product: 'blum-tandembox-antaro-d-500' },
      drawerM: { product: 'blum-tandembox-antaro-m-500' },
      handle: { product: 'ikea-eneryda-shell-brass' },
      leg: { product: 'hafele-axilo-h150' }
    },
    appliances: {},
    carcass: { depth: 550, frontGap: 2, legHeight: 100, backFromWall: 10 },
    backPanel: { inset: 1 },
    shelf: {
      setback: 18, clearance: 1, pins: { fromFront: 69, fromBack: 65 },
      perDoor: [{ frontUpTo: 720, count: 1 }, { count: 3 }]
    },
    crossRails: { depth: 100, hobFront: 50, hobPanelGap: 20 },
    drawers: { box: 'system', drawerMUpTo: 350 },
    worktop: { overhang: 20, endPanelOverhang: 3 },
    hardwareLayout: {
      handle: { fromEdge: 28, fromBottom: 260 },
      leg: { fromSide: 45, fromBack: 45, fromFront: 100 }
    },
    plinth: { setback: 70 }
  },
  groups: [{ group: 1, name: 'the run', columns: [600, 600] }],
  components: [
    { group: 1, column: 1, span: 2, height: 100, type: 'plinth', tags: [] },
    {
      group: 1, column: 1, span: 1, height: 720, type: 'cabinet', tags: [], carcass: 'K1',
      hinge: 'left', handle: 'right', gaps: FRONT_GAPS
    },
    {
      group: 1, column: 2, span: 1, height: 720, type: 'drawer', tags: [], carcass: 'K2',
      handle: 'top', gaps: FRONT_GAPS
    },
    { group: 1, column: 1, span: 2, height: 38, type: 'worktop', tags: [] }
  ],
  notes: []
};

const kitchen = cabinets.assemble(KITCHEN, catalog, 2600);

/** the nodes under a node, each with its path */
function nodes(node: TreeNode<CabinetNode>, path = ''):
  (readonly [string, TreeNode<CabinetNode>])[] {
  const here = path ? `${path}/${node.id}` : node.id;
  return [[here, node], ...(node.children ?? []).flatMap(child => nodes(child, here))];
}
const tree = kitchen.model.flatMap(group => nodes(group));
const nodeAt = (path: string): TreeNode<CabinetNode> | undefined =>
  tree.find(([at]) => at === path)?.[1];

/* ================= THE STORIES ================= */

story('What a component may be, for the editor; a place as written', () => {
  // prototype: app/cabinet.js:21 (VOCABULARY), 214 (placeLabel); room/cabinets.js:143
  show('its types', cabinets.vocabulary.types.length, 12);
  show('a sink: in a cabinet or a drawer', cabinets.vocabulary.tags.sink, ['cabinet', 'drawer']);
  show('with a front', cabinets.vocabulary.fronts, ['cabinet', 'drawer']);
  show('a door\'s hinges', cabinets.vocabulary.hingeSides, ['left', 'right']);
  show('group 1, column 4', cabinets.placeLabel(1, 4, 1), 'G1[4]');
  show('group 1, columns 1 to 3', cabinets.placeLabel(1, 1, 3), 'G1[1-3]');
});

const BATHROOM = new URL('room/bathroom_15.cabinets.json', DATA);
const bathroom = await cabinets.read(BATHROOM);
const bathroomText = await readFile(BATHROOM, 'utf8');

story('A room\'s design read, and written again as it was', () => {
  // prototype: room/assembly.js:169 (readCabinets); room/finish.js:118 (cabinetsText)
  show('its groups, its components', [bathroom.groups.length, bathroom.components.length], [1, 4]);
  show('the carcasses\' back from the wall', bathroom.groups[0]?.carcass?.backFromWall, 0);
  show('written: its file, to the letter', cabinets.stringify(bathroom) === bathroomText, true);
});

story('The run laid out: the components in their columns, the carcasses', () => {
  // prototype: room/cabinets.js:311 (cabinetsOf); app/cabinet.js:190 (built.layout)
  const group = kitchen.layout.groups[0];
  show('its columns', group?.columns, [[0, 600], [600, 1200]]);
  show('the door: over the plinth', group?.components[1]?.h, [100, 820]);
  show('the carcasses: on the plinth, under the worktop',
    group?.carcasses.map(carcass => [carcass.name, carcass.kind, carcass.onPlinth]),
    [['K1', 'base', true], ['K2', 'base', true]]);
  show('its depths from the wall: carcass back, front; the fronts\', the plinth\'s faces',
    group ? [group.depths.carcassBack, group.depths.carcassFront, group.depths.frontFace,
      group.depths.plinthFace] : [], [10, 560, 580, 510]);
  show('the worktop: from the wall to 20 before the fronts', group?.worktop,
    { fromWall: [0, 600], h: [820, 858], use: 'worktop' });
  show('the door\'s clear height: the bottom board\'s top to the rails\' underside',
    group?.components[1]?.clear, { bottom: 118, top: 802 });
});

story('The door: its hinges clear of its shelf, the bumpers opposite them', () => {
  // prototype: room/cabinets.js:533 (hingeHeights), 539 (hinge), 540 (bumper)
  const door = kitchen.making.fronts[0];
  show('how it opens, its hinges\' side', [door?.opening, door?.hand], ['door', 'left']);
  show('its front, less its gaps', [door?.x, door?.h], [[2, 598], [102, 818]]);
  show('its hinges\' heights', door?.hinges, [202, 718]);
  show('its bumpers: on the side by its handle, one by each hinge', door?.bumpers, 2);
  const front = nodeAt('g1/worktop/K1/cabinet/front');
  show('it turns about its hinges\' edge, the hinge\'s angle', front?.data.movers,
    [{ id: 'door', pivot: [0, -18, 0], axis: [0, 0, 1], sign: -1, travel: 110 }]);
});

story('The drawer: of the system, its box\'s boards, out by its runners', () => {
  // prototype: room/cabinets.js:549 (systemFor), 556 (systemDrawer), 563 (travelOf)
  const drawer = kitchen.making.fronts[1];
  show('a front over 350: the system D', drawer?.drawer,
    { system: 'drawer', bins: false, inner: false });
  const module = nodeAt('g1/worktop/K2/drawer');
  show('all of it slides out toward the front', module?.data.movers,
    [{ id: 'drawer', direction: [0, -1, 0], distance: 500 }]);
  show('its boards: a bottom and a back',
    kitchen.making.pieces.filter(piece => piece.carcass === 'K2' && piece.kind.startsWith('drawer'))
      .map(piece => piece.name), ['Drawer bottom', 'Drawer back D']);
});

const WARDROBE = await cabinets.read(new URL('room/wardrobe_13.cabinets.json', DATA));
const wardrobe = cabinets.assemble(WARDROBE, catalog, 2600);

story('An inset drawer front: in its carcass\'s opening, 2 short all round; its box behind',
  () => {
  // prototype: room/cabinets.js:520 (a front over its module; none inset)
  const fronts = wardrobe.making.fronts.filter(front => front.carcass === 'P1');
  show('carcass P1, 800 wide (sides 18): the drawers\' fronts, x and h',
    fronts.map(front => [front.x, front.h]), [[[20, 780], [70, 366]], [[20, 780], [370, 666]]]);
  const pieces = wardrobe.making.pieces.filter(piece => piece.carcass === 'P1');
  const front = pieces.find(piece => piece.kind === 'front');
  const side = pieces.find(piece => piece.kind === 'side');
  show('the front: flush with the carcass\'s side (at 10 + 397 from the wall), 16 thick',
    [front?.box.y, side?.box.y[0]], [[-407, -391], -407]);
  const ends = pieces.filter(piece => piece.kind === 'drawerEnd').map(piece => piece.box.y[0]);
  show('the boxes: their fronts against the fronts\' backs', Math.min(...ends), -391);
});

story('The pieces to cut: each with its edges, its holes', () => {
  // prototype: room/cabinets.js:478 (piece), 967 (holeIn); room/docs.js:119 (pieces)
  const { pieces } = kitchen.making;
  show('how many', pieces.length, 18);
  const side = pieces.find(piece =>
    piece.carcass === 'K1' && piece.kind === 'side' && piece.hand === 'left');
  show('the door\'s side: its sizes, its front edge banded',
    [side?.size, side?.edges.map(edge => edge.side)], [[550, 720], ['front']]);
  show('its holes: the shelf\'s pins, the hinges\' plates', side?.holes.map(hole => hole.purpose),
    ['shelfPin', 'shelfPin', 'plate', 'plate', 'plate', 'plate']);
  const worktop = pieces.find(piece => piece.kind === 'worktop');
  show('the worktop: its sizes; its front finished by its maker, nothing to band',
    [worktop?.size, worktop?.edges.length, worktop?.factoryEdges], [[1200, 600], 0, ['front']]);
  const front = pieces.find(piece => piece.kind === 'front');
  show('a front: lacquered all round, banded nowhere', [front?.lacquer, front?.edges.length],
    [{ long: 2, short: 2, sides: ['top', 'bottom', 'left', 'right'] }, 0]);
});

story('The model: a tree for the group, its products placed by their kinds', () => {
  // prototype: room/cabinets.js:942 (node); room/assembly.js:230 (built.groups)
  show('the group, what runs along it, the carcasses under the worktop',
    tree.slice(0, 4).map(([path]) => path), ['g1', 'g1/plinth', 'g1/worktop', 'g1/worktop/K1']);
  const carcass = nodeAt('g1/worktop/K1');
  show('a carcass: its zero at its left, its back, its bottom, from the worktop\'s',
    carcass?.offset, [0, -10, -720]);
  show('its boards', carcass?.data.parts.length, 7);
  const leg = nodeAt('g1/worktop/K1/leg_1');
  show('a leg: a product, drawn as tall as the plinth', [leg?.data.product?.key, leg?.extent?.h],
    ['hafele-axilo-h150', [0, 100]]);
});

story('Each piece to cut a board of the tree, once: the same parts as the cut list\'s', () => {
  // prototype: room/cabinets.js:657 (a front: five boards), 733 (a worktop: boxes round its
  //   cut-outs)
  const boards = tree.flatMap(([, node]) => node.data.parts.flatMap(part =>
    (part.form === 'board' ? [part] : [])));
  const cut = kitchen.making.pieces.filter(piece => piece.board !== undefined);
  show('as many boards in the tree as pieces of board', boards.length, cut.length);
  show('each named as the cut list names it', boards.filter(part => part.name === undefined)
    .length, 0);
  show('the same names, as many each', [...new Set(cut.map(piece => piece.name))].sort()
    .filter(name => boards.filter(part => part.name === name).length
      !== cut.filter(piece => piece.name === name).length), []);
  const front = tree.find(([, node]) => node.data.kind === 'front')?.[1];
  const door = front?.data.parts.find(part => part.form === 'board');
  show('a front: one board, drawn by its board as its frame and panel', [front?.data.parts.length,
    door?.form === 'board' ? door.solids.length : 0], [1, 5]);
});

story('What the cabinets hold, counted', () => {
  // prototype: room/cabinets.js:419 (countsOf); room/docs.js:132 (counts)
  const { counts } = kitchen.making;
  show('carcasses, those hung', [counts.carcasses, counts.hungCarcasses], [2, 0]);
  show('drawers by system', counts.drawers, { drawer: 1, drawerM: 0, board: 0 });
  show('the products placed', counts.placed,
    { shelfPin: 4, hinge: 2, bumper: 2, drawer: 1, handle: 2, leg: 8 });
  show('the components by type', counts.types, { plinth: 1, cabinet: 1, drawer: 1, worktop: 1 });
});

story('A tag answers one question about its type: one tag a question; what each needs', () => {
  // prototype: room/cabinets.js:62 (EXCLUSIVE_TAGS)
  const at = (tags: readonly string[], type = 'drawer'): ComponentEntry => ({
    group: 1, column: 2, span: 1, height: 720, type, tags, carcass: 'K2', gaps: FRONT_GAPS
  });
  const bins = { product: 'amix-rubio-80-3x15' };
  const said = (component: ComponentEntry): readonly string[] => cabinets.assemble(
    {
      ...KITCHEN, components: KITCHEN.components.map((each, i) => (i === 2 ? component : each)),
      settings: {
        ...KITCHEN.settings, hardware: { ...KITCHEN.settings.hardware, bins },
        shelf: { ...KITCHEN.settings.shelf, ventGap: 50 }
      }
    }, catalog, 2600)
    .issues.map(issue => issue.text);
  show('two fronts: told', said(at(['inset', 'fixed'])),
    ['One tag tells its front, not more:\n– open\n– inset\n– fixed',
      'A drawer inset needs a box of board (drawers.box).']);
  show('a fixed front: nothing behind it', said(at(['fixed', 'bins'])),
    ['Nothing is behind a front that is fixed: no bins.']);
  show('an open cabinet: no appliance', said(at(['open', 'fridge'], 'cabinet')),
    ['The fridge is behind a front: it is not open.']);
});

story('What is wrong in a component: told; it is skipped, or assembled and told', () => {
  // prototype: room/cabinets.js:331-351 (warn); app/cabinet.js:133 (problems)
  const wrong: readonly ComponentEntry[] = [
    ...KITCHEN.components,
    { group: 2, column: 1, span: 1, height: 300, type: 'space', tags: [] },
    { group: 1, column: 1, span: 1, height: 100, type: 'shelf', tags: [] },
    { group: 1, column: 2, span: 1, height: 300, type: 'cabinet', tags: ['glass'], carcass: 'K3',
      hinge: 'left', gaps: FRONT_GAPS }
  ];
  const issues = cabinets.assemble({ ...KITCHEN, components: wrong }, catalog, 2600).issues;
  show('each, by its row', issues.map(issue => [issue.index, issue.skipped]),
    [[4, true], [5, true], [6, false]]);
  show('where, what is said', issues.map(issue => [issue.where, issue.text]), [
    ['G2[1]', 'No group 2 - skipped.'],
    ['G1[1]', 'Unknown type "shelf" - skipped; one of:'
      + '\n– space\n– plasterboard\n– plinth\n– worktop\n– endPanel\n– wallPanel\n– frontPanel'
      + '\n– strip\n– cabinet\n– drawer\n– oven\n– microwave'],
    ['G1[2]', 'Unknown tags:\n– glass']
  ]);
  const check = cabinets.check([{ id: 'kitchen', issues }, { id: 'bath', issues: [] }]);
  show('their check: each said with its room, skipped marked', [check.name, check.items], [
    'Cabinets: what is wrong in their files', ['kitchen: G2[1]: No group 2 - skipped. (skipped)',
      'kitchen: G1[1]: Unknown type "shelf" - skipped; one of:'
      + '\n– space\n– plasterboard\n– plinth\n– worktop\n– endPanel\n– wallPanel\n– frontPanel'
      + '\n– strip\n– cabinet\n– drawer\n– oven\n– microwave (skipped)',
      'kitchen: G1[2]: Unknown tags:\n– glass']]);
});

story('What is wrong in the design: it throws', () => {
  // prototype: room/cabinets.js:215 (stops), 314
  const { carcass: _carcass, ...materials } = KITCHEN.materials;
  show('no board for the carcasses', thrown(() =>
    cabinets.assemble({ ...KITCHEN, materials }, catalog, 2600)), 'throws');
  show('a hinge that is no hinge', thrown(() => cabinets.assemble({
    ...KITCHEN,
    settings: {
      ...KITCHEN.settings,
      hardware: { ...KITCHEN.settings.hardware, hinge: { product: 'shelf-pins-5-zinc' } }
    }
  }, catalog, 2600)), 'throws');
});

told();
