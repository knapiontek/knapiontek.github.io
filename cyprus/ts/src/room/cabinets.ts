// ts/src/room/cabinets.ts: room/cabinets, implemented. Its contract: api/room/cabinets.d.ts.
//
// One assembly, in sections, each given only what it needs: the design read and written; what
// stops the assembly; the layout (the components stacked in their columns, the carcasses); a
// group assembled (its pieces to cut, its products placed, then what runs along it, its carcasses'
// boards, its fronts and what opens behind them, its appliances); the model (a group's drafts as
// nodes); the counts. Inside a group's assembly the working records (drafts, pieces, fronts) are
// its own and change as it goes; what leaves the assembly is made once, at its end.
//
// A group's axes: zero at the wall, its left end, the floor; a depth from the wall d is at
// y = −d (fromWall). A draft's box is in the group's axes; a node's zero is its box's left, back,
// bottom corner.

import type { Box, Range, Vec2, Vec3 } from '../../api/core/geometry.js';
import type { Check, TreeNode } from '../../api/core/hierarchy.js';
import type { Fields } from '../../api/core/json.js';
import type {
  ApplianceHeights, Catalog, ProductRef, Product, ProductKinds, ShelfPinHole
} from '../../api/library/catalog.js';
import type {
  Hand, Hole, Mover, Part, Shape, Slide, SolidPart
} from '../../api/library/shapes.js';
import type {
  ApplianceRole, ApplianceTag, BoardPart, CabinetNode, Cabinets, CabinetsFile, CabinetsModule,
  Carcass, CarcassFlag, ApplianceRef, ClearHeight, ComponentEntry, ComponentType, Counts, Cutout,
  DoorDrawers, DrawerBox, Edge, Front, FrontDrawer, FrontTag, Gaps, GroupDepths, GroupEntry,
  GroupLayout, HardwareRole, InsideTag, NodeKind, Opening, Piece, PieceHole, PieceKind,
  Placement, Issue, Settings, Side, Tag, TagTypes, Use, Vocabulary, WorktopRun
} from '../../api/room/cabinets.js';
import * as v from 'valibot';
import { json } from '../core/json.js';

/* ================= THE VOCABULARY ================= */

const FORMAT = 'cabinets';
const VERSION = 4;

const TYPES: readonly ComponentType[] = [
  'space', 'plasterboard', 'plinth', 'worktop', 'endPanel', 'wallPanel', 'frontPanel', 'strip',
  'cabinet', 'drawer', 'oven', 'microwave'
];
/** a tag: the types it is for */
const TAGS: TagTypes = {
  open: ['cabinet'], inset: ['drawer'], fixed: ['drawer'],
  drawers: ['cabinet'], inner: ['drawer'], bins: ['drawer'],
  fridge: ['cabinet'], freezer: ['cabinet'], dishwasher: ['cabinet'], coffee: ['cabinet'],
  airfryer: ['cabinet'],
  sink: ['cabinet', 'drawer'], hob: ['cabinet', 'drawer'], basin: ['cabinet', 'drawer'],
  island: ['worktop'], banded: ['worktop']
};
const FRONT_TAGS: readonly FrontTag[] = ['open', 'inset', 'fixed'];
const INSIDE_TAGS: readonly InsideTag[] = ['drawers', 'inner', 'bins'];
const APPLIANCE_TAGS: readonly ApplianceTag[] = [
  'fridge', 'freezer', 'dishwasher', 'coffee', 'airfryer'
];
/** the questions a tag answers, at most one tag each */
const QUESTIONS: readonly (readonly [string, readonly Tag[]])[] = [
  ['its front', FRONT_TAGS], ['what is behind its front', INSIDE_TAGS],
  ['its appliance', APPLIANCE_TAGS], ['its top', ['sink', 'hob', 'basin']],
  ['the worktop', ['island', 'banded']]
];
const TAG_NAMES: readonly Tag[] = QUESTIONS.flatMap(([, tags]) => tags);
const DRAWER_BOXES: readonly DrawerBox[] = ['system', 'board'];
/** a machine on a pull-out shelf behind a door: the tag, the appliance's role */
const PULL_OUT: readonly ('coffee' | 'airfryer')[] = ['coffee', 'airfryer'];
/** a front: 4 gaps, a handle */
const FRONT_TYPES: readonly ComponentType[] = ['cabinet', 'drawer'];
/** an inset front's gap to the carcass's sides and boards, all round (mm) */
const INSET_GAP = 2;
/** in a carcass (by its name; a dishwasher none) */
const BOX_TYPES: readonly ComponentType[] = [...FRONT_TYPES, 'oven', 'microwave'];
const BOARD_TYPES: readonly Use[] =
  ['worktop', 'endPanel', 'wallPanel', 'plinth', 'frontPanel', 'strip', 'cabinet', 'drawer'];
/** the uses in their order: the order the files gave them in (the prototype's), shown so */
const USES: readonly Use[] = [
  'carcass', 'drawerBox', 'hobPanel', 'backPanel', 'cabinet', 'drawer', 'frontPanel', 'strip',
  'plinth', 'wallPanel', 'worktop', 'islandWorktop', 'endPanel', 'islandEndPanel'
];
const DEPTH_USES: readonly Use[] = ['worktop', 'islandWorktop', 'endPanel', 'islandEndPanel'];
const HARDWARE_ROLES: readonly HardwareRole[] = [
  'shelfPin', 'hinge', 'bumper', 'drawer', 'drawerM', 'innerDrawer', 'runner', 'pullOut', 'bins',
  'handle', 'leg', 'plinthGrille'
];
const APPLIANCE_ROLES: readonly ApplianceRole[] = [
  'sink', 'sinkTap', 'trap', 'hob', 'basin', 'basinTap', 'oven', 'microwave', 'fridgeFreezer',
  'dishwasher', 'hood', 'coffee', 'airfryer'
];
/** a carcass's flag: one of its modules has one of the tags */
const CARCASS_FLAGS: readonly (readonly [CarcassFlag, readonly Tag[]])[] = [
  ['sink', ['sink']], ['basin', ['basin']], ['hob', ['hob']], ['fridge', ['fridge', 'freezer']],
  ['coffee', ['coffee']], ['airfryer', ['airfryer']], ['drawers', ['drawers']]
];
const SIDES: readonly Side[] = ['top', 'bottom', 'left', 'right'];
const CUTOUT_PURPOSES: readonly ('sink' | 'hob' | 'basin')[] = ['sink', 'hob', 'basin'];
/** a worktop's cut-outs, by the appliances in them */
const WORKTOP_CUTOUTS: readonly ('sink' | 'hob')[] = ['sink', 'hob'];
const FRONT_USES: readonly ('cabinet' | 'drawer')[] = ['cabinet', 'drawer'];
const ENDS: readonly ('left' | 'right')[] = ['left', 'right'];
const AXES: readonly (0 | 1 | 2)[] = [0, 1, 2];
const HANDS: readonly Hand[] = ['left', 'right'];
const HINGED: readonly Opening[] = ['door', 'fridge'];
/** what a node is: its layer */
const LAYER: { readonly [kind in NodeKind | Use]?: string } = {
  worktop: 'worktop', endPanel: 'endPanels', wallPanel: 'wallPanel', strip: 'strips',
  frontPanel: 'frontPanels', islandBackPanel: 'frontPanels', plinth: 'plinth',
  plasterboard: 'plasterboard', carcass: 'boards'
};
/** a lacquered board is lacquered where the room sees it: a front all round, a strip its front */
const LACQUERED = {
  front: { long: 2, short: 2 }, strip: { long: 1, short: 0 }, plinth: { long: 0, short: 0 }
};
/** boards lying flat in a carcass: no hole may hit one */
const HORIZONTAL: readonly PieceKind[] =
  ['bottomBoard', 'topBoard', 'crossRail', 'fixedShelf', 'hobPanel'];
/** what slides out: its top edge seen */
const SLIDING: readonly PieceKind[] = [
  'drawerBottom', 'drawerBack', 'drawerSide', 'drawerEnd', 'pullOutShelf'
];
/** the cabinets' own rules of measure, mm: a machine on a pull-out shelf this far behind the
    shelf's front; a plinth's grille at most so wide that it keeps this far from each of its
    carcass's sides */
const MACHINE_SETBACK = 20;
const GRILLE_FROM_SIDE = 40;
/** a finished side of a piece */
type FinishedSide = Side | 'front' | 'back';
/** the axis a side of a box faces along */
const FACES: { readonly [side in FinishedSide]: 0 | 1 | 2 } =
  { left: 0, right: 0, back: 1, front: 1, bottom: 2, top: 2 };
/** the way a side of a board faces (its front: −y) */
const FACING: { readonly [side in FinishedSide]: Vec3 } = {
  left: [-1, 0, 0], right: [1, 0, 0], back: [0, 1, 0], front: [0, -1, 0], bottom: [0, 0, -1],
  top: [0, 0, 1]
};

const vocabulary: Vocabulary = { types: TYPES, tags: TAGS, fronts: FRONT_TYPES,
  handleSides: SIDES, hingeSides: HANDS, uses: USES };

/* ================= SMALL HELPERS ================= */

/** one of these words, if the text is */
function wordOf<Word extends string>(words: readonly Word[], text: string | undefined):
  Word | undefined {
  return words.find(word => word === text);
}

/** the item at i, there by the caller's rule */
function itemAt<Item>(list: readonly Item[], i: number): Item {
  const item = list[i];
  if (item === undefined) throw new Error(`cabinets: no item ${i}`);
  return item;
}

/** to a tenth of a mm */
const tenth = (value: number): number => Math.round(value * 10) / 10;

/** the y of what lies from … to so far from the wall: before it, at negative y */
const fromWall = (near: number, far: number): Range => [-far, -near];

const boxOf = (x: Range, y: Range, h: Range): Box => ({ x, y, h });

/** a box's sizes along x, y, h */
const sizesAlong = (box: Box): Vec3 =>
  [box.x[1] - box.x[0], box.y[1] - box.y[0], box.h[1] - box.h[0]];

/** a box's range along an axis */
const along = (box: Box, axis: 0 | 1 | 2): Range =>
  (axis === 0 ? box.x : axis === 1 ? box.y : box.h);

/** a board's sizes: the axis of its thickness (the thinnest), the other two in the order x, y,
    h */
function boardSizes(box: Box): { thin: 0 | 1 | 2; first: 0 | 1 | 2; second: 0 | 1 | 2; s: Vec3 } {
  const s = sizesAlong(box);
  const thin = s[0] <= s[1] && s[0] <= s[2] ? 0 : s[1] <= s[2] ? 1 : 2;
  const others: readonly [0 | 1 | 2, 0 | 1 | 2] =
    thin === 0 ? [1, 2] : thin === 1 ? [0, 2] : [0, 1];
  const [first, second] = others;
  return { thin, first, second, s };
}

/** a place as written: G1[4], G1[1-3] */
function placeLabel(group: number, column: number, span: number): string {
  return `G${group}[${column}${span > 1 ? `-${column + span - 1}` : ''}]`;
}

/** the tags as written, known and not */
function tagsOf(words: readonly string[]): { known: Tag[]; unknown: string[] } {
  const known: Tag[] = [];
  const unknown: string[] = [];
  for (const word of words) {
    const tag = wordOf(TAG_NAMES, word);
    if (tag === undefined) unknown.push(word); else known.push(tag);
  }
  return { known, unknown };
}

/** the integers' check: a whole number */
const isWhole = (value: number): boolean => Number.isInteger(value);

/* ================= THE FILE: ITS SCHEMA, READ, AS TEXT ================= */

const PRODUCT_REF = v.strictObject({
    product: v.string(), options: v.exactOptional(v.record(v.string(), v.string()))
  } satisfies Fields<ProductRef>);
const APPLIANCE_REF = v.strictObject({
  product: v.string(), options: v.exactOptional(v.record(v.string(), v.string())),
  feetHeight: v.exactOptional(v.number())
} satisfies Fields<ApplianceRef>);
const number = v.number();
const optional = v.exactOptional;
const SETTINGS = v.strictObject({
  hardware: v.record(v.picklist(HARDWARE_ROLES), PRODUCT_REF),
  appliances: v.record(v.picklist(APPLIANCE_ROLES), APPLIANCE_REF),
  carcass: v.strictObject({
    depth: number, frontGap: number, legHeight: number, backFromWall: optional(number)
  }),
  backPanel: v.strictObject({ inset: number }),
  shelf: v.strictObject({
    setback: number, clearance: number,
    pins: v.strictObject({ fromFront: number, fromBack: number }),
    perDoor: optional(v.array(v.strictObject({ frontUpTo: optional(number), count: number }))),
    grid: optional(v.strictObject({ from: number, pitch: number, fixedEvery: number })),
    ventGap: optional(number)
  }),
  crossRails: optional(v.strictObject({ depth: number, hobFront: number, hobPanelGap: number })),
  drawers: optional(v.strictObject({
    box: v.picklist(DRAWER_BOXES), drawerMUpTo: optional(number), lift: optional(number),
    setback: optional(number), backClearance: optional(number), perDoor: optional(number)
  })),
  worktop: optional(v.strictObject({ overhang: number, endPanelOverhang: number })),
  cutouts: optional(v.record(v.picklist(CUTOUT_PURPOSES), v.strictObject({ fromBack: number }))),
  hardwareLayout: optional(v.strictObject({
    handle: optional(v.strictObject({ fromEdge: number, fromBottom: number })),
    leg: optional(v.strictObject({ fromSide: number, fromBack: number, fromFront: number })),
    plinthGrille: optional(v.strictObject({ fromFloor: number }))
  })),
  plinth: optional(v.strictObject({ setback: number })),
  pullOutShelf: optional(v.strictObject({
    lift: number, spacerAbove: number, machineHeight: number, shelvesAbove: number
  })),
  strip: optional(v.strictObject({ depth: number })),
  plasterboard: optional(v.strictObject({ depth: number, studSpacing: number, layers: number })),
  installation: optional(v.strictObject({
    sink: optional(v.strictObject({ tapFromBack: number })),
    hood: optional(v.strictObject({ bottomHeight: number }))
  }))
} satisfies Fields<Settings>);
const GROUP = v.strictObject({
  group: number, name: v.string(), columns: v.array(number),
  carcass: optional(v.strictObject({
    backFromWall: optional(number), depth: optional(number), runner: optional(PRODUCT_REF)
  }))
} satisfies Fields<GroupEntry>);
const COMPONENT = v.strictObject({
  group: number, column: number, span: number, height: number, type: v.string(),
  tags: optional(v.array(v.string())), carcass: optional(v.string()),
  handle: optional(v.string()), hinge: optional(v.string()),
  gaps: optional(v.strictObject({
    left: optional(number), right: optional(number), top: optional(number),
    bottom: optional(number)
  })),
  note: optional(v.string())
} satisfies Fields<ComponentEntry>);
const CABINETS_FILE = v.strictObject({
  materials: v.record(v.picklist(USES), v.string()), settings: SETTINGS, groups: v.array(GROUP),
  components: v.array(COMPONENT),
  notes: optional(v.array(v.strictObject({
    name: v.string(), description: v.string(), details: v.string()
  })))
} satisfies Fields<CabinetsFile>);

async function read(url: URL): Promise<CabinetsFile> {
  const name = url.pathname.split('/').pop() ?? '';
  return json.read(url, FORMAT, VERSION, `room: ${name}`, CABINETS_FILE);
}

function stringify(file: CabinetsFile): string {
  return json.stringify(FORMAT, VERSION, file);
}

/* ================= WHAT STOPS THE ASSEMBLY ================= */

/** what a design holds: its types and tags, a door, a drawer, the types with a front, a handle;
    drawers of board; a shelf grid */
interface Features {
  readonly type: ReadonlySet<string>;
  readonly tag: ReadonlySet<string>;
  readonly door: boolean;
  readonly drawer: boolean;
  readonly fronts: ReadonlySet<string>;
  readonly handle: boolean;
  readonly boardDrawers: boolean;
  readonly grid: boolean;
}

function featuresOf(design: CabinetsFile): Features {
  const type = new Set<string>();
  const tag = new Set<string>();
  let door = false;
  let drawer = false;
  const fronts = new Set<string>();
  let handle = false;
  for (const component of design.components) {
    const tags = tagsOf(component.tags ?? []).known;
    type.add(component.type);
    for (const each of tags) tag.add(each);
    const has = (...some: readonly Tag[]): boolean => tags.some(each => some.includes(each));
    if (component.type === 'cabinet'
      && !has('open', 'dishwasher', 'fridge', 'freezer')) door = true;
    if (component.type === 'drawer' && !has('fixed')) drawer = true;
    if ((component.type === 'cabinet' || component.type === 'drawer') && !has('open')) {
      fronts.add(component.type);
    }
    if (component.handle) handle = true;
  }
  const boardDrawers = design.settings.drawers?.box === 'board';
  const grid = design.settings.shelf.grid !== undefined;
  return { type, tag, door, drawer, fronts, handle, boardDrawers, grid };
}

/** the uses a design needs a board for */
function usesNeeded(design: CabinetsFile, has: Features): readonly Use[] {
  const island = has.tag.has('island');
  return USES.filter(use => use === 'carcass' || use === 'backPanel'
    || (use === 'drawerBox' && (has.drawer || has.tag.has('drawers')))
    || (use === 'hobPanel' && has.tag.has('hob'))
    || (use === 'cabinet' || use === 'drawer' ? has.fronts.has(use)
      : BOARD_TYPES.includes(use) && has.type.has(use))
    || (use === 'islandWorktop' && island)
    || (use === 'islandEndPanel' && island && has.type.has('endPanel')));
}

/** the settings a design needs, by what it holds: when, its path, whether it is there */
const REQUIRED_SETTINGS: readonly (readonly [(has: Features) => boolean, string,
  (settings: Settings) => boolean])[] = [
  [has => !has.grid, 'shelf.perDoor', s => s.shelf.perDoor !== undefined],
  [has => has.type.has('oven') || has.tag.has('fridge') || has.tag.has('freezer'),
    'shelf.ventGap', s => s.shelf.ventGap !== undefined],
  [has => has.type.has('worktop'), 'crossRails', s => s.crossRails !== undefined],
  [has => has.type.has('worktop'), 'worktop', s => s.worktop !== undefined],
  [has => has.tag.has('sink'), 'installation.sink.tapFromBack',
    s => s.installation?.sink !== undefined],
  [has => has.tag.has('coffee') || has.tag.has('airfryer'), 'pullOutShelf',
    s => s.pullOutShelf !== undefined],
  [has => has.drawer || has.tag.has('drawers'), 'drawers.box', s => s.drawers !== undefined],
  [has => has.drawer && !has.boardDrawers, 'drawers.drawerMUpTo',
    s => s.drawers?.drawerMUpTo !== undefined],
  [has => (has.drawer && has.boardDrawers) || has.tag.has('drawers'), 'drawers.lift',
    s => s.drawers?.lift !== undefined],
  [has => has.drawer && has.boardDrawers, 'drawers.setback',
    s => s.drawers?.setback !== undefined],
  [has => has.drawer && has.boardDrawers, 'drawers.backClearance',
    s => s.drawers?.backClearance !== undefined],
  [has => has.tag.has('drawers'), 'drawers.perDoor', s => s.drawers?.perDoor !== undefined],
  [has => has.type.has('strip'), 'strip', s => s.strip !== undefined],
  [has => has.type.has('plinth'), 'plinth', s => s.plinth !== undefined],
  [has => has.type.has('plasterboard'), 'plasterboard', s => s.plasterboard !== undefined]
];

/** a kind a role's product must be of */
type KindName = keyof ProductKinds;

/** the products a design needs, by what it holds: when, where, its role, its kind */
const REQUIRED_PRODUCTS: readonly (readonly [(has: Features) => boolean,
  'hardware' | 'appliances', HardwareRole | ApplianceRole, KindName])[] = [
  [() => true, 'hardware', 'shelfPin', 'shelfPin'],
  [has => has.door, 'hardware', 'hinge', 'hinge'],
  [has => has.door, 'hardware', 'bumper', 'bumper'],
  [has => has.drawer && !has.boardDrawers, 'hardware', 'drawer', 'drawerSystem'],
  [has => has.drawer && !has.boardDrawers, 'hardware', 'drawerM', 'drawerSystem'],
  [has => has.drawer && !has.boardDrawers && has.tag.has('inner'), 'hardware',
    'innerDrawer', 'drawerSystem'],
  [has => has.tag.has('drawers') || has.boardDrawers, 'hardware', 'runner', 'ballRunners'],
  [has => has.tag.has('coffee') || has.tag.has('airfryer'), 'hardware', 'pullOut',
    'pullOutRunners'],
  [has => has.tag.has('bins'), 'hardware', 'bins', 'bins'],
  [has => has.handle, 'hardware', 'handle', 'cupHandle'],
  [has => has.tag.has('sink'), 'appliances', 'sink', 'sink'],
  [has => has.tag.has('sink'), 'appliances', 'sinkTap', 'standing'],
  [has => has.tag.has('sink'), 'appliances', 'trap', 'trap'],
  [has => has.tag.has('hob'), 'appliances', 'hob', 'hob'],
  [has => has.tag.has('basin'), 'appliances', 'basin', 'basin']
];

/** what is wrong in a product chosen for a role: not in the library, not of its kind */
function productFaults(at: string, ref: ProductRef, kind: KindName, catalog: Catalog):
  readonly string[] {
  const selected = ref.options ? ` ${JSON.stringify(ref.options)}` : '';
  let product: Product;
  try {
    product = catalog.product(ref.product, ref.options);
  } catch {
    return [`${at}: no product ${ref.product}${selected} in the library.`];
  }
  try {
    product.kind(kind);
  } catch {
    return [`${at}: ${ref.product} is no ${kind}.`];
  }
  return [];
}

/** the board of a use, if the library has it */
function boardOrNone(catalog: Catalog, key: string): ProductKinds['board'] | undefined {
  try {
    return catalog.product(key).kind('board');
  } catch {
    return undefined;
  }
}

/** what stops the assembly: the materials, the settings, the products, the groups */
function stops(design: CabinetsFile, catalog: Catalog): readonly string[] {
  const faults: string[] = [];
  const { materials, settings } = design;
  const has = featuresOf(design);
  for (const use of USES) {
    const key = materials[use];
    if (key === undefined) continue;
    const board = boardOrNone(catalog, key);
    if (board === undefined) {
      faults.push(`materials.${use}: no board ${key} in the library.`);
      continue;
    }
    if (!(board.thickness > 0)) faults.push(`materials.${use}: ${key} has no thickness.`);
    if (DEPTH_USES.includes(use) && !((board.depth ?? 0) > 0)) {
      faults.push(`materials.${use}: ${key} needs a depth (or a sheet's width).`);
    }
  }
  for (const use of usesNeeded(design, has)) {
    if (materials[use] === undefined) faults.push(`materials: none for ${use}.`);
  }
  const fronts = new Set(FRONT_USES.flatMap(use => {
    const key = materials[use];
    const board = key === undefined ? undefined : boardOrNone(catalog, key);
    return board ? [board.thickness] : [];
  }));
  if (fronts.size > 1) {
    faults.push('materials: the fronts (cabinet, drawer) need one thickness: the plane of the '
      + 'fronts.');
  }
  for (const [need, path, there] of REQUIRED_SETTINGS) {
    if (need(has) && !there(settings)) faults.push(`settings: ${path} missing.`);
  }
  for (const [need, where, role, kind] of REQUIRED_PRODUCTS) {
    if (!need(has)) continue;
    const ref = where === 'hardware' ? hardwareRef(settings, role)
      : applianceRef(settings, role);
    const at = `settings.${where}.${role}`;
    if (ref === undefined) { faults.push(`${at}: none.`); continue; }
    faults.push(...productFaults(at, ref, kind, catalog));
  }
  for (const group of design.groups) {
    const runner = group.carcass?.runner;
    if (runner) {
      faults.push(...productFaults(`groups: group ${group.group}: carcass.runner`, runner,
        'ballRunners', catalog));
    }
  }
  const table = settings.shelf.perDoor;
  const rowFits = (row: { readonly frontUpTo?: number; readonly count: number }, last: boolean):
    boolean => isWhole(row.count) && (last ? row.frontUpTo === undefined
      : (row.frontUpTo ?? 0) > 0);
  if (table !== undefined && !(table.length
    && table.every((row, i) => rowFits(row, i === table.length - 1)))) {
    faults.push('settings: shelf.perDoor must be [{frontUpTo, count}, …, {count}].');
  }
  const seen = new Set<number>();
  for (const group of design.groups) {
    if (!(isWhole(group.group) && group.group >= 1)) {
      faults.push('groups: every group needs a number (an integer ≥ 1).');
      continue;
    }
    if (seen.has(group.group)) faults.push(`groups: group ${group.group} twice.`);
    seen.add(group.group);
    const back = group.carcass?.backFromWall ?? settings.carcass.backFromWall;
    const depth = group.carcass?.depth ?? settings.carcass.depth;
    if (back === undefined || !isWhole(back)) {
      faults.push(`groups: group ${group.group}: the carcasses' back from the wall `
        + '(carcass.backFromWall, of the group or the settings) must be whole mm.');
    }
    if (!(isWhole(depth) && depth > 0)) {
      faults.push(`groups: group ${group.group}: the carcasses' depth must be whole mm > 0.`);
    }
  }
  return faults;
}

function hardwareRef(settings: Settings, role: HardwareRole | ApplianceRole):
  ProductRef | undefined {
  const hardware = wordOf(HARDWARE_ROLES, role);
  return hardware === undefined ? undefined : settings.hardware[hardware];
}

function applianceRef(settings: Settings, role: HardwareRole | ApplianceRole):
  ApplianceRef | undefined {
  const appliance = wordOf(APPLIANCE_ROLES, role);
  return appliance === undefined ? undefined : settings.appliances[appliance];
}

/* ================= THE LAYOUT: COMPONENTS IN THEIR COLUMNS ================= */

/** a component read, then placed; what its carcass's assembly learns of it (its clear height, its
    appliance) set as it is assembled */
interface Item {
  readonly index: number;
  readonly group: number;
  readonly column: number;
  readonly span: number;
  readonly height: number;
  readonly type: ComponentType;
  readonly tags: readonly Tag[];
  readonly carcass?: string;
  readonly handle?: Side;
  readonly hinge?: Hand;
  readonly gaps?: Gaps;
  readonly note?: string;
  x: Range;
  h: Range;
  clear?: ClearHeight;
  appliance?: ApplianceHeights;
}



/** a carcass's member's clear height, found as its carcass is assembled */
function clearOf(item: Item): ClearHeight {
  if (item.clear === undefined) throw new Error(`cabinets: ${placeOf(item)}: in no carcass`);
  return item.clear;
}

const hasTag = (item: { readonly tags: readonly Tag[] }, ...tags: readonly Tag[]): boolean =>
  tags.some(tag => item.tags.includes(tag));

const placeOf = (item: Item): string => placeLabel(item.group, item.column, item.span);

function openingOf(item: Item): Opening {
  if (hasTag(item, 'open')) return 'open';
  if (hasTag(item, 'fixed')) return 'fixed';
  if (item.type === 'drawer') return 'drawer';
  if (hasTag(item, 'dishwasher')) return 'dishwasher';
  if (hasTag(item, 'fridge', 'freezer')) return 'fridge';
  return 'door';
}

/** how many of each key, as they are counted */
type Tally<Key extends string> = { [key in Key]?: number };

/** what is wrong is told: a component's row (none: the design's), skipped: not assembled */
type Warn = (where: string | undefined, text: string, index?: number, skipped?: boolean) => void;

/** the components read: what cannot be placed skipped, what is wrong told */
/** a list in a message: each item on a line of its own, after a dash */
const listed = (items: readonly string[]): string => items.map(item => `\n– ${item}`).join('');

function itemsOf(design: CabinetsFile, warn: Warn): Item[] {
  const groups = new Set(design.groups.map(group => group.group));
  const items: Item[] = [];
  design.components.forEach((component, index) => {
    const at = placeLabel(component.group, component.column, component.span);
    const { known: tags, unknown } = tagsOf(component.tags ?? []);
    const type = wordOf(TYPES, component.type);
    if (!groups.has(component.group)) {
      warn(at, `No group ${component.group} - skipped.`, index, true);
      return;
    }
    if (!isWhole(component.height)) {
      warn(at, `The height "${component.height}" must be whole mm - skipped.`, index, true);
      return;
    }
    if (type === undefined) {
      const what = component.type.trim() ? `Unknown type "${component.type}"` : 'No type';
      warn(at, `${what} - skipped; one of:${listed(TYPES)}`, index, true);
      return;
    }
    for (const [question, set] of QUESTIONS) {
      if (set.filter(tag => tags.includes(tag)).length > 1) {
        warn(at, `One tag tells ${question}, not more:${listed(set)}`, index);
      }
    }
    const tagOf = (some: readonly Tag[]): Tag | undefined => tags.find(tag => some.includes(tag));
    const inside = tagOf(INSIDE_TAGS);
    const appliance = tagOf(APPLIANCE_TAGS);
    const shut = tagOf(['open', 'fixed']);
    /* behind a front: what moves with it, or opens behind it; an appliance fills its place */
    if (inside && shut) warn(at, `Nothing is behind a front that is ${shut}: no ${inside}.`, index);
    if (inside && appliance) warn(at, `The ${appliance} fills its place: no ${inside}.`, index);
    if (appliance && tags.includes('open')) {
      warn(at, `The ${appliance} is behind a front: it is not open.`, index);
    }
    const box = design.settings.drawers?.box;
    const needs: readonly (readonly [Tag, DrawerBox])[] = [
      ['inset', 'board'], ['inner', 'system'], ['bins', 'system']
    ];
    for (const [tag, kind] of needs) {
      if (type === 'drawer' && tags.includes(tag) && box !== kind) {
        warn(at, `A drawer ${tag} needs a box of ${kind} (drawers.box).`, index);
      }
    }
    for (const tag of tags) {
      if (!TAGS[tag].includes(type)) warn(at, `The tag ${tag} is only for:${listed(TAGS[tag])}`,
        index);
    }
    if (unknown.length) warn(at, `Unknown tags:${listed(unknown)}`, index);
    const open = tags.includes('open');
    /* an inset front's gaps are the rule's (INSET_GAP), not the file's */
    const isFront = FRONT_TYPES.includes(type) && !open && !tags.includes('inset');
    const handleText = component.handle ?? '';
    const hingeText = component.hinge ?? '';
    if (open && (handleText || hingeText)) {
      warn(at, `An open ${type} has no front: no handle, no hinges.`, index);
    }
    if (handleText && !isFront) warn(at, `A ${type} has no handle.`, index);
    else if (handleText && wordOf(SIDES, handleText) === undefined) {
      warn(at, `The handle "${handleText}" must be one of:${listed(SIDES)}`, index);
    }
    const carcass = (component.carcass ?? '').trim();
    if (tags.includes('dishwasher') && carcass) {
      warn(at, `A dishwasher has no carcass: no name ${carcass}.`, index);
    }
    let gaps: Gaps | undefined;
    const draft: Item = {
      index, group: component.group, column: component.column, span: component.span,
      height: component.height, type, tags, x: [0, 0], h: [0, 0]
    };
    if (isFront) {
      const given = component.gaps;
      const left = given?.left;
      const right = given?.right;
      const top = given?.top;
      const bottom = given?.bottom;
      if (left === undefined || right === undefined || top === undefined || bottom === undefined
        || ![left, right, top, bottom].every(Number.isFinite)) {
        warn(at, `A ${type} needs 4 gaps (left, right, top, bottom) - drawn without.`, index);
        gaps = { left: 0, right: 0, top: 0, bottom: 0 };
      } else {
        if (![left, right, top, bottom].every(isWhole)) warn(at, `The gaps must be whole mm.`,
          index);
        gaps = { left, right, top, bottom };
      }
      const hinged = HINGED.includes(openingOf(draft));
      if (hinged && wordOf(HANDS, hingeText) === undefined) {
        warn(at, `A door needs its hinges' side, left or right.`, index);
      } else if (hinged && hingeText === handleText) {
        warn(at, `The hinges and the handle on one side.`, index);
      }
      if (!hinged && hingeText) warn(at, `Only a door has a hinges' side.`, index);
    }
    const handle = wordOf(SIDES, handleText);
    const hinge = wordOf(HANDS, hingeText);
    items.push({
      ...draft,
      ...(carcass ? { carcass } : {}),
      ...(handle && isFront ? { handle } : {}),
      ...(hinge ? { hinge } : {}),
      ...(gaps ? { gaps } : {}),
      ...(component.note ? { note: component.note } : {})
    });
  });
  return items;
}

/**
 * Each item, in the order of the list, starts on top of the stack of its columns: in a column,
 * the run of items that reaches up from the floor without a gap (an item may fill a gap left
 * under a wider one); the highest of those tops.
 */
function stack(widths: readonly number[], items: readonly Item[]):
  { placed: Item[]; skipped: { item: Item; why: string }[]; columnX: number[] } {
  const columnX = [0];
  for (const width of widths) columnX.push(itemAt(columnX, columnX.length - 1) + width);
  const occupied: Range[][] = widths.map(() => []);
  const placed: Item[] = [];
  const skipped: { item: Item; why: string }[] = [];
  const top = (ranges: readonly Range[]): number => {
    let reached = 0;
    for (const [bottom, high] of [...ranges].sort((p, q) => p[0] - q[0])) {
      if (bottom > reached) break;
      reached = Math.max(reached, high);
    }
    return reached;
  };
  for (const item of items) {
    const first = item.column - 1;
    const end = first + item.span;
    if (!isWhole(item.column) || !isWhole(item.span) || first < 0 || item.span < 1
      || end > widths.length || !(item.height >= 0)) {
      skipped.push({ item, why: 'runs out of its columns' });
      continue;
    }
    let low = 0;
    for (let k = first; k < end; k++) low = Math.max(low, top(itemAt(occupied, k)));
    const high = low + item.height;
    const columns = occupied.slice(first, end);
    if (columns.some(ranges => ranges.some(([a, b]) => Math.max(low, a) < Math.min(high, b)))) {
      skipped.push({ item, why: 'overlaps another' });
      continue;
    }
    for (const ranges of columns) ranges.push([low, high]);
    placed.push({ ...item, x: [itemAt(columnX, first), itemAt(columnX, end)], h: [low, high] });
  }
  return { placed, skipped, columnX };
}

/** a carcass as it is assembled */
interface CarcassWork {
  readonly name: string;
  readonly group: number;
  readonly column: number;
  readonly span: number;
  readonly x: Range;
  readonly h: Range;
  readonly boxes: readonly Item[];
  readonly members: readonly Item[];
  readonly floor: boolean;
  readonly base: boolean;
  readonly hung: boolean;
  readonly kind: 'base' | 'tall' | 'wall';
  readonly flags: readonly CarcassFlag[];
  readonly legs: number;
  readonly grille: boolean;
}

/** a group laid out, as it is assembled */
interface GroupWork {
  readonly group: number;
  readonly name: string;
  readonly widths: readonly number[];
  readonly columnX: readonly number[];
  readonly length: number;
  readonly items: readonly Item[];
  readonly island: boolean;
  readonly carcasses: readonly CarcassWork[];
  readonly depths: GroupDepths;
  worktop?: WorktopRun;
}

/** the boards' thickness of a use, as the design has it */
interface Boards {
  thickness(use: Use): number;
  frameWidth(use: Use): number;
  lacquered(use: Use): boolean;
  factoryEdges(use: Use): readonly string[];
  depth(use: Use): number;
  key(use: Use): string;
}

function boardsOf(design: CabinetsFile, catalog: Catalog): Boards {
  const board = (use: Use): ProductKinds['board'] => catalog.product(keyOf(use)).kind('board');
  const keyOf = (use: Use): string => {
    const key = design.materials[use];
    if (key === undefined) throw new Error(`cabinets: materials: none for ${use}`);
    return key;
  };
  return {
    thickness: use => board(use).thickness,
    frameWidth: use => board(use).frameWidth,
    lacquered: use => board(use).lacquered,
    factoryEdges: use => board(use).factoryEdges,
    depth: use => board(use).depth ?? 0,
    key: keyOf
  };
}

/** the groups laid out: stacked, their depths, their carcasses */
function layoutOf(design: CabinetsFile, items: readonly Item[], boards: Boards, warn: Warn):
  GroupWork[] {
  const { settings, materials } = design;
  const frontThickness = materials.cabinet !== undefined ? boards.thickness('cabinet')
    : materials.drawer !== undefined ? boards.thickness('drawer') : 0;
  const names = new Map<string, number>();
  const groups: GroupWork[] = [];
  for (const group of design.groups) {
    const widths = group.columns;
    widths.forEach((width, i) => {
      if (!isWhole(width)) warn(placeLabel(group.group, i + 1, 1), `The width "${width}" must `
        + `be whole mm.`);
    });
    const { placed, skipped, columnX } =
      stack(widths, items.filter(item => item.group === group.group));
    for (const { item, why } of skipped) {
      warn(placeOf(item), `The ${item.type} ${why} - skipped.`, item.index, true);
    }
    const island = placed.some(item => item.type === 'worktop' && hasTag(item, 'island'));
    const carcassBack = group.carcass?.backFromWall ?? settings.carcass.backFromWall ?? 0;
    const carcassDepth = group.carcass?.depth ?? settings.carcass.depth;
    const carcassFront = carcassBack + carcassDepth;
    const fronted = placed.some(item => FRONT_TYPES.includes(item.type)
      && !hasTag(item, 'open', 'inset'));
    const frontFace = carcassFront + (fronted ? settings.carcass.frontGap + frontThickness : 0);
    const depths: GroupDepths = {
      carcassBack, carcassFront, frontFace,
      plinthFace: frontFace - (settings.plinth?.setback ?? 0),
      panelFace: carcassFront
        + (materials.frontPanel !== undefined ? boards.thickness('frontPanel') : 0)
    };
    const byName = new Map<string, Item[]>();
    for (const item of placed) {
      if (item.carcass === undefined) continue;
      const members = byName.get(item.carcass) ?? [];
      members.push(item);
      byName.set(item.carcass, members);
    }
    const carcasses: CarcassWork[] = [];
    for (const [name, members] of byName) {
      const first = itemAt(members, 0);
      const other = names.get(name);
      if (other !== undefined) {
        warn(name, `In group ${other} and in group ${group.group}: one group only.`,
          first.index);
        continue;
      }
      names.set(name, group.group);
      const boxes = members.filter(item => BOX_TYPES.includes(item.type))
        .sort((a, b) => a.h[0] - b.h[0] || a.x[0] - b.x[0]);
      const upright = boxes.length ? boxes : members;
      const column = Math.min(...members.map(item => item.column));
      const last = Math.max(...members.map(item => item.column + item.span - 1));
      const span = last - column + 1;
      const x: Range = [Math.min(...members.map(item => item.x[0])),
        Math.max(...members.map(item => item.x[1]))];
      const h: Range = [Math.min(...upright.map(item => item.h[0])),
        Math.max(...upright.map(item => item.h[1]))];
      const over = (item: Item): boolean =>
        item.column <= column + span - 1 && item.column + item.span - 1 >= column;
      const floor = placed.some(item => item.type === 'plinth' && over(item) && item.h[1] === h[0]);
      const base = placed.some(item => item.type === 'worktop' && over(item) && item.h[0] === h[1]);
      const hung = !floor && h[0] > 0 && placed.filter(item => over(item) && item.h[1] <= h[0])
        .every(item => item.type === 'space' && item.carcass === undefined);
      const flags = CARCASS_FLAGS.filter(([, tags]) => boxes.some(item => hasTag(item, ...tags)))
        .map(([flag]) => flag);
      if (flags.includes('sink') && flags.includes('hob')) {
        warn(name, `A sink and a hob in one carcass exclude each other.`, first.index);
      }
      carcasses.push({
        name, group: group.group, column, span, x, h, boxes, members, floor, base, hung,
        kind: base ? 'base' : floor ? 'tall' : 'wall', flags,
        legs: floor ? settings.carcass.legHeight : 0,
        grille: floor
          && boxes.some(item => item.type === 'oven' || hasTag(item, 'fridge', 'freezer'))
      });
    }
    for (const item of placed) {
      if (BOX_TYPES.includes(item.type) && item.carcass === undefined
        && !hasTag(item, 'dishwasher')) {
        warn(placeOf(item), `The ${item.type} has no carcass name.`, item.index);
      }
    }
    groups.push({
      group: group.group, name: group.name, widths, columnX,
        length: itemAt(columnX, columnX.length - 1),
      items: placed, island, carcasses, depths
    });
  }
  return groups;
}

/* ================= PIECES TO CUT ================= */

/** a piece as it is cut: its holes, its cut-outs, its finish found as its group is assembled */
interface PieceWork {
  readonly kind: PieceKind;
  readonly name: string;
  readonly use?: Use;
  readonly board?: string;
  readonly size: Vec2;
  readonly box: Box;
  readonly group: number;
  readonly carcass?: string;
  readonly place: string;
  readonly component?: Item;
  edges: Edge[];
  lacquer?: { long: number; short: number; sides: readonly FinishedSide[] };
  factoryEdges: readonly FinishedSide[];
  readonly hand?: Hand;
  readonly holes: PieceHole[];
  holesFrom?: { readonly x: 'front' | 'hinge' | 'left'; readonly y: 'bottom' | 'back' };
  readonly cutouts: Cutout[];
  readonly inner: boolean;
}

/** the finished edges of a box on these sides: each as long as the box along it */
function edgesOf(box: Box, sides: readonly FinishedSide[]): Edge[] {
  const { thin, first, second, s } = boardSizes(box);
  return sides.flatMap(side => {
    const runs = [first, second].find(k => k !== FACES[side]);
    if (runs === undefined || FACES[side] === thin) return [];
    const edge: Edge = { side, length: tenth(s[runs]), along: runs === first ? 0 : 1 };
    return [edge];
  });
}

/**
 * A hole in a piece, given as its maker reads it: into a face of an upright from its front, of
 * a front from its hinges' edge (none: its left), of a lying piece from its left and its back;
 * all from its bottom. Into an edge: along it from its bottom.
 */
function holeIn(piece: PieceWork, hole: Hole): void {
  const box = piece.box;
  const axis = hole.axis.findIndex(v => v !== 0);
  const { thin } = boardSizes(box);
  let x = hole.at[2] - box.h[0];
  let y = 0;
  let inEdge = false;
  if (axis !== thin) {
    inEdge = true;
    piece.holesFrom = piece.holesFrom ?? { x: 'front', y: 'bottom' };
  } else if (thin === 0) {
    piece.holesFrom = { x: 'front', y: 'bottom' };
    x = hole.at[1] - box.y[0];
    y = hole.at[2] - box.h[0];
  } else if (thin === 1) {
    piece.holesFrom = { x: piece.hand ? 'hinge' : 'left', y: 'bottom' };
    x = piece.hand === 'right' ? box.x[1] - hole.at[0] : hole.at[0] - box.x[0];
    y = hole.at[2] - box.h[0];
  } else {
    piece.holesFrom = { x: 'left', y: 'back' };
    x = hole.at[0] - box.x[0];
    y = box.y[1] - hole.at[1];
  }
  piece.holes.push({
    purpose: hole.purpose, diameter: hole.diameter, depth: hole.depth, on: [tenth(x), tenth(y)],
    inEdge, at: hole.at, axis: hole.axis
  });
}

/**
 * The holes that clash: two in one place on a piece (once a pair of purposes and piece), a hole
 * in a side or a post where a board lying flat in its carcass meets it (once a purpose and
 * carcass): what to say of each.
 */
function holeIssues(pieces: readonly PieceWork[]): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  const met = new Set<string>();
  for (const piece of pieces.filter(each => each.holes.length)) {
    const bands = pieces.filter(each => piece.carcass !== undefined
      && each.carcass === piece.carcass && HORIZONTAL.includes(each.kind)).map(each => each.box.h);
    const hits = (hole: PieceHole): boolean => hole.axis[0] !== 0
      && bands.some(([low, high]) => hole.at[2] + hole.diameter / 2 > low
        && hole.at[2] - hole.diameter / 2 < high);
    const hit = piece.carcass === undefined ? undefined : piece.holes.find(hits);
    if (hit && !met.has(`${piece.carcass}|${hit.purpose}`)) {
      met.add(`${piece.carcass}|${hit.purpose}`);
      out.push({ where: `${piece.carcass}`, text: `${piece.name} - a ${hit.purpose} hole hits a`
        + ` board lying flat (${hit.on[0]} from the front, ${Math.round(hit.on[1])} from the`
        + ' bottom).' });
    }
    const pairs = new Set<string>();
    piece.holes.forEach((hole, i) => {
      for (const other of piece.holes.slice(i + 1)) {
        if (other.inEdge !== hole.inEdge) continue;
        const apart = Math.hypot(other.on[0] - hole.on[0], other.on[1] - hole.on[1]);
        if (apart >= (other.diameter + hole.diameter) / 2 + 1) continue;
        if (pairs.has(`${hole.purpose}|${other.purpose}`)) continue;
        pairs.add(`${hole.purpose}|${other.purpose}`);
        out.push({ where: `${piece.carcass ?? piece.place}`, text: `${piece.name} - a`
          + ` ${hole.purpose} hole and a ${other.purpose} hole in one place (${hole.on[0]} from`
          + ` the ${piece.holesFrom?.x}, ${Math.round(hole.on[1])} from the bottom).` });
      }
    });
  }
  return out;
}

/** a body's finished faces: the sides of its piece banded, lacquered or the maker's, where the
    body reaches them (a worktop's box beside a cut-out: not its wall) */
function finishedOf(box: Box, piece: PieceWork): Vec3[] {
  const sides = new Set<FinishedSide>([
    ...piece.edges.map(edge => edge.side), ...(piece.lacquer?.sides ?? []), ...piece.factoryEdges
  ]);
  const end = (side: FinishedSide, of: Box): number => {
    const range = along(of, FACES[side]);
    return side === 'left' || side === 'front' || side === 'bottom' ? range[0] : range[1];
  };
  return [...sides].filter(side => Math.abs(end(side, box) - end(side, piece.box)) < 1e-6)
    .map(side => FACING[side]);
}

/* ================= A GROUP BUILT ================= */

/** a body of a draft: a board (its piece, if it is cut as one), or a box of a material */
type Body =
  | { readonly form: 'board'; box: Box; readonly board: string; readonly layer: string;
    grain?: 'x' | 'h'; piece?: PieceWork; readonly cutouts?: readonly Box[] }
  | { readonly form: 'box'; readonly box: Box; readonly material: string; readonly layer: string };

/** a node as it is assembled: its box in the group's axes */
interface Draft {
  id: string;
  readonly name: string;
  readonly kind: NodeKind;
  readonly box: Box;
  readonly layer?: string;
  readonly item?: Item;
  readonly children: Draft[];
  readonly bodies: Body[];
  readonly product?: Product;
  readonly shape?: Shape;
  movers: (Mover | Slide)[];
  moves?: string;
  readonly holes: Hole[];
}

/** a front as it is assembled */
interface FrontWork {
  readonly component: Item;
  readonly group: number;
  readonly carcass?: string;
  readonly x: Range;
  readonly h: Range;
  readonly opening: Opening;
  readonly hand?: Hand;
  hinges: readonly number[];
  bumpers: number;
  drawer?: FrontDrawer;
  doorDrawers?: DoorDrawers;
}

/** what a group's assembly counts as it goes */
interface GroupCounts {
  wallBrackets: number;
  screwed: number;
  fromInside: number;
  udProfileLength: number;
  cdProfileLength: number;
  plasterEdgeLength: number;
  readonly placed: Tally<HardwareRole | ApplianceRole>;
}

/** what a group is assembled of: the design, its boards, the catalog, the ceiling */
interface Context {
  readonly design: CabinetsFile;
  readonly settings: Settings;
  readonly boards: Boards;
  readonly catalog: Catalog;
  readonly frontThickness: number;
  readonly ceilingHeight: number;
}

/** a piece of a draft as asked: its kind, its name; what it belongs to; its finished sides;
    its hand; its sizes as given (else its box's) */
interface Cut {
  readonly kind: PieceKind;
  readonly name: string;
  readonly carcass?: CarcassWork;
  readonly item?: Item;
  readonly edges?: readonly FinishedSide[];
  readonly hand?: Hand;
  readonly size?: Vec2;
  readonly front?: boolean;
  readonly column?: number;
  readonly inner?: boolean;
}

/** a group assembled: its tree, its pieces, its fronts, what it counted */
interface GroupAssembled {
  readonly node: TreeNode<CabinetNode>;
  readonly pieces: readonly PieceWork[];
  readonly fronts: readonly FrontWork[];
  readonly counts: GroupCounts;
}

/** the product of a role, as the design chose it */
function productOfRole(context: Context, role: HardwareRole | ApplianceRole): Product | undefined {
  const ref = hardwareRef(context.settings, role) ?? applianceRef(context.settings, role);
  return ref ? context.catalog.product(ref.product, ref.options) : undefined;
}

function requiredProduct(context: Context, role: HardwareRole | ApplianceRole): Product {
  const product = productOfRole(context, role);
  if (product === undefined) throw new Error(`cabinets: settings: no ${role}`);
  return product;
}

/** the group's runner: its carcasses' own, or hardware.runner */
function runnerOf(context: Context, group: number): ProductRef {
  const own = context.design.groups.find(each => each.group === group)?.carcass?.runner;
  const ref = own ?? context.settings.hardware.runner;
  if (ref === undefined) throw new Error('cabinets: settings.hardware.runner: none');
  return ref;
}

function assembleGroup(G: GroupWork, context: Context, warn: Warn): GroupAssembled {
  const { settings, boards, frontThickness } = context;
  const { carcassBack, carcassFront, frontFace, plinthFace, panelFace } = G.depths;
  const pieces: PieceWork[] = [];
  const fronts: FrontWork[] = [];
  const frontOf = new Map<Item, FrontWork>();
  const counts: GroupCounts = {
    wallBrackets: 0, screwed: 0, fromInside: 0, udProfileLength: 0, cdProfileLength: 0,
    plasterEdgeLength: 0, placed: {}
  };
  const t = boards.thickness('carcass');

  /* ---- drafts, pieces, products: what every section makes ---- */

  const draft = (id: string, name: string, kind: NodeKind, box: Box, item?: Item): Draft => {
    const layer = LAYER[kind];
    return {
      id, name, kind, box, ...(layer ? { layer } : {}), ...(item ? { item } : {}), children: [],
      bodies: [], movers: [], holes: []
    };
  };

  const piece = (use: Use | undefined, box: Box, cut: Cut): PieceWork => {
    const sizes = boardSizes(box);
    const size: Vec2 = cut.size ? [tenth(cut.size[0]), tenth(cut.size[1])]
      : [tenth(sizes.s[sizes.first]), tenth(sizes.s[sizes.second])];
    const carcass = cut.carcass;
    const place = carcass ? placeLabel(carcass.group, carcass.column, carcass.span)
      : cut.item ? placeOf(cut.item) : cut.column ? placeLabel(G.group, cut.column, 1)
        : `G${G.group}`;
    const carcassName = carcass ? carcass.name : cut.front ? cut.item?.carcass : undefined;
    const edges = edgesOf(box, cut.edges ?? []);
    if (SLIDING.includes(cut.kind) && sizes.thin !== 2
      && !edges.some(edge => edge.side === 'top')) {
      const top = edgesOf(box, ['top']).map(edge => ({ ...edge, length: Math.round(edge.length) }));
      edges.unshift(...top);
    }
    const made: PieceWork = {
      kind: cut.kind, name: cut.name, ...(use ? { use, board: boards.key(use) } : {}), size, box,
      group: G.group, ...(carcassName ? { carcass: carcassName } : {}), place,
      ...(cut.item ? { component: cut.item } : {}), edges, factoryEdges: [],
      ...(cut.hand ? { hand: cut.hand } : {}), holes: [], cutouts: [], inner: cut.inner ?? false
    };
    pieces.push(made);
    return made;
  };

  /** a lacquered board's edges: what the room sees of it, banded no more */
  const lacquer = (made: PieceWork, finish: { long: number; short: number },
    sides: readonly FinishedSide[]): void => {
    made.lacquer = { ...finish, sides };
    made.edges = [];
  };

  /** a board of a use: its body; its piece to cut */
  const board = (to: Draft, use: Use, box: Box, layer?: string,
    cut?: Cut): PieceWork | undefined => {
    const made = cut ? piece(use, box, cut) : undefined;
    to.bodies.push({
      form: 'board', box, board: boards.key(use), layer: layer ?? to.layer ?? LAYER[use]
        ?? 'boards',
      ...(made ? { piece: made } : {})
    });
    return made;
  };

  /** its own box, as one board of its use */
  const whole = (to: Draft, use: Use, cut?: Cut): PieceWork | undefined =>
    board(to, use, to.box, undefined, cut);

  /** a product, a node of its own, placed by its shape's anchor; its holes (in its own axes)
      in the group's */
  const product = (id: string, role: HardwareRole | ApplianceRole, ref: ProductRef,
    point: Vec3, layer: string, shapeOf: (of: Product) => Shape): Draft => {
    const of = context.catalog.product(ref.product, ref.options);
    const shape = shapeOf(of);
    const x = point[0] - shape.anchor[0];
    const y = point[1] - shape.anchor[1];
    const h = point[2] - shape.anchor[2];
    const holes = shape.holes.map(hole => {
      const at: Vec3 = [hole.at[0] + x, hole.at[1] + y, hole.at[2] + h];
      return { ...hole, at };
    });
    counts.placed[role] = (counts.placed[role] ?? 0) + 1;
    const { width, depth, height } = shape.size;
    const box = boxOf([x, x + width], [y - depth, y], [h, h + height]);
    return {
      id, name: of.name, kind: 'product', box, layer, children: [], bodies: [], product: of, shape,
      movers: [], holes
    };
  };

  /** a piece of hardware placed (settings.hardware: its product) */
  const fit = (to: Draft, role: HardwareRole, point: Vec3, layer: string,
    shapeOf: (of: Product) => Shape): void => {
    const ref = settings.hardware[role];
    if (ref === undefined) throw new Error(`cabinets: settings.hardware.${role}: none`);
    to.children.push(product(role, role, ref, point, layer, shapeOf));
  };

  /** an appliance placed (settings.appliances: its product) */
  const appliance = (role: ApplianceRole, point: Vec3, layer: string,
    shapeOf: (of: Product) => Shape): Draft => {
    const ref = settings.appliances[role];
    if (ref === undefined) throw new Error(`cabinets: settings.appliances.${role}: none`);
    return product(role, role, ref, point, layer, shapeOf);
  };

  /** all of it slides out toward the front so far; after: what opens first */
  const slides = (to: Draft, distance: number, after?: string, id = 'drawer'): void => {
    to.movers = [{ id, direction: [0, -1, 0], distance, ...(after ? { after } : {}) }];
    to.moves = id;
  };

  /* ---- the carcass's boards ---- */

  /** a carcass's boards: its sides and bottom; its rails or top; its backs; its shelves; its
      inset panels; a machine's pull-out shelf and spacer */
  const carcassBoards = (carcass: CarcassWork): {
    bodies: Body[]; clearAround: (low: number, high: number) => ClearHeight;
    pullOut?: Box; shelves: Box[]; adjustable: Box[];
  } => {
    const out: { kind: PieceKind; body: Body }[] = [];
    const half = t / 2;
    const boardDrawers = settings.drawers?.box === 'board';
    const [x0, x1] = carcass.x;
    const [h0, h1] = carcass.h;
    const innerX0 = x0 + t;
    const innerX1 = x1 - t;
    const shelf = settings.shelf;
    const part = (kind: PieceKind, name: string, use: Use, box: Box, layer = 'boards',
      edges: readonly FinishedSide[] = [], hand?: Hand): void => {
      const made = piece(use, box, { kind, name, carcass, edges, ...(hand ? { hand } : {}) });
      out.push({ kind, body: { form: 'board', box, board: boards.key(use), layer, piece: made } });
    };
    const FRONT: readonly FinishedSide[] = ['front'];
    const depth = fromWall(carcassBack, carcassFront);
    part('side', 'Side', 'carcass', boxOf([x0, innerX0], depth, [h0, h1]), 'boards', FRONT, 'left');
    part('side', 'Side', 'carcass', boxOf([innerX1, x1], depth, [h0, h1]), 'boards', FRONT,
      'right');
    part('bottomBoard', 'Bottom board', 'carcass', boxOf([innerX0, innerX1], depth, [h0, h0 + t]),
      'boards', FRONT);
    const flags = carcass.flags;
    const sink = flags.includes('sink');
    const hob = flags.includes('hob');
    const fridge = flags.includes('fridge');
    const rails = settings.crossRails;
    const inner: Range = [innerX0, innerX1];
    if (carcass.base && rails === undefined) throw new Error('cabinets: settings.crossRails: none');
    const rail = `cross rail ${rails?.depth}`;
    if (carcass.base && rails && sink) {
      part('crossRail', `Front ${rail}, on edge`, 'carcass',
        boxOf(inner, fromWall(carcassFront - t, carcassFront), [h1 - rails.depth, h1]), 'boards',
          ['bottom']);
      part('crossRail', `Back ${rail}, on edge`, 'carcass',
        boxOf(inner, fromWall(carcassBack, carcassBack + t), [h1 - rails.depth, h1]));
    } else if (carcass.base && rails && hob) {
      part('crossRail', `Front cross rail ${rails.hobFront}, on edge`, 'carcass',
        boxOf(inner, fromWall(carcassFront - t, carcassFront), [h1 - rails.hobFront, h1]), 'boards',
        ['bottom']);
      part('crossRail', `Back ${rail}, on edge`, 'carcass',
        boxOf(inner, fromWall(carcassBack, carcassBack + t), [h1 - rails.depth, h1]));
      part('hobPanel', 'Panel under the hob', 'hobPanel', boxOf(inner,
        fromWall(carcassBack + t + rails.hobPanelGap, carcassFront - t),
        [h1 - rails.hobFront, h1 - rails.hobFront + boards.thickness('hobPanel')]));
    } else if (carcass.base && rails) {
      part('crossRail', `Front ${rail}`, 'carcass',
        boxOf(inner, fromWall(carcassFront - rails.depth, carcassFront), [h1 - t, h1]), 'boards',
          FRONT);
      part('crossRail', `Back ${rail}`, 'carcass',
        boxOf(inner, fromWall(carcassBack, carcassBack + rails.depth), [h1 - t, h1]));
    } else {
      part('topBoard', 'Top board', 'carcass', boxOf(inner, depth, [h1 - t, h1]), 'boards', FRONT);
    }

    /* the back: behind doors and open shelves, behind drawers of board; one piece a run */
    const runs: [number, number][] = [];
    const backs = (item: Item): boolean =>
      (item.type === 'cabinet' && !hasTag(item, 'fridge', 'freezer'))
      || (item.type === 'drawer' && boardDrawers);
    const backed = carcass.boxes.filter(backs)
      .map((item): [number, number] => [Math.max(h0, item.h[0]), Math.min(h1, item.h[1])])
      .sort((a, b) => a[0] - b[0]);
    for (const span of backed) {
      const last = runs[runs.length - 1];
      if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]);
      else runs.push([span[0], span[1]]);
    }
    const inset = settings.backPanel.inset;
    for (const [s0, s1] of runs) {
      part('backPanel', 'Back panel', 'backPanel', boxOf([x0 + inset, x1 - inset],
        fromWall(carcassBack - boards.thickness('backPanel'), carcassBack),
          [s0 + inset, s1 - inset]),
      'backs');
    }

    /** a fixed shelf, its top at top, gap of air behind it */
    const fixedShelf = (top: number, gap: number): void => part('fixedShelf', 'Fixed shelf',
      'carcass',
      boxOf(inner, fromWall(carcassBack + gap, carcassFront), [top - t, top]), 'shelves', FRONT);
    const ventGap = shelf.ventGap ?? 0;
    if (!carcass.base && !fridge) {
      const drawerAt = (at: number): boolean =>
        carcass.boxes.some(item => item.type === 'drawer' && (item.h[0] === at || item.h[1] === at))
        && carcass.boxes.filter(item => item.h[0] === at || item.h[1] === at)
          .every(item => item.type === 'drawer');
      const joints = [...new Set(carcass.boxes.map(item => item.h[0]))]
        .filter(joint => joint > h0 && !drawerAt(joint));
      for (const joint of joints) {
        const vented = carcass.boxes.some(item => item.h[1] === joint && item.type === 'oven');
        const overOven = carcass.boxes.some(item => item.h[0] === joint && item.type === 'oven');
        fixedShelf(overOven ? joint : joint + half, vented ? ventGap : 0);
      }
    }
    const fridgeProduct = fridge ? productOfRole(context, 'fridgeFreezer') : undefined;
    if (fridgeProduct) {
      const body = fridgeProduct.kind('appliance').body.height;
      const top = h0 + t + body + t;
      if (top > h1 - t) {
        warn(carcass.name, `The fridge ${body} does not fit the carcass (inside `
          + `${h1 - h0 - 2 * t}).`);
      } else fixedShelf(top, ventGap);
    }

    /* a space at an end of the carcass: an inset panel closes its front */
    const topThickness = carcass.base && sink && rails ? rails.depth
      : carcass.base && hob && rails ? rails.hobFront : t;
    const spaces = carcass.members.filter(item => item.type === 'space');
    for (const space of carcass.boxes.length ? spaces : spaces.slice(0, 1)) {
      const right = space.x[1] === x1;
      const none = !carcass.boxes.length;
      const s0 = none || !right ? innerX0 : Math.max(...carcass.boxes.map(item => item.x[1]));
      const s1 = none || right ? innerX1 : Math.min(...carcass.boxes.map(item => item.x[0]));
      part('insetPanel', 'Inset panel', 'carcass',
        boxOf([s0, s1], fromWall(carcassFront - t, carcassFront), [h0 + t, h1 - topThickness]));
    }

    const adjustableShelf = (centre: number): void => part('adjustableShelf', 'Adjustable shelf',
      'carcass', boxOf([innerX0 + shelf.clearance, innerX1 - shelf.clearance],
        fromWall(carcassBack, carcassFront - shelf.setback), [centre - half, centre + half]),
      'shelves', FRONT);
    /** the clear space round a module: the nearest boards lying flat under and over its middle
        (a carcass has its bottom board under all, its top or its rails over all) */
    const clearAround = (low: number, high: number): ClearHeight => {
      const middle = (low + high) / 2;
      const flat = out.filter(each => HORIZONTAL.includes(each.kind)).map(each => each.body.box.h);
      const below = flat.filter(([p, q]) => (p + q) / 2 <= middle).map(([, q]) => q);
      const above = flat.filter(([p, q]) => (p + q) / 2 > middle).map(([p]) => p);
      if (!below.length || !above.length) {
        throw new Error(`cabinets: ${carcass.name}: no board under or over ${low}-${high}`);
      }
      return { bottom: Math.max(...below), top: Math.min(...above) };
    };
    /** a machine's pull-out shelf on the board under the door, a spacer on the hinge side,
        shelves over it */
    const pullOutShelf = (door: Item, low: number, high: number): void => {
      const P = settings.pullOutShelf;
      if (P === undefined) throw new Error('cabinets: settings.pullOutShelf: none');
      const shelfH = low + P.lift;
      let s0 = innerX0;
      let s1 = innerX1;
      if (!(door.hinge === 'left' ? door.x[0] === x0 : door.x[1] === x1)) {
        warn(placeOf(door), `A pull-out shelf: the door must reach the carcass's side on its `
          + `hinges' side.`,
          door.index);
      } else {
        const spacer: Range = door.hinge === 'right' ? [x1 - 2 * t, x1 - t] : [x0 + t, x0 + 2 * t];
        const top = shelfH + t + P.spacerAbove;
        part('spacer', 'Spacer', 'carcass', boxOf(spacer, depth, [low, top]), 'boards',
          ['front', 'top']);
        if (door.hinge === 'right') s1 = spacer[0]; else s0 = spacer[1];
      }
      const runners = requiredProduct(context, 'pullOut').kind('pullOutRunners');
      part('pullOutShelf', 'Pull-out shelf', 'carcass',
        boxOf([s0 + runners.clearance, s1 - runners.clearance],
        fromWall(carcassFront - runners.length, carcassFront), [shelfH, shelfH + t]), 'shelves',
          FRONT);
      const above = shelfH + t + P.machineHeight;
      for (let j = 0; j < P.shelvesAbove; j++) {
        adjustableShelf(Math.round(above + ((high - above) * j) / P.shelvesAbove));
      }
    };
    const grid = shelf.grid;
    if (grid && !sink && !fridge) {
      const placed = new Set<number>();
      for (const item of carcass.boxes) {
        if (item.type !== 'cabinet' || hasTag(item, 'drawers', ...PULL_OUT)) continue;
        const { bottom: low, top: high } = clearAround(item.h[0], item.h[1]);
        for (let k = Math.max(1, Math.floor((low - grid.from) / grid.pitch) + 1);
          grid.from + k * grid.pitch <= high; k++) {
          const top = grid.from + k * grid.pitch;
          if (top - t <= low || placed.has(top)) continue;
          placed.add(top);
          if (k % grid.fixedEvery === 0) fixedShelf(top, 0); else adjustableShelf(top - half);
        }
      }
      if (!isWhole((h1 - grid.from) / grid.pitch)) {
        warn(carcass.name, `The top ${h1} is not on the shelf grid (${grid.from} + k × `
          + `${grid.pitch}).`);
      }
    } else if (!sink && !fridge) {
      for (const item of carcass.boxes) {
        if (item.type !== 'cabinet' || hasTag(item, 'drawers')) continue;
        const { bottom: low, top: high } = clearAround(item.h[0], item.h[1]);
        if (hasTag(item, ...PULL_OUT)) { pullOutShelf(item, low, high); continue; }
        const gaps = item.gaps ?? { top: 0, bottom: 0 };
        const frontHeight = item.h[1] - item.h[0] - gaps.top - gaps.bottom;
        const row = (shelf.perDoor ?? []).find(each => each.frontUpTo === undefined
          || frontHeight <= each.frontUpTo);
        if (!row) {
          warn(placeOf(item), `The front's height ${frontHeight} is over the last row of `
            + `settings.shelf.perDoor.`,
            item.index);
          continue;
        }
        for (let j = 1; j <= row.count; j++) {
          adjustableShelf(Math.round(low + ((high - low) * j) / (row.count + 1)));
        }
      }
    }
    const pullOut = out.find(each => each.kind === 'pullOutShelf')?.body.box;
    const of = (kinds: readonly PieceKind[]): Box[] =>
      out.filter(each => kinds.includes(each.kind)).map(each => each.body.box);
    return {
      bodies: out.map(each => each.body), clearAround, ...(pullOut ? { pullOut } : {}),
      shelves: of(['adjustableShelf', 'fixedShelf', 'pullOutShelf']),
        adjustable: of(['adjustableShelf'])
    };
  };

  /* ---- the fronts and what opens behind them ---- */

  /** a front's handle (hardware.handle), by its edge; its holes through the front */
  const handle = (to: Draft, item: Item, x: Range, h: Range): void => {
    const layout = settings.hardwareLayout?.handle;
    const at = item.handle;
    if (!layout || !at) return;
    const lying = at === 'top' || at === 'bottom';
    const px = lying ? (x[0] + x[1]) / 2 : at === 'left' ? x[0] + layout.fromEdge
      : x[1] - layout.fromEdge;
    const ph = lying ? (at === 'top' ? h[1] - layout.fromEdge : h[0] + layout.fromEdge)
      : Math.min(h[0] + layout.fromBottom, (h[0] + h[1]) / 2);
    const hand: Hand | 'lying' = at === 'top' || at === 'bottom' ? 'lying' : at;
    fit(to, 'handle', [px, -frontFace, ph], 'handles',
      of => of.kind('cupHandle').shape(hand, frontThickness));
  };

  /** a module's front, less its gaps, in the plane of the fronts: a shaker's frame round a
      recessed panel, else one board; inset (a drawer's): in its carcass's opening, between
      the sides and the boards over and under it, INSET_GAP short all round, flush with the
      carcass's front, of the drawer's board; its handle; how it moves */
  const front = (to: Draft, item: Item, carcass?: CarcassWork): void => {
    const inset = hasTag(item, 'inset');
    if (!FRONT_TYPES.includes(item.type) || hasTag(item, 'open') || (!inset && !item.gaps)) {
      return;
    }
    if (inset && !carcass) {
      warn(placeOf(item), `An inset front needs a carcass.`, item.index);
      return;
    }
    const gaps = item.gaps ?? { left: 0, right: 0, top: 0, bottom: 0 };
    const opening = openingOf(item);
    const clear = inset ? clearOf(item) : undefined;
    const x: Range = inset && carcass
      ? [carcass.x[0] + t + INSET_GAP, carcass.x[1] - t - INSET_GAP]
      : [item.x[0] + gaps.left, item.x[1] - gaps.right];
    const h: Range = clear ? [Math.max(item.h[0], clear.bottom) + INSET_GAP,
      Math.min(item.h[1], clear.top) - INSET_GAP]
      : [item.h[0] + gaps.bottom, item.h[1] - gaps.top];
    const thick = inset ? boards.thickness('drawer') : frontThickness;
    const face = inset ? carcassFront : frontFace;
    const y = fromWall(face - thick, face);
    const hand = HINGED.includes(opening) ? item.hinge : undefined;
    const made: FrontWork = {
      component: item, group: G.group, ...(item.carcass ? { carcass: item.carcass } : {}), x, h,
      opening, ...(hand ? { hand } : {}), hinges: [], bumpers: 0
    };
    fronts.push(made);
    frontOf.set(item, made);
    if (x[1] - x[0] <= 0 || h[1] - h[0] <= 0) warn(placeOf(item), `The gaps leave no front.`,
      item.index);
    const use: Use = item.type === 'cabinet' ? 'cabinet' : 'drawer';
    const box = boxOf(x, y, h);
    const cut = piece(use, box, {
      kind: 'front', name: 'Front', item, ...(hand ? { hand } : {}), front: true, edges: SIDES
    });
    if (boards.lacquered(use)) lacquer(cut, LACQUERED.front, SIDES);
    const node = draft('front', 'Front', 'front', box);
    if (opening === 'door' && item.hinge) {
      const left = item.hinge === 'left';
      const hinge = requiredProduct(context, 'hinge').kind('hinge');
      node.movers = [{
        id: 'door', pivot: [left ? 0 : x[1] - x[0], y[0] - y[1], 0], axis: [0, 0, 1],
        sign: left ? -1 : 1, travel: hinge.openingAngle
      }];
      node.moves = 'door';
    } else if (opening === 'fridge') node.moves = hasTag(item, 'freezer') ? 'freezer' : 'fridge';
    else if (opening === 'dishwasher') node.moves = 'door';
    to.children.push(node);
    /* one piece, one board: its frame and panel its board's to draw */
    node.bodies.push({ form: 'board', box, board: boards.key(use), layer: 'doorsAndDrawers',
      grain: 'h', piece: cut });
    handle(node, item, x, h);
  };

  /** drawers behind a door: a spacer on the hinges' side, boxes of drawerBox board on ball
      runners, as deep as the group's runner, before the hinge's post */
  /** a box of drawerBox board on the group's ball runner, as long as it, between x, y and h: a
      bottom over its whole size, the sides on it, a front and a back end between them; its
      boards named as a drawer's, or as a part of one where it is */
  const boardBox = (into: Draft, carcass: CarcassWork, x: Range, y: Range, h: Range,
    where?: string): void => {
    const named = (part: string): string =>
      (where ? `${part} of ${where}` : `Drawer ${part.toLowerCase()}`);
    const tb = boards.thickness('drawerBox');
    const [x0, x1] = x;
    const [y0, y1] = y;
    const [h0, top] = h;
    const ref = runnerOf(context, G.group);
    board(into, 'drawerBox', boxOf([x0, x1], fromWall(y0, y1), [h0, h0 + tb]), 'drawers',
      { kind: 'drawerBottom', name: named('Bottom'), carcass });
    for (const sx of [x0, x1 - tb]) {
      board(into, 'drawerBox', boxOf([sx, sx + tb], fromWall(y0, y1), [h0 + tb, top]), 'drawers',
        { kind: 'drawerSide', name: named('Side'), carcass });
    }
    const ends: readonly Range[] = [[y1 - tb, y1], [y0, y0 + tb]];
    for (const [b0, b1] of ends) {
      board(into, 'drawerBox', boxOf([x0 + tb, x1 - tb], fromWall(b0, b1), [h0 + tb, top]),
        'drawers', { kind: 'drawerEnd', name: named('Front and back'), carcass });
    }
    into.children.push(product('runner', 'runner', ref, [x0, -y0, h0], 'hardware',
      of => of.kind('ballRunners').shape(x1 - x0)));
  };

  /** the group's ball runner */
  const ballRunners = (): ProductKinds['ballRunners'] => {
    const ref = runnerOf(context, G.group);
    return context.catalog.product(ref.product, ref.options).kind('ballRunners');
  };

  /** the drawers.lift: a box of board's air under it and over it */
  const liftOf = (): number => {
    const lift = settings.drawers?.lift;
    if (lift === undefined) throw new Error('cabinets: settings.drawers.lift: none');
    return lift;
  };

  /** drawers behind a door: drawers.perDoor boxes of board, each in an equal share of the
      door's clear height, lift under and over it; a spacer on the hinges' side, so they pass the
      hinges and the open door */
  const doorDrawers = (carcass: CarcassWork, item: Item, to: Draft, node: Draft): void => {
    const count = settings.drawers?.perDoor;
    if (count === undefined) throw new Error('cabinets: settings.drawers.perDoor: none');
    const lift = liftOf();
    const tb = boards.thickness('drawerBox');
    const right = item.hinge === 'right';
    if (!(right ? item.x[1] === carcass.x[1] : item.x[0] === carcass.x[0])) {
      warn(placeOf(item), `Drawers behind the door: the door must reach the carcass's side on `
        + `its hinges' side.`,
        item.index);
      return;
    }
    const runners = ballRunners();
    const y1 = carcassFront - requiredProduct(context, 'hinge').kind('hinge').post;
    if (runners.length > y1 - carcassBack) {
      warn(placeOf(item), `The runner ${runnerOf(context, G.group).product} ${runners.length} `
        + `does not fit in ${y1 - carcassBack}.`,
        item.index);
      return;
    }
    const { bottom: low, top: high } = clearOf(item);
    const spacer: Range = right ? [carcass.x[1] - 2 * t, carcass.x[1] - t]
      : [carcass.x[0] + t, carcass.x[0] + 2 * t];
    board(node, 'carcass', boxOf(spacer, fromWall(carcassBack, y1), [low, high]), 'boards',
      { kind: 'spacer', name: 'Spacer', carcass, edges: ['front'] });
    const x0 = (right ? carcass.x[0] + t : spacer[1]) + runners.clearance;
    const x1 = (right ? spacer[0] : carcass.x[1] - t) - runners.clearance;
    const y0 = y1 - runners.length;
    const at = (j: number): number => Math.round(low + j * (high - low) / count);
    const made = frontOf.get(item);
    if (made) {
      made.doorDrawers = {
        count, runnerLength: runners.length, width: x1 - x0, height: at(1) - at(0) - 2 * lift
      };
    }
    for (let j = 0; j < count; j++) {
      const h: Range = [at(j) + lift, at(j + 1) - lift];
      if (h[1] - h[0] <= tb) {
        warn(placeOf(item), `The drawer behind the door ${j + 1} has no height.`, item.index);
        continue;
      }
      const box = draft('drawer', 'Drawer behind the door', 'drawer',
        boxOf([x0, x1], fromWall(y0, y1), h));
      slides(box, runners.extension, 'door');
      boardBox(box, carcass, [x0, x1], [y0, y1], h, 'a drawer behind the door');
      to.children.push(box);
    }
  };

  /** a drawer of board: a box on the group's runner, as long as it, in its own height within
      the boards over and under it, lift short at the bottom and the top; behind an inset front
      against it (screwed to it), else drawers.setback behind the carcass's front */
  const boardDrawer = (carcass: CarcassWork, item: Item, to: Draft, made: FrontWork): void => {
    const D = settings.drawers;
    if (D?.setback === undefined || D.backClearance === undefined) {
      throw new Error('cabinets: settings.drawers.setback, backClearance: none');
    }
    const lift = liftOf();
    const depth = carcassFront - carcassBack;
    const runners = ballRunners();
    const setback = hasTag(item, 'inset') ? boards.thickness('drawer') : D.setback;
    if (runners.length > depth - setback - D.backClearance) {
      warn(placeOf(item), `The runner ${runnerOf(context, G.group).product} ${runners.length} `
        + `does not fit in ${depth - setback - D.backClearance}.`,
        item.index);
      return;
    }
    const x0 = carcass.x[0] + t + runners.clearance;
    const x1 = carcass.x[1] - t - runners.clearance;
    const y1 = carcassFront - setback;
    const y0 = y1 - runners.length;
    /* its place: its own height, within the boards over and under it */
    const { bottom, top } = clearOf(item);
    const h: Range = [Math.max(item.h[0], bottom) + lift, Math.min(item.h[1], top) - lift];
    if (h[1] - h[0] <= boards.thickness('drawerBox')) {
      warn(placeOf(item), `The drawer's box has no height.`, item.index);
      return;
    }
    slides(to, runners.extension);
    made.drawer = {
      system: 'board', bins: false, inner: false,
      board: { runnerLength: runners.length, width: x1 - x0, height: h[1] - h[0] }
    };
    boardBox(to, carcass, [x0, x1], [y0, y1], h);
  };

  /** what a front has inside its carcass: a door its hinges and the bumpers opposite them,
      drawers behind it; a drawer its box (of a system, or of board), bins, an inner drawer */
  const inside = (carcass: CarcassWork, item: Item, to: Draft, node: Draft,
    carcassMade: ReturnType<typeof carcassBoards>): void => {
    const made = frontOf.get(item);
    if (!made) return;
    const opening = openingOf(item);
    const reaches = item.hinge === 'left' ? item.x[0] === carcass.x[0] : item.x[1] === carcass.x[1];
    const gap = frontFace - frontThickness - carcassFront;
    if (opening === 'door') {
      const hinge = requiredProduct(context, 'hinge').kind('hinge');
      if (!reaches && item.hinge) {
        const px = item.hinge === 'left' ? item.x[0] : item.x[1] - t;
        board(node, 'carcass',
          boxOf([px, px + t], fromWall(carcassFront - hinge.post, carcassFront),
          [Math.max(item.h[0], carcass.h[0] + t), Math.min(item.h[1], carcass.h[1] - t)]), 'boards',
        { kind: 'hingePost', name: 'Hinge post', carcass, edges: ['front'], hand: item.hinge });
      }
      const pin = requiredProduct(context, 'shelfPin').kind('shelfPin');
      const depth = carcassFront - carcassBack;
      const pins: ShelfPinHole[] = carcassMade.adjustable.flatMap(shelf =>
        [settings.shelf.pins.fromFront, depth - settings.shelf.pins.fromBack]
          .map(fromFront => pin.hole(fromFront, shelf.h[0])));
      const hinges = hinge.heights(made.h,
        carcassMade.shelves.map(shelf => (shelf.h[0] + shelf.h[1]) / 2), t, pins);
      if (hinges === undefined) {
        warn(placeOf(item), `The front's height ${made.h[1] - made.h[0]} is over the last row `
          + `of the hinge's perDoor (${settings.hardware.hinge?.product}).`,
          item.index);
        return;
      }
      const right = item.hinge === 'right';
      const side = right ? item.x[1] - t : item.x[0] + t;
      const edge = right ? side - made.x[1] : made.x[0] - side;
      const other = right ? carcass.x[0] + t / 2 : carcass.x[1] - t / 2;
      const bumpers = right ? item.x[0] === carcass.x[0] : item.x[1] === carcass.x[1];
      const hand: Hand = right ? 'right' : 'left';
      made.hinges = hinges;
      for (const at of hinges) {
        fit(to, 'hinge', [side, -carcassFront, at], 'hardware',
          of => of.kind('hinge').shape(hand, gap, edge));
        if (bumpers) {
          fit(node, 'bumper', [other, -carcassFront, at], 'hardware',
            of => of.kind('bumper').shape(gap));
          made.bumpers++;
        }
      }
      if (hasTag(item, 'drawers')) doorDrawers(carcass, item, to, node);
      return;
    }
    if (opening !== 'drawer') return;
    if (settings.drawers?.box === 'board') { boardDrawer(carcass, item, to, made); return; }
    const frontHeight = made.h[1] - made.h[0];
    const role: 'drawer' | 'drawerM' = frontHeight > (settings.drawers?.drawerMUpTo ?? 0) ? 'drawer'
      : 'drawerM';
    const system = requiredProduct(context, role).kind('drawerSystem');
    const tb = boards.thickness('drawerBox');
    const innerX0 = carcass.x[0] + t;
    const width = carcass.x[1] - carcass.x[0] - 2 * t;
    const depth = carcassFront - carcassBack;
    const SIZE = { drawer: 'D', drawerM: 'M', innerDrawer: '' };
    /** a drawer of a system at its bottom h: its boards (bottom, back) and its metal */
    const drawerOf = (into: Draft, kind: 'drawer' | 'drawerM' | 'innerDrawer',
      of: ProductKinds['drawerSystem'], h: number): void => {
      const names = ['Drawer bottom', kind === 'innerDrawer' ? 'Inner drawer back'
        : `Drawer back ${SIZE[kind]}`];
      of.drawerBox(false, width, tb).boards.forEach((part, j) => {
        board(into, 'drawerBox', boxOf([innerX0 + part.x[0], innerX0 + part.x[1]],
          fromWall(carcassBack + part.y[0], carcassBack + part.y[1]),
            [h + part.h[0], h + part.h[1]]),
        'drawers', {
          kind: j ? 'drawerBack' : 'drawerBottom', name: itemAt(names, j ? 1 : 0), carcass,
          inner: kind === 'innerDrawer'
        });
      });
      fit(into, kind, [innerX0, -carcassBack, h], 'drawers',
        product => product.kind('drawerSystem').shape(width, depth));
    };
    const onBottom = item.h[0] === carcass.h[0];
    const bottomH = item.h[0] + (onBottom ? t : 0) + system.drawerBox(onBottom, width, tb).lift;
    made.drawer = { system: role, bins: hasTag(item, 'bins'), inner: hasTag(item, 'inner') };
    slides(to, system.extension);
    drawerOf(to, role, system, bottomH);
    if (hasTag(item, 'bins') && settings.hardware.bins) {
      fit(to, 'bins', [innerX0, -carcassBack, bottomH + tb], 'drawers',
        of => of.kind('bins').shape(width, depth));
    }
    if (hasTag(item, 'inner')) {
      const innerSystem = requiredProduct(context, 'innerDrawer').kind('drawerSystem');
      const h = bottomH + system.innerLift(innerSystem);
      const inner = draft('innerDrawer', 'Inner drawer', 'drawer',
        boxOf([innerX0, innerX0 + width], fromWall(carcassBack, carcassFront), [h, item.h[1]]));
      slides(inner, innerSystem.extension, 'drawer', 'innerDrawer');
      drawerOf(inner, 'innerDrawer', innerSystem, h);
      to.children.push(inner);
    }
  };

  /* ---- what runs along the group ---- */

  /** a strip's back strips at the carcasses' backs, cut as the carcasses beside it (upright) or
      under it (lying) */
  const backStrips = (to: Draft, item: Item): void => {
    const [x0, x1] = item.x;
    const [h0, h1] = item.h;
    const upright = h1 - h0 > x1 - x0;
    const depth = settings.strip?.depth ?? 0;
    const beside = upright ? G.carcasses.filter(c => (c.x[0] === x1 || c.x[1] === x0)
      && c.h[0] < h1 && c.h[1] > h0) : [];
    const under = upright ? []
      : G.carcasses.filter(c => c.h[1] === h0 && c.x[0] < x1 && c.x[1] > x0)
      .sort((a, b) => a.x[0] - b.x[0]);
    let spans: Range[] = upright ? [[h0, h1]] : [[x0, x1]];
    if (under.length) spans = under.map(c => [Math.max(x0, c.x[0]), Math.min(x1, c.x[1])]);
    if (beside.length) {
      const stacked = beside.filter(c => beside.some(u => u.h[0] === c.h[1] && u.x[0] === c.x[0]));
      const joints = [...new Set(stacked.map(c => c.h[1]))].sort((a, b) => a - b);
      const ends = [Math.max(h0, Math.min(...beside.map(c => c.h[0]))), ...joints,
        Math.min(h1, Math.max(...beside.map(c => c.h[1])))];
      spans = ends.slice(0, -1).map((a, k): Range => [a, itemAt(ends, k + 1)]);
      if (!G.island) counts.wallBrackets += spans.length - 1;
      const length = (carcasses: readonly CarcassWork[]): number =>
        carcasses.reduce((sum, c) => sum + Math.min(c.h[1], h1) - Math.max(c.h[0], h0), 0);
      const left = beside.filter(c => c.x[1] === x0);
      const right = beside.filter(c => c.x[0] === x1);
      counts.screwed += length(left.length ? left : right);
      if (left.length) counts.fromInside += length(right);
    }
    for (const [s0, s1] of spans) {
      const box = upright ? boxOf([x0, x1], fromWall(carcassBack, carcassBack + depth), [s0, s1])
        : boxOf([s0, s1], fromWall(carcassBack, carcassBack + depth), [h0, h1]);
      board(to, 'carcass', box, 'boards', {
        kind: 'backStrip', name: `Back strip ${depth}`, column: item.column,
        ...(upright ? { size: [depth, s1 - s0] } : {})
      });
    }
  };

  /** a front panel's edges the room sees: where a front beside it opens */
  const seenSides = (item: Item): Side[] => {
    const over = (a: Range, b: Range): boolean => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0;
    const by: { readonly [side in Side]: (other: Item) => boolean } = {
      top: other => other.h[0] === item.h[1] && over(other.x, item.x),
      bottom: other => other.h[1] === item.h[0] && over(other.x, item.x),
      left: other => other.x[1] === item.x[0] && over(other.h, item.h),
      right: other => other.x[0] === item.x[1] && over(other.h, item.h)
    };
    return SIDES.filter(side => G.items.some(other => FRONT_TYPES.includes(other.type)
      && openingOf(other) !== 'fixed' && by[side](other)));
  };

  /** a front panel's piece: banded where it is seen, a lacquered one lacquered there */
  /** a front panel: its board, one piece */
  const frontPanel = (to: Draft, item: Item): void => {
    const { box } = to;
    const sides = seenSides(item);
    const made = piece('frontPanel', box, {
      kind: 'frontPanel', name: `Front panel ${boards.thickness('frontPanel')}`, item, edges: sides
    });
    if (boards.lacquered('frontPanel')) {
      const n = (runs: 0 | 1): number => made.edges.filter(edge => edge.along === runs).length;
      lacquer(made, made.size[0] >= made.size[1] ? { long: n(0), short: n(1) }
        : { long: n(1), short: n(0) }, sides);
    }
    to.bodies.push({ form: 'board', box, board: boards.key('frontPanel'),
      layer: to.layer ?? LAYER.frontPanel ?? 'boards', piece: made });
  };

  const alongs: Draft[] = [];
  const topItem = G.items.find(item => item.type === 'worktop');
  const worktopSettings = settings.worktop;
  if (topItem && worktopSettings) {
    const use = G.island ? 'islandWorktop' : 'worktop';
    const reach = frontFace + worktopSettings.overhang;
    G.worktop = { fromWall: [0, reach], h: topItem.h, use };
    const has = boards.depth(use);
    if (reach > has) warn(`G${G.group}`, `The worktop is ${reach} deep, its board `
      + `${boards.key(use)} ${has}.`);
  }
  const worktop = G.worktop;

  /** the cut-outs in the worktop: for the sink and the hob of a base carcass, centred on it */
  const cutouts: {
    purpose: 'sink' | 'hob'; carcass: CarcassWork; x: Range; fromWall: Range
  }[] = [];
  if (worktop) {
    for (const carcass of G.carcasses.filter(each => each.base)) {
      for (const purpose of WORKTOP_CUTOUTS.filter(flag => carcass.flags.includes(flag))) {
        const at = settings.cutouts?.[purpose];
        const of = productOfRole(context, purpose);
        const middle = (carcass.x[0] + carcass.x[1]) / 2;
        if (!at || !of) {
          warn(carcass.name, `No ${purpose} (settings.appliances.${purpose}) or no `
            + `settings.cutouts.${purpose}.fromBack.`);
          continue;
        }
        const cut = purpose === 'sink' ? of.kind('sink').cutout : of.kind('hob').cutout;
        const back = worktop.fromWall[0] + at.fromBack;
        cutouts.push({
          purpose, carcass, x: [middle - cut.width / 2, middle + cut.width / 2],
          fromWall: [back, back + cut.depth]
        });
      }
    }
  }

  /** a worktop: one board, its cut-outs through it */
  const worktopBoard = (to: Draft, use: Use, made: PieceWork): void => {
    const { x: [x0, x1], h } = to.box;
    to.bodies.push({ form: 'board', box: to.box, board: boards.key(use),
      layer: to.layer ?? LAYER[use] ?? 'boards', grain: 'x', piece: made,
      cutouts: cutouts.filter(cut => cut.x[0] >= x0 && cut.x[1] <= x1).map(cut =>
        boxOf(cut.x, [-cut.fromWall[1], -cut.fromWall[0]], h)) });
  };

  /* a worktop's and an end panel's edges the room sees: the front; an island's back; a
     worktop's end over an end panel, or banded all round; less what its maker finishes */
  const onlySpaces = (a: number, b: number): boolean => G.items.every(item => item.type === 'space'
    || item.x[1] <= a || item.x[0] >= b || (worktop !== undefined && topItem !== undefined
      && item.h[0] >= topItem.h[0]));
  const endPanels = G.items.filter(item => item.type === 'endPanel');
  const endPanelAt: { readonly [end in 'left' | 'right']: (item: Item) => boolean } = {
    left: item => endPanels.some(panel => panel.x[0] >= item.x[0]
      && onlySpaces(item.x[0], panel.x[0])),
    right: item => endPanels.some(panel => panel.x[1] <= item.x[1]
      && onlySpaces(panel.x[1], item.x[1]))
  };
  const topPiece = (use: Use, box: Box, item: Item): PieceWork => {
    const end = item.type === 'endPanel';
    const seen: FinishedSide[] = ['front'];
    if (G.island || (!end && hasTag(item, 'banded'))) seen.push('back');
    if (!end) seen.push(...ENDS.filter(side => endPanelAt[side](item) || hasTag(item, 'banded')));
    const factory = boards.factoryEdges(use);
    const made = piece(use, box, {
      kind: end ? 'endPanel' : 'worktop', name: end ? 'End panel' : 'Worktop', item,
      edges: seen.filter(side => !factory.includes(side))
    });
    made.factoryEdges = seen.filter(side => factory.includes(side));
    return made;
  };
  const topPieces: PieceWork[] = [];
  for (const item of G.items) {
    const [x0, x1] = item.x;
    const [h0, h1] = item.h;
    const width = x1 - x0;
    const height = h1 - h0;
    if (item.type === 'worktop' && worktop) {
      const use = worktop.use;
      const node = draft('worktop', 'Worktop', 'worktop',
        boxOf(item.x, fromWall(worktop.fromWall[0], worktop.fromWall[1]), item.h), item);
      const made = topPiece(use, node.box, item);
      worktopBoard(node, use, made);
      made.holesFrom = { x: 'left', y: 'back' };
      for (const cut of cutouts.filter(each => each.x[0] >= x0 && each.x[1] <= x1)) {
        made.cutouts.push({
          purpose: cut.purpose, round: false,
            on: [tenth(cut.x[0] - x0), tenth(cut.fromWall[0] - worktop.fromWall[0])],
          size: [tenth(cut.x[1] - cut.x[0]), tenth(cut.fromWall[1] - cut.fromWall[0])]
        });
      }
      topPieces.push(made);
      alongs.push(node);
    } else if (item.type === 'endPanel') {
      if (!worktop || !worktopSettings) {
        warn(`G${G.group}`, 'An end panel with no worktop on it.', item.index);
        continue;
      }
      const y0 = worktop.fromWall[0] + (G.island ? worktopSettings.endPanelOverhang : 0);
      const y1 = worktop.fromWall[1] - worktopSettings.endPanelOverhang;
      const use: Use = G.island ? 'islandEndPanel' : 'endPanel';
      const node = draft('endPanel', 'End panel', 'endPanel',
        boxOf(item.x, fromWall(y0, y1), item.h), item);
      whole(node, use);
      const made = topPiece(use, node.box, item);
      for (const body of node.bodies) {
        if (body.form === 'board') { body.piece = made; body.grain = 'h'; }
      }
      alongs.push(node);
    } else if (item.type === 'wallPanel') {
      const covered = G.items.some(other => other !== item && other.type !== 'space'
        && other.h[0] === h1 && other.x[0] < x1 && other.x[1] > x0);
      const thickness = boards.thickness('wallPanel');
      const node = draft('wallPanel', 'Wall panel', 'wallPanel',
        boxOf(item.x, fromWall(0, thickness), item.h), item);
      whole(node, 'wallPanel', {
        kind: 'wallPanel', name: `Wall panel ${thickness}`, item, edges: covered ? [] : ['top']
      });
      alongs.push(node);
    } else if (item.type === 'plasterboard') {
      const P = settings.plasterboard;
      if (P === undefined) throw new Error('cabinets: settings.plasterboard: none');
      const node = draft('plasterboard', 'Plasterboard casing', 'plasterboard',
        boxOf(item.x, fromWall(0, P.depth), item.h), item);
      node.bodies.push({ form: 'box', box: node.box, material: 'plasterWhite',
        layer: 'plasterboard' });
      const long = Math.max(width, height);
      const short = Math.min(width, height);
      piece(undefined, node.box,
        { kind: 'plasterboard', name: 'Plasterboard - face', item, size: [short, long] });
      piece(undefined, node.box,
        { kind: 'plasterboard', name: 'Plasterboard - side', item, size: [P.depth, long] });
      counts.udProfileLength += 2 * long;
      counts.cdProfileLength += long + (Math.ceil(long / P.studSpacing) + 1) * (P.depth + short);
      counts.plasterEdgeLength += long;
      alongs.push(node);
    } else if (item.type === 'strip') {
      const depth = settings.strip?.depth ?? 0;
      const upright = height > width;
      const node = draft('strip', upright ? 'Front strip' : 'Horizontal front strip', 'strip',
        boxOf(item.x, fromWall(frontFace - depth, frontFace), item.h), item);
      const made = whole(node, 'strip', {
        kind: 'strip', item,
        name: `${upright ? 'Front strip' : 'Horizontal front strip'} ${boards.thickness('strip')} `
          + `on edge (depth ${depth})`
      });
      if (made && boards.lacquered('strip')) lacquer(made, LACQUERED.strip, ['front']);
      if (item.carcass === undefined) backStrips(node, item);
      alongs.push(node);
    } else if (item.type === 'plinth') {
      const node = draft('plinth', 'Plinth', 'plinth',
        boxOf(item.x, fromWall(plinthFace - boards.thickness('plinth'), plinthFace), item.h), item);
      const made = whole(node, 'plinth', { kind: 'plinth', name: 'Plinth', item });
      if (made && boards.lacquered('plinth')) lacquer(made, LACQUERED.plinth, []);
      alongs.push(node);
    } else if (item.type === 'frontPanel' && item.carcass === undefined) {
      const node = draft('frontPanel', 'Front panel', 'frontPanel',
        boxOf(item.x, fromWall(frontFace - boards.thickness('frontPanel'), frontFace), item.h),
          item);
      frontPanel(node, item);
      alongs.push(node);
    }
  }
  /* an island's back panel: between its end panels (none at an end: its end column is the
     panel's), from the floor to the carcasses' tops */
  if (G.island && G.carcasses.length) {
    const tops = Math.max(...G.carcasses.map(c => c.h[1]));
    const first = Math.min(...G.carcasses.map(c => c.x[0]));
    const last = Math.max(...G.carcasses.map(c => c.x[1]));
    const left = endPanels.filter(panel => panel.x[1] <= first);
    const right = endPanels.filter(panel => panel.x[0] >= last);
    const x0 = left.length ? Math.max(...left.map(panel => panel.x[1])) : itemAt(G.columnX, 1);
    const x1 = right.length ? Math.min(...right.map(panel => panel.x[0]))
      : itemAt(G.columnX, G.columnX.length - 2);
    const thickness = boards.thickness('frontPanel');
    const node = draft('islandBackPanel', 'Island back panel', 'islandBackPanel',
      boxOf([x0, x1], fromWall(carcassBack - thickness, carcassBack), [0, tops]));
    whole(node, 'frontPanel', { kind: 'islandBackPanel', name: `Island back panel ${thickness}` });
    alongs.push(node);
  }

  /* ---- the carcasses, their modules, their appliances; a dishwasher's bay ---- */

  const covers = (item: Item, carcass: CarcassWork): boolean =>
    item.column <= carcass.column
    && item.column + item.span - 1 >= carcass.column + carcass.span - 1;
  const units: Draft[] = [];
  const feetOf = (role: ApplianceRole): number => settings.appliances[role]?.feetHeight ?? 0;
  const heightsAt = (heights: ApplianceHeights, at: number): ApplianceHeights => ({
    ...(heights.feetHeight !== undefined ? { feetHeight: heights.feetHeight } : {}),
    body: [heights.body[0] + at, heights.body[1] + at],
    ...(heights.fascia ? { fascia: [heights.fascia[0] + at, heights.fascia[1] + at] } : {}),
    ...(heights.door ? { door: [heights.door[0] + at, heights.door[1] + at] } : {})
  });
  for (const carcass of G.carcasses) {
    const node = draft(carcass.name, `Carcass ${carcass.name}`, 'carcass',
      boxOf(carcass.x, fromWall(carcassBack, carcassFront), carcass.h));
    const carcassMade = carcassBoards(carcass);
    const middle = (carcass.x[0] + carcass.x[1]) / 2;
    node.bodies.push(...carcassMade.bodies);
    for (const member of carcass.members) {
      member.clear = carcassMade.clearAround(member.h[0], member.h[1]);
    }
    /* shelf pins under the adjustable shelves, at the front and the back of both sides */
    const pins = settings.shelf.pins;
    for (const shelf of carcassMade.adjustable) {
      const sides: readonly (readonly [Hand, number])[] =
        [['left', carcass.x[0] + t], ['right', carcass.x[1] - t]];
      for (const [hand, side] of sides) {
        for (const y of [carcassBack + pins.fromBack, carcassFront - pins.fromFront]) {
          fit(node, 'shelfPin', [side, -y, shelf.h[0]], 'shelves',
            of => of.kind('shelfPin').shape(hand));
        }
      }
    }
    /* the pull-out shelf's runners, between it and the side or the spacer */
    const pullOut = carcassMade.pullOut;
    if (pullOut) {
      const [x0, x1] = pullOut.x;
      const h0 = pullOut.h[0];
      const spacer = carcassMade.bodies.find(body => body.layer === 'boards' && body.box.h[0] < h0
        && body.box.h[1] > h0 && body.box.x[1] - body.box.x[0] === t
        && body.box.x[0] > carcass.x[0] + t / 2 && body.box.x[1] < carcass.x[1] - t / 2);
      const left = spacer && spacer.box.x[1] <= x0 ? spacer.box.x[1] : carcass.x[0] + t;
      const right = spacer && spacer.box.x[0] >= x1 ? spacer.box.x[0] : carcass.x[1] - t;
      fit(node, 'pullOut', [x0, -carcassFront, h0], 'hardware',
        of => of.kind('pullOutRunners').shape(x1 - x0, x0 - left, right - x1));
    }
    for (const member of carcass.members) {
      if (BOX_TYPES.includes(member.type)) {
        const name = member.type.charAt(0).toUpperCase() + member.type.slice(1);
        const module = draft(member.type, name, 'module',
          boxOf(member.x, fromWall(carcassBack, carcassFront), member.h), member);
        front(module, member, carcass);
        inside(carcass, member, module, node, carcassMade);
        /* a pull-out shelf: the shelf and the machine on it slide out together, after the door */
        const role = PULL_OUT.find(tag => hasTag(member, tag));
        if (role && pullOut) {
          const P = settings.pullOutShelf;
          const at = node.bodies.findIndex(body => body.box === pullOut);
          const shelf = draft('pullOut', 'Pull-out shelf', 'drawer', boxOf(pullOut.x, pullOut.y,
            [pullOut.h[0], Math.min(pullOut.h[1] + (P?.machineHeight ?? 0), member.h[1])]));
          slides(shelf, requiredProduct(context, 'pullOut').kind('pullOutRunners').extension,
            'door');
          if (at >= 0) shelf.bodies.push(...node.bodies.splice(at, 1));
          if (settings.appliances[role]) {
            shelf.children.push(appliance(role,
              [(pullOut.x[0] + pullOut.x[1]) / 2, pullOut.y[0] + MACHINE_SETBACK,
              pullOut.h[1]], role, of => of.kind('standing').shape()));
          }
          module.children.push(shelf);
        }
        /* an oven, a microwave: on the board under it (on its feet) */
        if ((member.type === 'oven' || member.type === 'microwave')
          && settings.appliances[member.type]) {
          const role = member.type;
          const feet = feetOf(role);
          const floor = clearOf(member).bottom;
          module.children.push(appliance(role,
            [(member.x[0] + member.x[1]) / 2, -carcassFront, floor],
            role, of => of.kind('builtIn').shape(feet)));
          const heights = requiredProduct(context, role).kind('appliance').heights(feet);
          member.appliance = heightsAt(heights, floor);
        }
        node.children.push(module);
      } else if (member.type === 'frontPanel') {
        const panel = draft('frontPanel', 'Front panel', 'frontPanel',
          boxOf(member.x, fromWall(carcassFront, panelFace), member.h), member);
        frontPanel(panel, member);
        node.children.push(panel);
      }
    }
    /* a fridge-freezer on the bottom board, its doors carried by the fronts */
    if (carcass.flags.includes('fridge') && settings.appliances.fridgeFreezer) {
      const door = carcass.boxes.find(item => hasTag(item, 'fridge', 'freezer'));
      const hand: Hand = door?.hinge === 'left' ? 'left' : 'right';
      const floor = carcass.h[0] + t;
      node.children.push(appliance('fridgeFreezer', [middle, -carcassFront, floor], 'fridge',
        of => of.kind('fridgeFreezer').shape(hand)));
      const fridge = requiredProduct(context, 'fridgeFreezer').kind('appliance');
      const heights = heightsAt(fridge.heights(0), floor);
      for (const item of carcass.boxes.filter(each => hasTag(each, 'fridge', 'freezer'))) {
        item.appliance = heights;
      }
    }
    /* the sink and the hob in their cut-outs; the tap behind the sink, the trap under it */
    for (const cut of cutouts.filter(each => each.carcass === carcass)) {
      if (!worktop) break;
      const x = (cut.x[0] + cut.x[1]) / 2;
      const y = (cut.fromWall[0] + cut.fromWall[1]) / 2;
      const top = worktop.h[1];
      node.children.push(appliance(cut.purpose, [x, -y, top], cut.purpose,
        of => (cut.purpose === 'sink' ? of.kind('sink').shape() : of.kind('hob').shape())));
      if (cut.purpose !== 'sink') continue;
      const tapFromBack = settings.installation?.sink?.tapFromBack ?? 0;
      node.children.push(appliance('sinkTap', [x, -(worktop.fromWall[0] + tapFromBack), top],
        'sink',
        of => of.kind('standing').shape()));
      const trap = requiredProduct(context, 'trap').kind('trap');
      const layout = trap.layout(y);
      const drain = requiredProduct(context, 'sink').kind('sink').drain;
      if (!layout) warn(carcass.name, `The sink's drain is ${y} from the wall: too near for `
        + `the trap.`);
      else {
        node.children.push(appliance('trap', [x + drain[0], -y + drain[1], top + drain[2]], 'trap',
          of => of.kind('trap').shape(layout)));
      }
    }
    /* a basin on the top over it, its tap over its tap's hole; its holes through the top */
    const basinCut = carcass.flags.includes('basin') && carcass.base ? settings.cutouts?.basin
      : undefined;
    const basinProduct = productOfRole(context, 'basin');
    if (basinCut && basinProduct && worktop) {
      const basin = basinProduct.kind('basin');
      const at: Vec3 = [middle, -(worktop.fromWall[0] + basinCut.fromBack), worktop.h[1]];
      node.children.push(appliance('basin', at, 'basin', of => of.kind('basin').shape()));
      const top = topPieces.find(each => each.box.x[0] <= middle && each.box.x[1] >= middle);
      if (!top) warn(carcass.name, `No top over it for the basin's holes.`);
      else {
        for (const hole of basin.holes.filter(each => each.diameter)) {
          top.cutouts.push({
            purpose: 'basin', round: true, on: [tenth(middle + hole.along - top.box.x[0]),
              tenth(basinCut.fromBack + hole.fromBack)], size: [hole.diameter, hole.diameter]
          });
          top.holesFrom = { x: 'left', y: 'back' };
        }
      }
      const tap = basin.hole('tap');
      if (settings.appliances.basinTap && tap) {
        node.children.push(appliance('basinTap', [at[0] + tap[0], at[1] + tap[1], at[2] + tap[2]],
          'basin',
          of => of.kind('standing').shape()));
      }
    }
    /* legs under a carcass on the plinth; a grille in the plinth before it */
    const legAt = settings.hardwareLayout?.leg;
    if (carcass.floor && carcass.legs && settings.hardware.leg && legAt) {
      for (const x of [carcass.x[0] + legAt.fromSide, carcass.x[1] - legAt.fromSide]) {
        for (const y of [carcassBack + legAt.fromBack, carcassFront - legAt.fromFront]) {
          fit(node, 'leg', [x, -y, 0], 'legs', of => of.kind('leg').shape(carcass.h[0]));
        }
      }
    }
    const grilleAt = settings.hardwareLayout?.plinthGrille;
    if (carcass.grille && settings.hardware.plinthGrille && grilleAt) {
      fit(node, 'plinthGrille', [middle, -plinthFace, grilleAt.fromFloor], 'plinth',
        of => of.kind('plinthGrille').shape(carcass.x[1] - carcass.x[0] - 2 * GRILLE_FROM_SIDE));
    }
    /* measured from what lies on the zero over its columns: the worktop, else the plasterboard */
    const parent = alongs.find(each => each.kind === 'worktop' && each.item
      && covers(each.item, carcass))
      ?? alongs.find(each => each.kind === 'plasterboard' && each.item
        && covers(each.item, carcass));
    (parent ? parent.children : units).push(node);
  }
  for (const item of G.items.filter(each => hasTag(each, 'dishwasher'))) {
    const bay = draft('dishwasher', 'Dishwasher bay', 'bay',
      boxOf(item.x, fromWall(carcassBack, frontFace), item.h), item);
    front(bay, item);
    if (settings.appliances.dishwasher) {
      const feet = feetOf('dishwasher');
      const machine = appliance('dishwasher', [(item.x[0] + item.x[1]) / 2, -carcassFront, feet],
        'dishwasher',
        of => of.kind('standing').shape());
      const heights = requiredProduct(context, 'dishwasher').kind('appliance').heights(feet);
      item.appliance = heightsAt(heights, feet);
      if (worktop && topItem && machine.box.h[1] !== topItem.h[0]) {
        warn(placeOf(item), `The dishwasher on its feet is ${machine.box.h[1]}, the worktop's `
          + `underside ${topItem.h[0]}.`,
          item.index);
      }
      bay.children.push(machine);
    }
    units.push(bay);
  }
  /* the hood over the hob, on the wall; its chimney up to the ceiling */
  const hob = cutouts.find(cut => cut.purpose === 'hob');
  const hoodAt = settings.installation?.hood;
  if (hob && settings.appliances.hood && hoodAt && worktop) {
    const below = hoodAt.bottomHeight - worktop.h[1];
    const toCeiling = context.ceilingHeight - hoodAt.bottomHeight;
    units.push(appliance('hood', [(hob.x[0] + hob.x[1]) / 2, 0, hoodAt.bottomHeight], 'hood',
      of => of.kind('hood').shape(below, toCeiling)));
  }

  /* ---- the group's tree ---- */

  const children = [...alongs, ...units.sort((a, b) => a.box.x[0] - b.box.x[0])];
  const all = (drafts: readonly Draft[]): Draft[] =>
    drafts.flatMap(each => [each, ...all(each.children)]);
  const every = all(children);
  const group: Draft = {
    id: `g${G.group}`, name: `G${G.group}${G.name ? ` · ${G.name}` : ''}`, kind: 'group',
    box: boxOf([0, G.length], [Math.min(-1, ...every.map(each => each.box.y[0])), 0],
      [0, Math.max(1, ...every.map(each => each.box.h[1]))]),
    children, bodies: [], movers: [], holes: []
  };
  named([group]);
  /* each fitting's holes in the piece they go into (half a mm in along the hole) */
  for (const each of every) {
    for (const hole of each.holes) {
      const q = [0, 1, 2].map(k => itemAt(hole.at, k) + 0.5 * itemAt(hole.axis, k));
      const axis = hole.axis.findIndex(v => v !== 0);
      const hits = pieces.filter(made => AXES.every(k => {
        const range = along(made.box, k);
        const value = itemAt(q, k);
        return value > range[0] && value < range[1];
      }));
      const into = hits.find(made => boardSizes(made.box).thin === axis) ?? hits[0];
      if (into) holeIn(into, hole);
    }
  }
  for (const { where, text } of holeIssues(pieces)) warn(where, text);
  /** a board as its kind draws it, in its node's axes */
  const draw = (board: string, box: Box, finished: readonly Vec3[] | undefined,
    grain: 'x' | 'h' | undefined, cutouts: readonly Box[]): readonly SolidPart[] =>
    context.catalog.product(board).kind('board').solids(box, finished, grain, cutouts);
  return { node: nodeOf(group, [0, 0, 0], draw), pieces, fronts, counts };
}

/** ids unique among siblings: the kind, numbered when more */
function named(list: readonly Draft[]): void {
  const count = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const each of list) count.set(each.id, (count.get(each.id) ?? 0) + 1);
  for (const each of list) {
    if ((count.get(each.id) ?? 0) > 1) {
      const n = (seen.get(each.id) ?? 0) + 1;
      seen.set(each.id, n);
      each.id = `${each.id}_${n}`;
    }
  }
  for (const each of list) named(each.children);
}

/* ================= THE MODEL: DRAFTS AS NODES ================= */

/** a draft as a node: its zero (its left, its back, its bottom) from its parent's; its extent and
    its bodies from its zero */
function nodeOf(each: Draft, parent: Vec3, draw: (board: string, box: Box,
  finished: readonly Vec3[] | undefined, grain: 'x' | 'h' | undefined,
  cutouts: readonly Box[]) => readonly SolidPart[]): TreeNode<CabinetNode> {
  const zero: Vec3 = [each.box.x[0], each.box.y[1], each.box.h[0]];
  const own = (box: Box): Box => boxOf([box.x[0] - zero[0], box.x[1] - zero[0]],
    [box.y[0] - zero[1], box.y[1] - zero[1]], [box.h[0] - zero[2], box.h[1] - zero[2]]);
  const parts: (BoardPart | Part)[] = each.bodies.map(body => {
    if (body.form === 'box') {
      return { form: 'box', box: own(body.box), material: body.material, layer: body.layer };
    }
    const box = own(body.box);
    const finished = body.piece ? finishedOf(body.box, body.piece) : undefined;
    return {
      form: 'board', ...(body.piece ? { name: body.piece.name } : {}), box,
      board: body.board, layer: body.layer, ...(body.grain ? { grain: body.grain } : {}),
      ...(finished ? { finished } : {}),
      solids: draw(body.board, box, finished, body.grain, (body.cutouts ?? []).map(own))
    };
  });
  const data: CabinetNode = {
    kind: each.kind, name: each.name, ...(each.layer ? { layer: each.layer } : {}), parts,
    ...(each.product ? { product: each.product } : {}),
      ...(each.shape ? { shape: each.shape } : {}),
    movers: each.movers, ...(each.moves ? { moves: each.moves } : {})
  };
  return {
    id: each.id, offset: [zero[0] - parent[0], zero[1] - parent[1], zero[2] - parent[2]], turn: 0,
    extent: own(each.box), data, children: each.children.map(child =>
      nodeOf(child, zero, draw))
  };
}

/* ================= WHAT LEAVES THE BUILD ================= */

function placedOf(item: Item): Placement {
  return {
    index: item.index, group: item.group, column: item.column, span: item.span, type: item.type,
    tags: item.tags, x: item.x, h: item.h, ...(item.carcass ? { carcass: item.carcass } : {}),
    ...(item.handle ? { handle: item.handle } : {}), ...(item.hinge ? { hinge: item.hinge } : {}),
    ...(item.gaps ? { gaps: item.gaps } : {}), ...(item.note ? { note: item.note } : {}),
    ...(item.clear ? { clear: item.clear } : {}),
      ...(item.appliance ? { appliance: item.appliance } : {})
  };
}

/** what the cabinets hold, counted */
function countsOf(groups: readonly GroupWork[], pieces: readonly PieceWork[],
  fronts: readonly FrontWork[], partial: readonly GroupCounts[]): Counts {
  const items = groups.flatMap(group => group.items);
  const carcasses = groups.flatMap(group => group.carcasses);
  const n = (kind: PieceKind): number => pieces.filter(each => each.kind === kind).length;
  const sum = (of: (each: FrontWork) => number): number =>
    fronts.reduce((total, each) => total + of(each), 0);
  const system = (role: FrontDrawer['system']): number =>
    sum(each => (each.drawer?.system === role ? 1 : 0));
  const total = (of: (each: GroupCounts) => number): number =>
    partial.reduce((all, each) => all + of(each), 0);
  const placed: Tally<HardwareRole | ApplianceRole> = {};
  for (const each of partial) {
    for (const role of [...HARDWARE_ROLES, ...APPLIANCE_ROLES]) {
      const count = each.placed[role];
      if (count) placed[role] = (placed[role] ?? 0) + count;
    }
  }
  const types: Tally<ComponentType> = {};
  const tags: Tally<Tag> = {};
  for (const item of items) {
    types[item.type] = (types[item.type] ?? 0) + 1;
    for (const tag of item.tags) tags[tag] = (tags[tag] ?? 0) + 1;
  }
  return {
    carcasses: carcasses.length, hungCarcasses: carcasses.filter(each => each.hung).length,
    drawers: { drawer: system('drawer'), drawerM: system('drawerM'), board: system('board') },
    innerDrawers: sum(each => (each.drawer?.inner ? 1 : 0)),
    doorDrawers: sum(each => each.doorDrawers?.count ?? 0),
    adjustableShelves: n('adjustableShelf'), pullOutShelves: n('pullOutShelf'),
    shelfPins: placed.shelfPin ?? 0, wallBrackets: total(each => each.wallBrackets),
    jointLength: { screwed: total(each => each.screwed),
      fromInside: total(each => each.fromInside) },
    udProfileLength: total(each => each.udProfileLength),
    cdProfileLength: total(each => each.cdProfileLength),
    plasterEdgeLength: total(each => each.plasterEdgeLength), placed, types, tags
  };
}

function assemble(design: CabinetsFile, catalog: Catalog, ceilingHeight: number): Cabinets {
  const stop = stops(design, catalog);
  if (stop.length) throw new Error(`cabinets:${listed(stop)}`);
  const issues: Issue[] = [];
  const warn: Warn = (where, text, index, skipped = false) => {
    issues.push({ ...(index !== undefined ? { index } : {}), ...(where ? { where } : {}), text,
      skipped });
  };
  const boards = boardsOf(design, catalog);
  const frontThickness = design.materials.cabinet !== undefined ? boards.thickness('cabinet')
    : design.materials.drawer !== undefined ? boards.thickness('drawer') : 0;
  const items = itemsOf(design, warn);
  const groups = layoutOf(design, items, boards, warn);
  const context: Context = {
    design, settings: design.settings, boards, catalog, frontThickness, ceilingHeight
  };
  const assembled = groups.map(group => assembleGroup(group, context, warn));
  const pieceWorks = assembled.flatMap(each => each.pieces);
  const frontWorks = assembled.flatMap(each => each.fronts);
  /* each item as it leaves: one Placement, the same wherever it is named */
  const placedBy = new Map<Item, Placement>();
  const placed = (item: Item): Placement => {
    const known = placedBy.get(item);
    if (known) return known;
    const made = placedOf(item);
    placedBy.set(item, made);
    return made;
  };
  const carcassOf = (carcass: CarcassWork): Carcass => ({
    name: carcass.name, group: carcass.group, column: carcass.column, span: carcass.span,
    x: carcass.x, h: carcass.h, kind: carcass.kind, onPlinth: carcass.floor, hung: carcass.hung,
    flags: carcass.flags, modules: carcass.boxes.map(placed), members: carcass.members.map(placed),
    grille: carcass.grille
  });
  const layoutGroups: GroupLayout[] = groups.map(group => ({
    group: group.group, name: group.name,
    columns: group.widths.map((_, i): Range => [itemAt(group.columnX, i),
      itemAt(group.columnX, i + 1)]),
    island: group.island, depths: group.depths, components: group.items.map(placed),
    carcasses: group.carcasses.map(carcassOf), ...(group.worktop ? { worktop: group.worktop } : {})
  }));
  const pieces: Piece[] = pieceWorks.map(each => ({
    kind: each.kind, name: each.name, ...(each.use ? { use: each.use } : {}),
    ...(each.board ? { board: each.board } : {}), size: each.size, box: each.box, group: each.group,
    ...(each.carcass ? { carcass: each.carcass } : {}), place: each.place,
    ...(each.component ? { component: placed(each.component) } : {}), edges: each.edges,
    ...(each.lacquer ? { lacquer: each.lacquer } : {}), factoryEdges: each.factoryEdges,
    ...(each.hand ? { hand: each.hand } : {}), holes: each.holes,
    ...(each.holesFrom ? { holesFrom: each.holesFrom } : {}), cutouts: each.cutouts,
      inner: each.inner
  }));
  const fronts: Front[] = frontWorks.map(each => ({
    component: placed(each.component), group: each.group,
    ...(each.carcass ? { carcass: each.carcass } : {}), x: each.x, h: each.h, opening: each.opening,
    ...(each.hand ? { hand: each.hand } : {}), hinges: each.hinges,
    bumpers: each.bumpers, ...(each.drawer ? { drawer: each.drawer } : {}),
    ...(each.doorDrawers ? { doorDrawers: each.doorDrawers } : {})
  }));
  return {
    layout: { groups: layoutGroups },
    model: assembled.map(each => each.node),
    making: { pieces, fronts,
      counts: countsOf(groups, pieceWorks, frontWorks, assembled.map(each => each.counts)) },
    issues
  };
}

/* ================= THE CHECK ================= */

function check(rooms: readonly { readonly id: string; readonly issues: readonly Issue[] }[]):
  Check {
  return { name: 'Cabinets: what is wrong in their files', about: 'A fault in a component of'
    + ' a cabinets file: built without it (skipped) or as it could be.',
  items: rooms.flatMap(({ id, issues }) => issues.map(issue =>
    `${id}: ${issue.where ? `${issue.where}: ` : ''}${issue.text}`
      + `${issue.skipped ? ' (skipped)' : ''}`)) };
}

export const cabinets: CabinetsModule = {
  vocabulary, read, stringify, assemble, placeLabel, check
};
