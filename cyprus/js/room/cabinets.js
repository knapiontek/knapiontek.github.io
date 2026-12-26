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
import { json } from '../core/json.js';
/* ================= THE VOCABULARY ================= */
const FORMAT = 'cabinets';
const VERSION = 2;
const TYPES = [
    'space', 'plasterboard', 'plinth', 'worktop', 'endPanel', 'wallPanel', 'frontPanel', 'strip',
    'cabinet', 'drawer', 'oven', 'microwave'
];
/** a tag: the types it is for */
const TAGS = {
    dummy: ['drawer'], hob: ['cabinet', 'drawer'], sink: ['cabinet', 'drawer'],
    basin: ['cabinet', 'drawer'], banded: ['worktop'], bins: ['drawer'], innerDrawer: ['drawer'],
    island: ['worktop'], coffee: ['cabinet'], airfryer: ['cabinet'], doorDrawers: ['cabinet'],
    fridge: ['cabinet'], freezer: ['cabinet'], dishwasher: ['cabinet'], open: ['cabinet', 'drawer']
};
const TAG_NAMES = [
    'dummy', 'hob', 'sink', 'basin', 'banded', 'bins', 'innerDrawer', 'island', 'coffee', 'airfryer',
    'doorDrawers', 'fridge', 'freezer', 'dishwasher', 'open'
];
/** at most one tag of each set */
const EXCLUSIVE_TAGS = [
    ['fridge', 'freezer', 'dishwasher'], ['dummy', 'bins'], ['dummy', 'innerDrawer'],
    ['coffee', 'airfryer', 'doorDrawers'], ['open', 'dummy'],
    ['open', 'fridge', 'freezer', 'dishwasher', 'coffee', 'airfryer', 'doorDrawers']
];
/** a machine on a pull-out shelf behind a door: the tag, the appliance's role */
const PULL_OUT = ['coffee', 'airfryer'];
/** a front: 4 gaps, a handle */
const FRONT_TYPES = ['cabinet', 'drawer'];
/** in a carcass (by its name; a dishwasher none) */
const BOX_TYPES = [...FRONT_TYPES, 'oven', 'microwave'];
const BOARD_TYPES = ['worktop', 'endPanel', 'wallPanel', 'plinth', 'frontPanel', 'strip', 'cabinet', 'drawer'];
const USES = [
    ...BOARD_TYPES, 'islandWorktop', 'islandEndPanel', 'carcass', 'backPanel', 'drawerBox',
    'hobPanel'
];
const DEPTH_USES = ['worktop', 'islandWorktop', 'endPanel', 'islandEndPanel'];
const HARDWARE_ROLES = [
    'shelfPin', 'hinge', 'bumper', 'drawer', 'drawerM', 'innerDrawer', 'runner', 'pullOut', 'bins',
    'handle', 'leg', 'plinthGrille'
];
const APPLIANCE_ROLES = [
    'sink', 'sinkTap', 'trap', 'hob', 'basin', 'basinTap', 'oven', 'microwave', 'fridgeFreezer',
    'dishwasher', 'hood', 'coffee', 'airfryer'
];
/** a carcass's flag: one of its modules has one of the tags */
const CARCASS_FLAGS = [
    ['sink', ['sink']], ['basin', ['basin']], ['hob', ['hob']], ['fridge', ['fridge', 'freezer']],
    ['coffee', ['coffee']], ['airfryer', ['airfryer']], ['doorDrawers', ['doorDrawers']]
];
const SIDES = ['top', 'bottom', 'left', 'right'];
const CUTOUT_PURPOSES = ['sink', 'hob', 'basin'];
/** a worktop's cut-outs, by the appliances in them */
const WORKTOP_CUTOUTS = ['sink', 'hob'];
const FRONT_USES = ['cabinet', 'drawer'];
const ENDS = ['left', 'right'];
const AXES = [0, 1, 2];
const HANDS = ['left', 'right'];
const HINGED = ['door', 'fridge'];
/** what a node is: its layer */
const LAYER = {
    worktop: 'worktop', endPanel: 'endPanels', wallPanel: 'wallPanel', strip: 'strips',
    frontPanel: 'frontPanels', islandBackPanel: 'frontPanels', plinth: 'plinth',
    plasterboard: 'plasterboard', carcass: 'boards'
};
/** a lacquered board is lacquered where the room sees it: a front all round, a strip its front */
const LACQUERED = {
    front: { long: 2, short: 2 }, strip: { long: 1, short: 0 }, plinth: { long: 0, short: 0 }
};
/** boards lying flat in a carcass: no hole may hit one */
const HORIZONTAL = ['bottomBoard', 'topBoard', 'crossRail', 'fixedShelf', 'hobPanel'];
/** what slides out: its top edge seen */
const SLIDING = [
    'drawerBottom', 'drawerBack', 'drawerSide', 'drawerEnd', 'doorDrawerFront', 'doorDrawerBottom',
    'doorDrawerSide', 'doorDrawerBack', 'pullOutShelf'
];
/** the cabinets' own rules of measure, mm: a shaker front framed when its panel inside the
    frame is wider and higher than this, else one board; a machine on a pull-out shelf this far
    behind the shelf's front; a plinth's grille at most so wide that it keeps this far from
    each of its carcass's sides */
const FRAMED_PANEL_LEAST = 20;
const MACHINE_SETBACK = 20;
const GRILLE_FROM_SIDE = 40;
/** the axis a side of a box faces along */
const FACES = { left: 0, right: 0, back: 1, front: 1, bottom: 2, top: 2 };
/** the way a side of a board faces (its front: −y) */
const FACING = {
    left: [-1, 0, 0], right: [1, 0, 0], back: [0, 1, 0], front: [0, -1, 0], bottom: [0, 0, -1],
    top: [0, 0, 1]
};
const vocabulary = { types: TYPES, tags: TAGS, fronts: FRONT_TYPES, handleSides: SIDES, hingeSides: HANDS };
/* ================= SMALL HELPERS ================= */
/** one of these words, if the text is */
function wordOf(words, text) {
    return words.find(word => word === text);
}
/** the item at i, there by the caller's rule */
function itemAt(list, i) {
    const item = list[i];
    if (item === undefined)
        throw new Error(`cabinets: no item ${i}`);
    return item;
}
/** to a tenth of a mm */
const tenth = (value) => Math.round(value * 10) / 10;
/** the y of what lies from … to so far from the wall: before it, at negative y */
const fromWall = (near, far) => [-far, -near];
const boxOf = (x, y, h) => ({ x, y, h });
/** a box's sizes along x, y, h */
const sizesAlong = (box) => [box.x[1] - box.x[0], box.y[1] - box.y[0], box.h[1] - box.h[0]];
/** a box's range along an axis */
const along = (box, axis) => (axis === 0 ? box.x : axis === 1 ? box.y : box.h);
/** a board's sizes: the axis of its thickness (the thinnest), the other two in the order x, y,
    h */
function boardSizes(box) {
    const s = sizesAlong(box);
    const thin = s[0] <= s[1] && s[0] <= s[2] ? 0 : s[1] <= s[2] ? 1 : 2;
    const others = thin === 0 ? [1, 2] : thin === 1 ? [0, 2] : [0, 1];
    const [first, second] = others;
    return { thin, first, second, s };
}
/** a place as written: G1[4], G1[1-3] */
function placeLabel(group, column, span) {
    return `G${group}[${column}${span > 1 ? `-${column + span - 1}` : ''}]`;
}
/** the tags as written, known and not */
function tagsOf(words) {
    const known = [];
    const unknown = [];
    for (const word of words) {
        const tag = wordOf(TAG_NAMES, word);
        if (tag === undefined)
            unknown.push(word);
        else
            known.push(tag);
    }
    return { known, unknown };
}
/** the integers' check: a whole number */
const isWhole = (value) => Number.isInteger(value);
/* ================= THE DESIGN: READ, WRITTEN ================= */
/** a value whose keys are all of these; another throws, saying where */
function knownKeys(value, keys) {
    const others = value.entries().map(([key]) => key).filter(key => !keys.includes(key));
    if (others.length)
        value.fail(`${others.join(', ')}: not known`);
    return value;
}
const numberAt = (value, key) => value.required(key).number();
/** a section of the settings: its keys known */
const sectionOf = (value, key, keys) => knownKeys(value.required(key), keys);
function readChosen(value) {
    knownKeys(value, ['product', 'chosen']);
    const chosen = value.optional('chosen');
    return {
        product: value.required('product').string(),
        ...(chosen ? {
            chosen: Object.fromEntries(chosen.entries().map(([key, text]) => [key, text.string()]))
        } : {})
    };
}
function readAppliance(value) {
    knownKeys(value, ['product', 'chosen', 'feetHeight']);
    const feet = value.optional('feetHeight');
    const chosen = value.optional('chosen');
    return {
        product: value.required('product').string(),
        ...(chosen ? {
            chosen: Object.fromEntries(chosen.entries().map(([key, text]) => [key, text.string()]))
        } : {}),
        ...(feet ? { feetHeight: feet.number() } : {})
    };
}
/** an object keyed by these words; a key not of them throws */
function keyedBy(value, words, read) {
    const out = {};
    for (const [key, entry] of value.entries()) {
        const word = wordOf(words, key);
        if (word === undefined)
            value.fail(`${key}: not known`);
        else
            out[word] = read(entry);
    }
    return out;
}
function readSettings(value) {
    knownKeys(value, [
        'hardware', 'appliances', 'carcass', 'backPanel', 'shelf', 'crossRails', 'drawers', 'worktop',
        'cutouts', 'hardwareLayout', 'plinth', 'pullOutShelf', 'doorDrawers', 'strip', 'plasterboard',
        'installation'
    ]);
    const has = (key) => value.optional(key) !== undefined;
    const carcass = sectionOf(value, 'carcass', ['depth', 'frontGap', 'legHeight', 'backFromWall']);
    const backFromWall = carcass.optional('backFromWall');
    const backPanel = sectionOf(value, 'backPanel', ['inset']);
    const hardware = value.optional('hardware');
    const appliances = value.optional('appliances');
    const cutouts = value.optional('cutouts');
    return {
        hardware: hardware ? keyedBy(hardware, HARDWARE_ROLES, readChosen) : {},
        appliances: appliances ? keyedBy(appliances, APPLIANCE_ROLES, readAppliance) : {},
        carcass: {
            depth: numberAt(carcass, 'depth'), frontGap: numberAt(carcass, 'frontGap'),
            legHeight: numberAt(carcass, 'legHeight'),
            ...(backFromWall ? { backFromWall: backFromWall.number() } : {})
        },
        backPanel: { inset: numberAt(backPanel, 'inset') },
        shelf: readShelf(value),
        ...(has('crossRails') ? { crossRails: readCrossRails(value) } : {}),
        ...(has('drawers') ? { drawers: readDrawers(value) } : {}),
        ...(has('worktop') ? { worktop: readWorktop(value) } : {}),
        ...(cutouts ? {
            cutouts: keyedBy(cutouts, CUTOUT_PURPOSES, entry => ({ fromBack: numberAt(knownKeys(entry, ['fromBack']), 'fromBack') }))
        } : {}),
        ...(has('hardwareLayout') ? { hardwareLayout: readHardwareLayout(value) } : {}),
        ...(has('plinth') ? {
            plinth: { setback: numberAt(sectionOf(value, 'plinth', ['setback']), 'setback') }
        } : {}),
        ...(has('pullOutShelf') ? { pullOutShelf: readPullOutShelf(value) } : {}),
        ...(has('doorDrawers') ? { doorDrawers: readDoorDrawers(value) } : {}),
        ...(has('strip') ? {
            strip: { depth: numberAt(sectionOf(value, 'strip', ['depth']), 'depth') }
        } : {}),
        ...(has('plasterboard') ? { plasterboard: readPlasterboard(value) } : {}),
        ...(has('installation') ? { installation: readInstallation(value) } : {})
    };
}
function readShelf(settings) {
    const shelf = sectionOf(settings, 'shelf', ['setback', 'clearance', 'pins', 'perDoor', 'grid', 'ventGap']);
    const pins = sectionOf(shelf, 'pins', ['fromFront', 'fromBack']);
    const perDoor = shelf.optional('perDoor');
    const grid = shelf.optional('grid');
    const ventGap = shelf.optional('ventGap');
    const row = (each) => {
        knownKeys(each, ['frontUpTo', 'count']);
        const upTo = each.optional('frontUpTo');
        return { count: numberAt(each, 'count'), ...(upTo ? { frontUpTo: upTo.number() } : {}) };
    };
    const gridOf = (each) => {
        knownKeys(each, ['from', 'pitch', 'fixedEvery']);
        return {
            from: numberAt(each, 'from'), pitch: numberAt(each, 'pitch'),
            fixedEvery: numberAt(each, 'fixedEvery')
        };
    };
    return {
        setback: numberAt(shelf, 'setback'), clearance: numberAt(shelf, 'clearance'),
        pins: { fromFront: numberAt(pins, 'fromFront'), fromBack: numberAt(pins, 'fromBack') },
        ...(perDoor ? { perDoor: perDoor.array().map(row) } : {}),
        ...(grid ? { grid: gridOf(grid) } : {}),
        ...(ventGap ? { ventGap: ventGap.number() } : {})
    };
}
function readCrossRails(settings) {
    const rails = sectionOf(settings, 'crossRails', ['depth', 'hobFront', 'hobPanelGap']);
    return {
        depth: numberAt(rails, 'depth'), hobFront: numberAt(rails, 'hobFront'),
        hobPanelGap: numberAt(rails, 'hobPanelGap')
    };
}
function readDrawers(settings) {
    const drawers = sectionOf(settings, 'drawers', ['drawerMUpTo', 'board']);
    const upTo = drawers.optional('drawerMUpTo');
    const board = drawers.optional('board');
    const boardOf = (each) => {
        knownKeys(each, ['sideHeight', 'lift', 'setback', 'backClearance']);
        return {
            sideHeight: numberAt(each, 'sideHeight'), lift: numberAt(each, 'lift'),
            setback: numberAt(each, 'setback'), backClearance: numberAt(each, 'backClearance')
        };
    };
    return {
        ...(upTo ? { drawerMUpTo: upTo.number() } : {}),
        ...(board ? { board: boardOf(board) } : {})
    };
}
function readWorktop(settings) {
    const worktop = sectionOf(settings, 'worktop', ['overhang', 'endPanelOverhang']);
    return {
        overhang: numberAt(worktop, 'overhang'),
        endPanelOverhang: numberAt(worktop, 'endPanelOverhang')
    };
}
function readHardwareLayout(settings) {
    const layout = sectionOf(settings, 'hardwareLayout', ['handle', 'leg', 'plinthGrille']);
    const handle = layout.optional('handle');
    const leg = layout.optional('leg');
    const grille = layout.optional('plinthGrille');
    const handleOf = (each) => {
        knownKeys(each, ['fromEdge', 'fromBottom']);
        return { fromEdge: numberAt(each, 'fromEdge'), fromBottom: numberAt(each, 'fromBottom') };
    };
    const legOf = (each) => {
        knownKeys(each, ['fromSide', 'fromBack', 'fromFront']);
        return {
            fromSide: numberAt(each, 'fromSide'), fromBack: numberAt(each, 'fromBack'),
            fromFront: numberAt(each, 'fromFront')
        };
    };
    return {
        ...(handle ? { handle: handleOf(handle) } : {}),
        ...(leg ? { leg: legOf(leg) } : {}),
        ...(grille ? {
            plinthGrille: { fromFloor: numberAt(knownKeys(grille, ['fromFloor']), 'fromFloor') }
        } : {})
    };
}
function readPullOutShelf(settings) {
    const shelf = sectionOf(settings, 'pullOutShelf', ['lift', 'spacerAbove', 'machineHeight', 'shelvesAbove']);
    return {
        lift: numberAt(shelf, 'lift'), spacerAbove: numberAt(shelf, 'spacerAbove'),
        machineHeight: numberAt(shelf, 'machineHeight'), shelvesAbove: numberAt(shelf, 'shelvesAbove')
    };
}
function readDoorDrawers(settings) {
    const drawers = sectionOf(settings, 'doorDrawers', ['count', 'sideHeight', 'lift']);
    return {
        count: numberAt(drawers, 'count'), sideHeight: numberAt(drawers, 'sideHeight'),
        lift: numberAt(drawers, 'lift')
    };
}
function readPlasterboard(settings) {
    const casing = sectionOf(settings, 'plasterboard', ['depth', 'studSpacing', 'layers']);
    return {
        depth: numberAt(casing, 'depth'), studSpacing: numberAt(casing, 'studSpacing'),
        layers: numberAt(casing, 'layers')
    };
}
function readInstallation(settings) {
    const installation = sectionOf(settings, 'installation', ['sink', 'hood']);
    const sink = installation.optional('sink');
    const hood = installation.optional('hood');
    return {
        ...(sink ? {
            sink: { tapFromBack: numberAt(knownKeys(sink, ['tapFromBack']), 'tapFromBack') }
        } : {}),
        ...(hood ? {
            hood: { bottomHeight: numberAt(knownKeys(hood, ['bottomHeight']), 'bottomHeight') }
        } : {})
    };
}
function readGroup(value) {
    knownKeys(value, ['group', 'name', 'columns', 'carcass']);
    const carcass = value.optional('carcass');
    const own = carcass ? knownKeys(carcass, ['backFromWall', 'depth', 'runner']) : undefined;
    const back = own?.optional('backFromWall');
    const depth = own?.optional('depth');
    const runner = own?.optional('runner');
    return {
        group: numberAt(value, 'group'),
        name: value.required('name').string(),
        columns: value.required('columns').array().map(width => width.number()),
        ...(own ? {
            carcass: {
                ...(back ? { backFromWall: back.number() } : {}),
                ...(depth ? { depth: depth.number() } : {}),
                ...(runner ? { runner: readChosen(runner) } : {})
            }
        } : {})
    };
}
function readComponent(value) {
    knownKeys(value, [
        'group', 'column', 'span', 'height', 'type', 'tags', 'carcass', 'handle', 'hinge', 'gaps',
        'note'
    ]);
    const text = (key) => value.optional(key)?.string();
    const tags = value.optional('tags');
    const gaps = value.optional('gaps');
    const carcass = text('carcass');
    const handle = text('handle');
    const hinge = text('hinge');
    const note = text('note');
    return {
        group: numberAt(value, 'group'), column: numberAt(value, 'column'),
        span: numberAt(value, 'span'), height: numberAt(value, 'height'),
        type: value.required('type').string(),
        tags: tags ? tags.array().map(tag => tag.string()) : [],
        ...(carcass !== undefined ? { carcass } : {}),
        ...(handle !== undefined ? { handle } : {}),
        ...(hinge !== undefined ? { hinge } : {}),
        ...(gaps ? { gaps: readGaps(gaps) } : {}),
        ...(note !== undefined ? { note } : {})
    };
}
function readGaps(value) {
    knownKeys(value, SIDES);
    const out = {};
    for (const side of SIDES) {
        const entry = value.optional(side);
        if (entry)
            out[side] = entry.number();
    }
    return out;
}
function readNote(value) {
    knownKeys(value, ['name', 'description', 'details']);
    return {
        name: value.required('name').string(),
        description: value.required('description').string(),
        details: value.required('details').string()
    };
}
function designOf(value) {
    knownKeys(value, ['format', 'version', 'materials', 'settings', 'groups', 'components', 'notes']);
    const notes = value.optional('notes');
    return {
        materials: keyedBy(value.required('materials'), USES, entry => entry.string()),
        settings: readSettings(value.required('settings')),
        groups: value.required('groups').array().map(readGroup),
        components: value.required('components').array().map(readComponent),
        notes: notes ? notes.array().map(readNote) : []
    };
}
async function read(file) {
    const name = file.pathname.split('/').pop() ?? '';
    return designOf(await json.read(file, FORMAT, VERSION, `room: ${name}`));
}
function fileText(design) {
    const written = {
        ...design,
        components: design.components.map(({ tags, ...component }) => (tags.length ? { ...component, tags } : component))
    };
    return json.fileText(FORMAT, VERSION, written, (key, value) => key === 'settings'
        || (Array.isArray(value) && ['groups', 'components', 'notes'].includes(key)));
}
function featuresOf(design) {
    const type = new Set();
    const tag = new Set();
    let door = false;
    let drawer = false;
    let front = false;
    let handle = false;
    for (const component of design.components) {
        const tags = tagsOf(component.tags).known;
        type.add(component.type);
        for (const each of tags)
            tag.add(each);
        const has = (...some) => tags.some(each => some.includes(each));
        if (component.type === 'cabinet'
            && !has('open', 'dishwasher', 'fridge', 'freezer'))
            door = true;
        if (component.type === 'drawer' && !has('dummy'))
            drawer = true;
        if ((component.type === 'cabinet' || component.type === 'drawer') && !has('open'))
            front = true;
        if (component.handle)
            handle = true;
    }
    const boardDrawers = design.settings.drawers?.board !== undefined;
    const grid = design.settings.shelf.grid !== undefined;
    return { type, tag, door, drawer, front, handle, boardDrawers, grid };
}
/** the uses a design needs a board for */
function usesNeeded(design, has) {
    const island = has.tag.has('island');
    return USES.filter(use => use === 'carcass' || use === 'backPanel'
        || (use === 'drawerBox' && (has.drawer || has.tag.has('doorDrawers')))
        || (use === 'hobPanel' && has.tag.has('hob'))
        || (use === 'cabinet' || use === 'drawer' ? has.front && has.type.has(use)
            : BOARD_TYPES.includes(use) && has.type.has(use))
        || (use === 'islandWorktop' && island)
        || (use === 'islandEndPanel' && island && has.type.has('endPanel')));
}
/** the settings a design needs, by what it holds: when, its path, whether it is there */
const REQUIRED_SETTINGS = [
    [has => !has.grid, 'shelf.perDoor', s => s.shelf.perDoor !== undefined],
    [has => has.type.has('oven') || has.tag.has('fridge') || has.tag.has('freezer'),
        'shelf.ventGap', s => s.shelf.ventGap !== undefined],
    [has => has.type.has('worktop'), 'crossRails', s => s.crossRails !== undefined],
    [has => has.type.has('worktop'), 'worktop', s => s.worktop !== undefined],
    [has => has.tag.has('sink'), 'installation.sink.tapFromBack',
        s => s.installation?.sink !== undefined],
    [has => has.tag.has('coffee') || has.tag.has('airfryer'), 'pullOutShelf',
        s => s.pullOutShelf !== undefined],
    [has => has.tag.has('doorDrawers'), 'doorDrawers', s => s.doorDrawers !== undefined],
    [has => has.drawer && !has.boardDrawers, 'drawers.drawerMUpTo',
        s => s.drawers?.drawerMUpTo !== undefined],
    [has => has.type.has('strip'), 'strip', s => s.strip !== undefined],
    [has => has.type.has('plinth'), 'plinth', s => s.plinth !== undefined],
    [has => has.type.has('plasterboard'), 'plasterboard', s => s.plasterboard !== undefined]
];
/** the products a design needs, by what it holds: when, where, its role, its kind */
const REQUIRED_PRODUCTS = [
    [() => true, 'hardware', 'shelfPin', 'shelfPin'],
    [has => has.door, 'hardware', 'hinge', 'hinge'],
    [has => has.door, 'hardware', 'bumper', 'bumper'],
    [has => has.drawer && !has.boardDrawers, 'hardware', 'drawer', 'drawerSystem'],
    [has => has.drawer && !has.boardDrawers, 'hardware', 'drawerM', 'drawerSystem'],
    [has => has.drawer && !has.boardDrawers && has.tag.has('innerDrawer'), 'hardware',
        'innerDrawer', 'drawerSystem'],
    [has => has.tag.has('doorDrawers') || has.boardDrawers, 'hardware', 'runner', 'ballRunners'],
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
function productFaults(at, chosen, kind, catalog) {
    const options = chosen.chosen ? ` ${JSON.stringify(chosen.chosen)}` : '';
    let product;
    try {
        product = catalog.product(chosen.product, chosen.chosen);
    }
    catch {
        return [`${at}: no product ${chosen.product}${options} in the library.`];
    }
    try {
        product.kind(kind);
    }
    catch {
        return [`${at}: ${chosen.product} is no ${kind}.`];
    }
    return [];
}
/** the board of a use, if the library has it */
function boardOrNone(catalog, key) {
    try {
        return catalog.product(key).kind('board');
    }
    catch {
        return undefined;
    }
}
/** what stops the assembly: the materials, the settings, the products, the groups */
function stops(design, catalog) {
    const problems = [];
    const { materials, settings } = design;
    const has = featuresOf(design);
    for (const use of USES) {
        const key = materials[use];
        if (key === undefined)
            continue;
        const board = boardOrNone(catalog, key);
        if (board === undefined) {
            problems.push(`materials.${use}: no board ${key} in the library.`);
            continue;
        }
        if (!(board.thickness > 0))
            problems.push(`materials.${use}: ${key} has no thickness.`);
        if (DEPTH_USES.includes(use) && !((board.depth ?? 0) > 0)) {
            problems.push(`materials.${use}: ${key} needs a depth (or a sheet's width).`);
        }
    }
    for (const use of usesNeeded(design, has)) {
        if (materials[use] === undefined)
            problems.push(`materials: none for ${use}.`);
    }
    const fronts = new Set(FRONT_USES.flatMap(use => {
        const key = materials[use];
        const board = key === undefined ? undefined : boardOrNone(catalog, key);
        return board ? [board.thickness] : [];
    }));
    if (fronts.size > 1) {
        problems.push('materials: the fronts (cabinet, drawer) need one thickness: the plane of the '
            + 'fronts.');
    }
    for (const [need, path, there] of REQUIRED_SETTINGS) {
        if (need(has) && !there(settings))
            problems.push(`settings: ${path} missing.`);
    }
    for (const [need, where, role, kind] of REQUIRED_PRODUCTS) {
        if (!need(has))
            continue;
        const chosen = where === 'hardware' ? chosenHardware(settings, role)
            : chosenAppliance(settings, role);
        const at = `settings.${where}.${role}`;
        if (chosen === undefined) {
            problems.push(`${at}: none.`);
            continue;
        }
        problems.push(...productFaults(at, chosen, kind, catalog));
    }
    for (const group of design.groups) {
        const runner = group.carcass?.runner;
        if (runner) {
            problems.push(...productFaults(`groups: group ${group.group}: carcass.runner`, runner, 'ballRunners', catalog));
        }
    }
    const table = settings.shelf.perDoor;
    const rowFits = (row, last) => isWhole(row.count) && (last ? row.frontUpTo === undefined
        : (row.frontUpTo ?? 0) > 0);
    if (table !== undefined && !(table.length
        && table.every((row, i) => rowFits(row, i === table.length - 1)))) {
        problems.push('settings: shelf.perDoor must be [{frontUpTo, count}, …, {count}].');
    }
    const seen = new Set();
    for (const group of design.groups) {
        if (!(isWhole(group.group) && group.group >= 1)) {
            problems.push('groups: every group needs a number (an integer ≥ 1).');
            continue;
        }
        if (seen.has(group.group))
            problems.push(`groups: group ${group.group} twice.`);
        seen.add(group.group);
        const back = group.carcass?.backFromWall ?? settings.carcass.backFromWall;
        const depth = group.carcass?.depth ?? settings.carcass.depth;
        if (back === undefined || !isWhole(back)) {
            problems.push(`groups: group ${group.group}: the carcasses' back from the wall `
                + '(carcass.backFromWall, of the group or the settings) must be whole mm.');
        }
        if (!(isWhole(depth) && depth > 0)) {
            problems.push(`groups: group ${group.group}: the carcasses' depth must be whole mm > 0.`);
        }
    }
    return problems;
}
function chosenHardware(settings, role) {
    const hardware = wordOf(HARDWARE_ROLES, role);
    return hardware === undefined ? undefined : settings.hardware[hardware];
}
function chosenAppliance(settings, role) {
    const appliance = wordOf(APPLIANCE_ROLES, role);
    return appliance === undefined ? undefined : settings.appliances[appliance];
}
/** a carcass's member's clear height, found as its carcass is assembled */
function clearOf(item) {
    if (item.clear === undefined)
        throw new Error(`cabinets: ${placeOf(item)}: in no carcass`);
    return item.clear;
}
const hasTag = (item, ...tags) => tags.some(tag => item.tags.includes(tag));
const placeOf = (item) => placeLabel(item.group, item.column, item.span);
function openingOf(item) {
    if (hasTag(item, 'open'))
        return item.type === 'drawer' ? 'drawer' : 'open';
    if (hasTag(item, 'dummy'))
        return 'fixed';
    if (item.type === 'drawer')
        return 'drawer';
    if (hasTag(item, 'dishwasher'))
        return 'dishwasher';
    if (hasTag(item, 'fridge', 'freezer'))
        return 'fridge';
    return 'door';
}
/** the components read: what cannot be placed skipped, what is wrong told */
function itemsOf(design, warn) {
    const groups = new Set(design.groups.map(group => group.group));
    const items = [];
    design.components.forEach((component, index) => {
        const at = placeLabel(component.group, component.column, component.span);
        const { known: tags, unknown } = tagsOf(component.tags);
        const type = wordOf(TYPES, component.type);
        if (!groups.has(component.group)) {
            warn(`${at}: no group ${component.group} - skipped.`, index, true);
            return;
        }
        if (!isWhole(component.height)) {
            warn(`${at}: the height "${component.height}" must be whole mm - skipped.`, index, true);
            return;
        }
        if (type === undefined) {
            const what = component.type.trim() ? `unknown type "${component.type}"` : 'no type';
            warn(`${at}: ${what}; one of: ${TYPES.join(', ')} - skipped.`, index, true);
            return;
        }
        for (const set of EXCLUSIVE_TAGS) {
            if (set.filter(tag => tags.includes(tag)).length > 1) {
                warn(`${at}: the tags ${set.join(', ')} exclude each other.`, index);
            }
        }
        for (const tag of tags) {
            if (!TAGS[tag].includes(type))
                warn(`${at}: the tag ${tag} is only for `
                    + `${TAGS[tag].join(', ')}.`, index);
        }
        if (unknown.length)
            warn(`${at}: unknown tag ${unknown.join(', ')}.`, index);
        const open = tags.includes('open');
        const isFront = FRONT_TYPES.includes(type) && !open;
        const handleText = component.handle ?? '';
        const hingeText = component.hinge ?? '';
        if (open && (handleText || hingeText)) {
            warn(`${at}: an open ${type} has no front: no handle, no hinges.`, index);
        }
        if (handleText && !isFront)
            warn(`${at}: a ${type} has no handle.`, index);
        else if (handleText && wordOf(SIDES, handleText) === undefined) {
            warn(`${at}: the handle "${handleText}" must be one of ${SIDES.join(', ')}.`, index);
        }
        const carcass = (component.carcass ?? '').trim();
        if (tags.includes('dishwasher') && carcass) {
            warn(`${at}: a dishwasher has no carcass: no name ${carcass}.`, index);
        }
        let gaps;
        const draft = {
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
                warn(`${at}: a ${type} needs 4 gaps (left, right, top, bottom) - drawn without.`, index);
                gaps = { left: 0, right: 0, top: 0, bottom: 0 };
            }
            else {
                if (![left, right, top, bottom].every(isWhole))
                    warn(`${at}: the gaps must be whole mm.`, index);
                gaps = { left, right, top, bottom };
            }
            const hinged = HINGED.includes(openingOf(draft));
            if (hinged && wordOf(HANDS, hingeText) === undefined) {
                warn(`${at}: a door needs its hinges' side, left or right.`, index);
            }
            else if (hinged && hingeText === handleText) {
                warn(`${at}: the hinges and the handle on one side.`, index);
            }
            if (!hinged && hingeText)
                warn(`${at}: only a door has a hinges' side.`, index);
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
function stack(widths, items) {
    const columnX = [0];
    for (const width of widths)
        columnX.push(itemAt(columnX, columnX.length - 1) + width);
    const occupied = widths.map(() => []);
    const placed = [];
    const skipped = [];
    const top = (ranges) => {
        let reached = 0;
        for (const [bottom, high] of [...ranges].sort((p, q) => p[0] - q[0])) {
            if (bottom > reached)
                break;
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
        for (let k = first; k < end; k++)
            low = Math.max(low, top(itemAt(occupied, k)));
        const high = low + item.height;
        const columns = occupied.slice(first, end);
        if (columns.some(ranges => ranges.some(([a, b]) => Math.max(low, a) < Math.min(high, b)))) {
            skipped.push({ item, why: 'overlaps another' });
            continue;
        }
        for (const ranges of columns)
            ranges.push([low, high]);
        placed.push({ ...item, x: [itemAt(columnX, first), itemAt(columnX, end)], h: [low, high] });
    }
    return { placed, skipped, columnX };
}
function boardsOf(design, catalog) {
    const board = (use) => catalog.product(keyOf(use)).kind('board');
    const keyOf = (use) => {
        const key = design.materials[use];
        if (key === undefined)
            throw new Error(`cabinets: materials: none for ${use}`);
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
function layoutOf(design, items, boards, warn) {
    const { settings, materials } = design;
    const frontThickness = materials.cabinet !== undefined ? boards.thickness('cabinet')
        : materials.drawer !== undefined ? boards.thickness('drawer') : 0;
    const names = new Map();
    const groups = [];
    for (const group of design.groups) {
        const widths = group.columns;
        widths.forEach((width, i) => {
            if (!isWhole(width))
                warn(`${placeLabel(group.group, i + 1, 1)}: the width "${width}" must `
                    + `be whole mm.`);
        });
        const { placed, skipped, columnX } = stack(widths, items.filter(item => item.group === group.group));
        for (const { item, why } of skipped) {
            warn(`${placeOf(item)}: the ${item.type} ${why} - skipped.`, item.index, true);
        }
        const island = placed.some(item => item.type === 'worktop' && hasTag(item, 'island'));
        const carcassBack = group.carcass?.backFromWall ?? settings.carcass.backFromWall ?? 0;
        const carcassDepth = group.carcass?.depth ?? settings.carcass.depth;
        const carcassFront = carcassBack + carcassDepth;
        const fronted = placed.some(item => FRONT_TYPES.includes(item.type) && !hasTag(item, 'open'));
        const frontFace = carcassFront + (fronted ? settings.carcass.frontGap + frontThickness : 0);
        const depths = {
            carcassBack, carcassFront, frontFace,
            plinthFace: frontFace - (settings.plinth?.setback ?? 0),
            panelFace: carcassFront
                + (materials.frontPanel !== undefined ? boards.thickness('frontPanel') : 0)
        };
        const byName = new Map();
        for (const item of placed) {
            if (item.carcass === undefined)
                continue;
            const members = byName.get(item.carcass) ?? [];
            members.push(item);
            byName.set(item.carcass, members);
        }
        const carcasses = [];
        for (const [name, members] of byName) {
            const first = itemAt(members, 0);
            const other = names.get(name);
            if (other !== undefined) {
                warn(`Carcass ${name} in group ${other} and in group ${group.group}: one group only.`, first.index);
                continue;
            }
            names.set(name, group.group);
            const boxes = members.filter(item => BOX_TYPES.includes(item.type))
                .sort((a, b) => a.h[0] - b.h[0] || a.x[0] - b.x[0]);
            const upright = boxes.length ? boxes : members;
            const column = Math.min(...members.map(item => item.column));
            const last = Math.max(...members.map(item => item.column + item.span - 1));
            const span = last - column + 1;
            const x = [Math.min(...members.map(item => item.x[0])),
                Math.max(...members.map(item => item.x[1]))];
            const h = [Math.min(...upright.map(item => item.h[0])),
                Math.max(...upright.map(item => item.h[1]))];
            const over = (item) => item.column <= column + span - 1 && item.column + item.span - 1 >= column;
            const floor = placed.some(item => item.type === 'plinth' && over(item) && item.h[1] === h[0]);
            const base = placed.some(item => item.type === 'worktop' && over(item) && item.h[0] === h[1]);
            const hung = !floor && h[0] > 0 && placed.filter(item => over(item) && item.h[1] <= h[0])
                .every(item => item.type === 'space' && item.carcass === undefined);
            const flags = CARCASS_FLAGS.filter(([, tags]) => boxes.some(item => hasTag(item, ...tags)))
                .map(([flag]) => flag);
            if (flags.includes('sink') && flags.includes('hob')) {
                warn(`${name}: a sink and a hob in one carcass exclude each other.`, first.index);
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
                warn(`${placeOf(item)}: the ${item.type} has no carcass name.`, item.index);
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
/** the finished edges of a box on these sides: each as long as the box along it */
function edgesOf(box, sides) {
    const { thin, first, second, s } = boardSizes(box);
    return sides.flatMap(side => {
        const runs = [first, second].find(k => k !== FACES[side]);
        if (runs === undefined || FACES[side] === thin)
            return [];
        const edge = { side, length: tenth(s[runs]), along: runs === first ? 0 : 1 };
        return [edge];
    });
}
/**
 * A hole in a piece, given as its maker reads it: into a face of an upright from its front, of
 * a front from its hinges' edge (none: its left), of a lying piece from its left and its back;
 * all from its bottom. Into an edge: along it from its bottom.
 */
function holeIn(piece, hole) {
    const box = piece.box;
    const axis = hole.axis.findIndex(v => v !== 0);
    const { thin } = boardSizes(box);
    let x = hole.at[2] - box.h[0];
    let y = 0;
    let inEdge = false;
    if (axis !== thin) {
        inEdge = true;
        piece.holesFrom = piece.holesFrom ?? { x: 'front', y: 'bottom' };
    }
    else if (thin === 0) {
        piece.holesFrom = { x: 'front', y: 'bottom' };
        x = hole.at[1] - box.y[0];
        y = hole.at[2] - box.h[0];
    }
    else if (thin === 1) {
        piece.holesFrom = { x: piece.hand ? 'hinge' : 'left', y: 'bottom' };
        x = piece.hand === 'right' ? box.x[1] - hole.at[0] : hole.at[0] - box.x[0];
        y = hole.at[2] - box.h[0];
    }
    else {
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
function holeProblems(pieces) {
    const out = [];
    const met = new Set();
    for (const piece of pieces.filter(each => each.holes.length)) {
        const bands = pieces.filter(each => piece.carcass !== undefined
            && each.carcass === piece.carcass && HORIZONTAL.includes(each.kind)).map(each => each.box.h);
        const hits = (hole) => hole.axis[0] !== 0
            && bands.some(([low, high]) => hole.at[2] + hole.diameter / 2 > low
                && hole.at[2] - hole.diameter / 2 < high);
        const hit = piece.carcass === undefined ? undefined : piece.holes.find(hits);
        if (hit && !met.has(`${piece.carcass}|${hit.purpose}`)) {
            met.add(`${piece.carcass}|${hit.purpose}`);
            out.push(`${piece.carcass}: ${piece.name.toLowerCase()} - a ${hit.purpose} hole hits a board `
                + `lying flat (${hit.on[0]} from the front, ${Math.round(hit.on[1])} from the bottom).`);
        }
        const pairs = new Set();
        piece.holes.forEach((hole, i) => {
            for (const other of piece.holes.slice(i + 1)) {
                if (other.inEdge !== hole.inEdge)
                    continue;
                const apart = Math.hypot(other.on[0] - hole.on[0], other.on[1] - hole.on[1]);
                if (apart >= (other.diameter + hole.diameter) / 2 + 1)
                    continue;
                if (pairs.has(`${hole.purpose}|${other.purpose}`))
                    continue;
                pairs.add(`${hole.purpose}|${other.purpose}`);
                out.push(`${piece.carcass ?? piece.place}: ${piece.name.toLowerCase()} - a ${hole.purpose} `
                    + `hole and a ${other.purpose} hole in one place (${hole.on[0]} from the `
                    + `${piece.holesFrom?.x}, ${Math.round(hole.on[1])} from the bottom).`);
            }
        });
    }
    return out;
}
/** a body's finished faces: the sides of its piece banded, lacquered or the maker's, where the
    body reaches them (a worktop's box beside a cut-out: not its wall) */
function finishedOf(box, piece) {
    const sides = new Set([
        ...piece.edges.map(edge => edge.side), ...(piece.lacquer?.sides ?? []), ...piece.factoryEdges
    ]);
    const end = (side, of) => {
        const range = along(of, FACES[side]);
        return side === 'left' || side === 'front' || side === 'bottom' ? range[0] : range[1];
    };
    return [...sides].filter(side => Math.abs(end(side, box) - end(side, piece.box)) < 1e-6)
        .map(side => FACING[side]);
}
/** the product of a role, as the design chose it */
function productOfRole(context, role) {
    const chosen = chosenHardware(context.settings, role) ?? chosenAppliance(context.settings, role);
    return chosen ? context.catalog.product(chosen.product, chosen.chosen) : undefined;
}
function requiredProduct(context, role) {
    const product = productOfRole(context, role);
    if (product === undefined)
        throw new Error(`cabinets: settings: no ${role}`);
    return product;
}
/** the group's runner: its carcasses' own, or hardware.runner */
function runnerOf(context, group) {
    const own = context.design.groups.find(each => each.group === group)?.carcass?.runner;
    const chosen = own ?? context.settings.hardware.runner;
    if (chosen === undefined)
        throw new Error('cabinets: settings.hardware.runner: none');
    return chosen;
}
function assembleGroup(G, context, warn) {
    const { settings, boards, frontThickness } = context;
    const { carcassBack, carcassFront, frontFace, plinthFace, panelFace } = G.depths;
    const pieces = [];
    const fronts = [];
    const frontOf = new Map();
    const counts = {
        wallBrackets: 0, screwed: 0, fromInside: 0, udProfileLength: 0, cdProfileLength: 0,
        plasterEdgeLength: 0, placed: {}
    };
    const t = boards.thickness('carcass');
    /* ---- drafts, pieces, products: what every section makes ---- */
    const draft = (id, name, kind, box, item) => {
        const layer = LAYER[kind];
        return {
            id, name, kind, box, ...(layer ? { layer } : {}), ...(item ? { item } : {}), children: [],
            bodies: [], movers: [], holes: []
        };
    };
    const piece = (use, box, cut) => {
        const sizes = boardSizes(box);
        const size = cut.size ? [tenth(cut.size[0]), tenth(cut.size[1])]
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
        const made = {
            kind: cut.kind, name: cut.name, ...(use ? { use, board: boards.key(use) } : {}), size, box,
            group: G.group, ...(carcassName ? { carcass: carcassName } : {}), place,
            ...(cut.item ? { component: cut.item } : {}), edges, factoryEdges: [],
            ...(cut.hand ? { hand: cut.hand } : {}), holes: [], cutouts: [], inner: cut.inner ?? false
        };
        pieces.push(made);
        return made;
    };
    /** a lacquered board's edges: what the room sees of it, banded no more */
    const lacquer = (made, finish, sides) => {
        made.lacquer = { ...finish, sides };
        made.edges = [];
    };
    /** a board of a use: its body; its piece to cut */
    const board = (to, use, box, layer, cut) => {
        const made = cut ? piece(use, box, cut) : undefined;
        to.bodies.push({
            form: 'board', box, board: boards.key(use), layer: layer ?? to.layer ?? LAYER[use]
                ?? 'boards',
            ...(made ? { piece: made } : {})
        });
        return made;
    };
    /** its own box, as one board of its use */
    const whole = (to, use, cut) => board(to, use, to.box, undefined, cut);
    /** a product, a node of its own, placed by its shape's anchor; its holes (in its own axes)
        in the group's */
    const product = (id, role, chosen, point, layer, shapeOf) => {
        const of = context.catalog.product(chosen.product, chosen.chosen);
        const shape = shapeOf(of);
        const x = point[0] - shape.anchor[0];
        const y = point[1] - shape.anchor[1];
        const h = point[2] - shape.anchor[2];
        const holes = shape.holes.map(hole => {
            const at = [hole.at[0] + x, hole.at[1] + y, hole.at[2] + h];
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
    const fit = (to, role, point, layer, shapeOf) => {
        const chosen = settings.hardware[role];
        if (chosen === undefined)
            throw new Error(`cabinets: settings.hardware.${role}: none`);
        to.children.push(product(role, role, chosen, point, layer, shapeOf));
    };
    /** an appliance placed (settings.appliances: its product) */
    const appliance = (role, point, layer, shapeOf) => {
        const chosen = settings.appliances[role];
        if (chosen === undefined)
            throw new Error(`cabinets: settings.appliances.${role}: none`);
        return product(role, role, chosen, point, layer, shapeOf);
    };
    /** all of it slides out toward the front so far; after: what opens first */
    const slides = (to, distance, after, id = 'drawer') => {
        to.movers = [{ id, direction: [0, -1, 0], distance, ...(after ? { after } : {}) }];
        to.moves = id;
    };
    /* ---- the carcass's boards ---- */
    /** a carcass's boards: its sides and bottom; its rails or top; its backs; its shelves; its
        inset panels; a machine's pull-out shelf and spacer */
    const carcassBoards = (carcass) => {
        const out = [];
        const half = t / 2;
        const boardDrawers = settings.drawers?.board !== undefined;
        const [x0, x1] = carcass.x;
        const [h0, h1] = carcass.h;
        const innerX0 = x0 + t;
        const innerX1 = x1 - t;
        const shelf = settings.shelf;
        const part = (kind, name, use, box, layer = 'boards', edges = [], hand) => {
            const made = piece(use, box, { kind, name, carcass, edges, ...(hand ? { hand } : {}) });
            out.push({ kind, body: { form: 'board', box, board: boards.key(use), layer, piece: made } });
        };
        const FRONT = ['front'];
        const depth = fromWall(carcassBack, carcassFront);
        part('side', 'Side', 'carcass', boxOf([x0, innerX0], depth, [h0, h1]), 'boards', FRONT, 'left');
        part('side', 'Side', 'carcass', boxOf([innerX1, x1], depth, [h0, h1]), 'boards', FRONT, 'right');
        part('bottomBoard', 'Bottom board', 'carcass', boxOf([innerX0, innerX1], depth, [h0, h0 + t]), 'boards', FRONT);
        const flags = carcass.flags;
        const sink = flags.includes('sink');
        const hob = flags.includes('hob');
        const fridge = flags.includes('fridge');
        const rails = settings.crossRails;
        const inner = [innerX0, innerX1];
        if (carcass.base && rails === undefined)
            throw new Error('cabinets: settings.crossRails: none');
        const rail = `cross rail ${rails?.depth}`;
        if (carcass.base && rails && sink) {
            part('crossRail', `Front ${rail}, on edge`, 'carcass', boxOf(inner, fromWall(carcassFront - t, carcassFront), [h1 - rails.depth, h1]), 'boards', ['bottom']);
            part('crossRail', `Back ${rail}, on edge`, 'carcass', boxOf(inner, fromWall(carcassBack, carcassBack + t), [h1 - rails.depth, h1]));
        }
        else if (carcass.base && rails && hob) {
            part('crossRail', `Front cross rail ${rails.hobFront}, on edge`, 'carcass', boxOf(inner, fromWall(carcassFront - t, carcassFront), [h1 - rails.hobFront, h1]), 'boards', ['bottom']);
            part('crossRail', `Back ${rail}, on edge`, 'carcass', boxOf(inner, fromWall(carcassBack, carcassBack + t), [h1 - rails.depth, h1]));
            part('hobPanel', 'Panel under the hob', 'hobPanel', boxOf(inner, fromWall(carcassBack + t + rails.hobPanelGap, carcassFront - t), [h1 - rails.hobFront, h1 - rails.hobFront + boards.thickness('hobPanel')]));
        }
        else if (carcass.base && rails) {
            part('crossRail', `Front ${rail}`, 'carcass', boxOf(inner, fromWall(carcassFront - rails.depth, carcassFront), [h1 - t, h1]), 'boards', FRONT);
            part('crossRail', `Back ${rail}`, 'carcass', boxOf(inner, fromWall(carcassBack, carcassBack + rails.depth), [h1 - t, h1]));
        }
        else {
            part('topBoard', 'Top board', 'carcass', boxOf(inner, depth, [h1 - t, h1]), 'boards', FRONT);
        }
        /* the back: behind doors and open shelves, behind drawers of board; one piece a run */
        const runs = [];
        const backs = (item) => (item.type === 'cabinet' && !hasTag(item, 'fridge', 'freezer'))
            || (item.type === 'drawer' && (hasTag(item, 'open') || boardDrawers));
        const backed = carcass.boxes.filter(backs)
            .map((item) => [Math.max(h0, item.h[0]), Math.min(h1, item.h[1])])
            .sort((a, b) => a[0] - b[0]);
        for (const span of backed) {
            const last = runs[runs.length - 1];
            if (last && span[0] <= last[1])
                last[1] = Math.max(last[1], span[1]);
            else
                runs.push([span[0], span[1]]);
        }
        const inset = settings.backPanel.inset;
        for (const [s0, s1] of runs) {
            part('backPanel', 'Back panel', 'backPanel', boxOf([x0 + inset, x1 - inset], fromWall(carcassBack - boards.thickness('backPanel'), carcassBack), [s0 + inset, s1 - inset]), 'backs');
        }
        /** a fixed shelf, its top at top, gap of air behind it */
        const fixedShelf = (top, gap) => part('fixedShelf', 'Fixed shelf', 'carcass', boxOf(inner, fromWall(carcassBack + gap, carcassFront), [top - t, top]), 'shelves', FRONT);
        const ventGap = shelf.ventGap ?? 0;
        if (!carcass.base && !fridge) {
            const drawerAt = (at) => carcass.boxes.some(item => item.type === 'drawer' && (item.h[0] === at || item.h[1] === at))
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
                warn(`${carcass.name}: the fridge ${body} does not fit the carcass (inside `
                    + `${h1 - h0 - 2 * t}).`);
            }
            else
                fixedShelf(top, ventGap);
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
            part('insetPanel', 'Inset panel', 'carcass', boxOf([s0, s1], fromWall(carcassFront - t, carcassFront), [h0 + t, h1 - topThickness]));
        }
        const adjustableShelf = (centre) => part('adjustableShelf', 'Adjustable shelf', 'carcass', boxOf([innerX0 + shelf.clearance, innerX1 - shelf.clearance], fromWall(carcassBack, carcassFront - shelf.setback), [centre - half, centre + half]), 'shelves', FRONT);
        /** the clear space round a module: the nearest boards lying flat under and over its middle
            (a carcass has its bottom board under all, its top or its rails over all) */
        const clearAround = (low, high) => {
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
        const pullOutShelf = (door, low, high) => {
            const P = settings.pullOutShelf;
            if (P === undefined)
                throw new Error('cabinets: settings.pullOutShelf: none');
            const shelfH = low + P.lift;
            let s0 = innerX0;
            let s1 = innerX1;
            if (!(door.hinge === 'left' ? door.x[0] === x0 : door.x[1] === x1)) {
                warn(`${placeOf(door)}: a pull-out shelf: the door must reach the carcass's side on its `
                    + `hinges' side.`, door.index);
            }
            else {
                const spacer = door.hinge === 'right' ? [x1 - 2 * t, x1 - t] : [x0 + t, x0 + 2 * t];
                const top = shelfH + t + P.spacerAbove;
                part('spacer', 'Spacer', 'carcass', boxOf(spacer, depth, [low, top]), 'boards', ['front', 'top']);
                if (door.hinge === 'right')
                    s1 = spacer[0];
                else
                    s0 = spacer[1];
            }
            const runners = requiredProduct(context, 'pullOut').kind('pullOutRunners');
            part('pullOutShelf', 'Pull-out shelf', 'carcass', boxOf([s0 + runners.clearance, s1 - runners.clearance], fromWall(carcassFront - runners.length, carcassFront), [shelfH, shelfH + t]), 'shelves', FRONT);
            const above = shelfH + t + P.machineHeight;
            for (let j = 0; j < P.shelvesAbove; j++) {
                adjustableShelf(Math.round(above + ((high - above) * j) / P.shelvesAbove));
            }
        };
        const grid = shelf.grid;
        if (grid && !sink && !fridge) {
            const placed = new Set();
            for (const item of carcass.boxes) {
                if (item.type !== 'cabinet' || hasTag(item, 'doorDrawers', ...PULL_OUT))
                    continue;
                const { bottom: low, top: high } = clearAround(item.h[0], item.h[1]);
                for (let k = Math.max(1, Math.floor((low - grid.from) / grid.pitch) + 1); grid.from + k * grid.pitch <= high; k++) {
                    const top = grid.from + k * grid.pitch;
                    if (top - t <= low || placed.has(top))
                        continue;
                    placed.add(top);
                    if (k % grid.fixedEvery === 0)
                        fixedShelf(top, 0);
                    else
                        adjustableShelf(top - half);
                }
            }
            if (!isWhole((h1 - grid.from) / grid.pitch)) {
                warn(`${carcass.name}: the top ${h1} is not on the shelf grid (${grid.from} + k × `
                    + `${grid.pitch}).`);
            }
        }
        else if (!sink && !fridge) {
            for (const item of carcass.boxes) {
                if (item.type !== 'cabinet' || hasTag(item, 'doorDrawers'))
                    continue;
                const { bottom: low, top: high } = clearAround(item.h[0], item.h[1]);
                if (hasTag(item, ...PULL_OUT)) {
                    pullOutShelf(item, low, high);
                    continue;
                }
                const gaps = item.gaps ?? { top: 0, bottom: 0 };
                const frontHeight = item.h[1] - item.h[0] - gaps.top - gaps.bottom;
                const row = (shelf.perDoor ?? []).find(each => each.frontUpTo === undefined
                    || frontHeight <= each.frontUpTo);
                if (!row) {
                    warn(`${placeOf(item)}: the front's height ${frontHeight} is over the last row of `
                        + `settings.shelf.perDoor.`, item.index);
                    continue;
                }
                for (let j = 1; j <= row.count; j++) {
                    adjustableShelf(Math.round(low + ((high - low) * j) / (row.count + 1)));
                }
            }
        }
        const pullOut = out.find(each => each.kind === 'pullOutShelf')?.body.box;
        const of = (kinds) => out.filter(each => kinds.includes(each.kind)).map(each => each.body.box);
        return {
            bodies: out.map(each => each.body), clearAround, ...(pullOut ? { pullOut } : {}),
            shelves: of(['adjustableShelf', 'fixedShelf', 'pullOutShelf']),
            adjustable: of(['adjustableShelf'])
        };
    };
    /* ---- the fronts and what opens behind them ---- */
    /** a front's handle (hardware.handle), by its edge; its holes through the front */
    const handle = (to, item, x, h) => {
        const layout = settings.hardwareLayout?.handle;
        const at = item.handle;
        if (!layout || !at)
            return;
        const lying = at === 'top' || at === 'bottom';
        const px = lying ? (x[0] + x[1]) / 2 : at === 'left' ? x[0] + layout.fromEdge
            : x[1] - layout.fromEdge;
        const ph = lying ? (at === 'top' ? h[1] - layout.fromEdge : h[0] + layout.fromEdge)
            : Math.min(h[0] + layout.fromBottom, (h[0] + h[1]) / 2);
        const hand = at === 'top' || at === 'bottom' ? 'lying' : at;
        fit(to, 'handle', [px, -frontFace, ph], 'handles', of => of.kind('cupHandle').shape(hand, frontThickness));
    };
    /** a module's front, less its gaps, in the plane of the fronts: a shaker's frame round a
        recessed panel, else one board; its handle; how it moves */
    const front = (to, item) => {
        const open = hasTag(item, 'open');
        if (!FRONT_TYPES.includes(item.type) || (open ? item.type !== 'drawer' : !item.gaps))
            return;
        const gaps = open || !item.gaps ? { left: 0, right: 0, top: 0, bottom: 0 } : item.gaps;
        const opening = openingOf(item);
        const x = [item.x[0] + gaps.left, item.x[1] - gaps.right];
        const h = [item.h[0] + gaps.bottom, item.h[1] - gaps.top];
        const y = fromWall(frontFace - frontThickness, frontFace);
        const hand = HINGED.includes(opening) ? item.hinge : undefined;
        const made = {
            component: item, group: G.group, ...(item.carcass ? { carcass: item.carcass } : {}), x, h,
            opening, open, ...(hand ? { hand } : {}), hinges: [], bumpers: 0
        };
        fronts.push(made);
        frontOf.set(item, made);
        if (x[1] - x[0] <= 0 || h[1] - h[0] <= 0)
            warn(`${placeOf(item)}: the gaps leave no front.`, item.index);
        if (open)
            return;
        const use = item.type === 'cabinet' ? 'cabinet' : 'drawer';
        const box = boxOf(x, y, h);
        const cut = piece(use, box, {
            kind: 'front', name: 'Front', item, ...(hand ? { hand } : {}), front: true, edges: SIDES
        });
        if (boards.lacquered(use))
            lacquer(cut, LACQUERED.front, SIDES);
        const node = draft('front', 'Front', 'front', box);
        if (opening === 'door' && item.hinge) {
            const left = item.hinge === 'left';
            const hinge = requiredProduct(context, 'hinge').kind('hinge');
            node.movers = [{
                    id: 'door', pivot: [left ? 0 : x[1] - x[0], y[0] - y[1], 0], axis: [0, 0, 1],
                    sign: left ? -1 : 1, travel: hinge.openingAngle
                }];
            node.moves = 'door';
        }
        else if (opening === 'fridge')
            node.moves = hasTag(item, 'freezer') ? 'freezer' : 'fridge';
        else if (opening === 'dishwasher')
            node.moves = 'door';
        to.children.push(node);
        const frame = boards.frameWidth(use);
        const panel = (part) => { board(node, use, part, 'doorsAndDrawers'); };
        const framed = frame > 0 && x[1] - x[0] > 2 * frame + FRAMED_PANEL_LEAST
            && h[1] - h[0] > 2 * frame + FRAMED_PANEL_LEAST;
        if (!framed)
            panel(box);
        else {
            panel(boxOf(x, y, [h[1] - frame, h[1]]));
            panel(boxOf(x, y, [h[0], h[0] + frame]));
            panel(boxOf([x[0], x[0] + frame], y, [h[0] + frame, h[1] - frame]));
            panel(boxOf([x[1] - frame, x[1]], y, [h[0] + frame, h[1] - frame]));
            panel(boxOf([x[0] + frame, x[1] - frame], [(y[0] + y[1]) / 2, y[1]], [h[0] + frame, h[1] - frame]));
        }
        for (const body of node.bodies)
            if (body.form === 'board')
                body.grain = 'h';
        handle(node, item, x, h);
    };
    /** drawers behind a door: a spacer on the hinges' side, boxes of drawerBox board on ball
        runners, as deep as the group's runner, before the hinge's post */
    const doorDrawers = (carcass, item, to, node) => {
        const S = settings.doorDrawers;
        if (S === undefined)
            throw new Error('cabinets: settings.doorDrawers: none');
        const tb = boards.thickness('drawerBox');
        const right = item.hinge === 'right';
        if (!(right ? item.x[1] === carcass.x[1] : item.x[0] === carcass.x[0])) {
            warn(`${placeOf(item)}: drawers behind the door: the door must reach the carcass's side on `
                + `its hinges' side.`, item.index);
            return;
        }
        const chosen = runnerOf(context, G.group);
        const runners = context.catalog.product(chosen.product, chosen.chosen).kind('ballRunners');
        const y1 = carcassFront - requiredProduct(context, 'hinge').kind('hinge').post;
        if (runners.length > y1 - carcassBack) {
            warn(`${placeOf(item)}: the runner ${chosen.product} ${runners.length} does not fit in `
                + `${y1 - carcassBack}.`, item.index);
            return;
        }
        const { bottom: low, top: high } = clearOf(item);
        const spacer = right ? [carcass.x[1] - 2 * t, carcass.x[1] - t]
            : [carcass.x[0] + t, carcass.x[0] + 2 * t];
        board(node, 'carcass', boxOf(spacer, fromWall(carcassBack, y1), [low, high]), 'boards', { kind: 'spacer', name: 'Spacer', carcass, edges: ['front'] });
        const x0 = (right ? carcass.x[0] + t : spacer[1]) + runners.clearance;
        const x1 = (right ? spacer[0] : carcass.x[1] - t) - runners.clearance;
        const y0 = y1 - runners.length;
        const pitch = (high - low) / S.count;
        const made = frontOf.get(item);
        if (made) {
            made.doorDrawers = {
                count: S.count, runnerLength: runners.length, width: x1 - x0, height: tb + S.sideHeight
            };
        }
        const cut = (kind, name, edges) => ({ kind, name: `${name} of a drawer behind the door`, carcass, ...(edges ? { edges } : {}) });
        for (let j = 0; j < S.count; j++) {
            const h = Math.round(low + S.lift + j * pitch);
            const top = h + tb + S.sideHeight;
            const next = j + 1 < S.count ? Math.round(low + S.lift + (j + 1) * pitch) : high;
            if (top > next) {
                warn(`${placeOf(item)}: the drawer behind the door ${j + 1} (${tb + S.sideHeight}) does `
                    + `not fit under the next board.`, item.index);
            }
            const box = draft('drawer', 'Drawer behind the door', 'drawer', boxOf([x0, x1], fromWall(y0, y1), [h, top]));
            slides(box, runners.extension, 'door');
            board(box, 'drawerBox', boxOf([x0, x1], fromWall(y1 - tb, y1), [h, top]), 'drawers', cut('doorDrawerFront', 'Front', ['left', 'right']));
            board(box, 'drawerBox', boxOf([x0 + tb, x1 - tb], fromWall(y0, y1 - tb), [h, h + tb]), 'drawers', cut('doorDrawerBottom', 'Bottom'));
            for (const sx of [x0, x1 - tb]) {
                board(box, 'drawerBox', boxOf([sx, sx + tb], fromWall(y0, y1 - tb), [h, top]), 'drawers', cut('doorDrawerSide', 'Side'));
            }
            board(box, 'drawerBox', boxOf([x0 + tb, x1 - tb], fromWall(y0, y0 + tb), [h + tb, top]), 'drawers', cut('doorDrawerBack', 'Back'));
            box.children.push(product('runner', 'runner', chosen, [x0, -y0, h], 'hardware', of => of.kind('ballRunners').shape(x1 - x0)));
            to.children.push(box);
        }
    };
    /** a drawer of board: a box of drawerBox board on the group's runner, as long as it */
    const boardDrawer = (carcass, item, to, made) => {
        const B = settings.drawers?.board;
        if (B === undefined)
            throw new Error('cabinets: settings.drawers.board: none');
        const tb = boards.thickness('drawerBox');
        const depth = carcassFront - carcassBack;
        const chosen = runnerOf(context, G.group);
        const runners = context.catalog.product(chosen.product, chosen.chosen).kind('ballRunners');
        if (runners.length > depth - B.setback - B.backClearance) {
            warn(`${placeOf(item)}: the runner ${chosen.product} ${runners.length} does not fit in `
                + `${depth - B.setback - B.backClearance}.`, item.index);
            return;
        }
        const x0 = carcass.x[0] + t + runners.clearance;
        const x1 = carcass.x[1] - t - runners.clearance;
        const y1 = carcassFront - B.setback;
        const y0 = y1 - runners.length;
        const h = item.h[0] + (item.h[0] === carcass.h[0] ? t : 0) + B.lift;
        const top = h + tb + B.sideHeight;
        if (item.clear && top > item.clear.top) {
            warn(`${placeOf(item)}: the drawer's box reaches ${top}, over the board above it.`, item.index);
        }
        slides(to, runners.extension);
        made.drawer = {
            system: 'board', bins: false, inner: false,
            board: { runnerLength: runners.length, width: x1 - x0, height: tb + B.sideHeight }
        };
        const seen = made.open ? ['front'] : [];
        board(to, 'drawerBox', boxOf([x0, x1], fromWall(y0, y1), [h, h + tb]), 'drawers', { kind: 'drawerBottom', name: 'Drawer bottom', carcass, edges: seen });
        for (const sx of [x0, x1 - tb]) {
            board(to, 'drawerBox', boxOf([sx, sx + tb], fromWall(y0, y1), [h + tb, top]), 'drawers', { kind: 'drawerSide', name: 'Drawer side', carcass, edges: seen });
        }
        const ends = [[y1 - tb, y1], [y0, y0 + tb]];
        for (const [b0, b1] of ends) {
            board(to, 'drawerBox', boxOf([x0 + tb, x1 - tb], fromWall(b0, b1), [h + tb, top]), 'drawers', { kind: 'drawerEnd', name: 'Drawer front and back', carcass });
        }
        to.children.push(product('runner', 'runner', chosen, [x0, -y0, h], 'hardware', of => of.kind('ballRunners').shape(x1 - x0)));
    };
    /** what a front has inside its carcass: a door its hinges and the bumpers opposite them,
        drawers behind it; a drawer its box (of a system, or of board), bins, an inner drawer */
    const inside = (carcass, item, to, node, carcassMade) => {
        const made = frontOf.get(item);
        if (!made)
            return;
        const opening = openingOf(item);
        const reaches = item.hinge === 'left' ? item.x[0] === carcass.x[0] : item.x[1] === carcass.x[1];
        const gap = frontFace - frontThickness - carcassFront;
        if (opening === 'door') {
            const hinge = requiredProduct(context, 'hinge').kind('hinge');
            if (!reaches && item.hinge) {
                const px = item.hinge === 'left' ? item.x[0] : item.x[1] - t;
                board(node, 'carcass', boxOf([px, px + t], fromWall(carcassFront - hinge.post, carcassFront), [Math.max(item.h[0], carcass.h[0] + t), Math.min(item.h[1], carcass.h[1] - t)]), 'boards', { kind: 'hingePost', name: 'Hinge post', carcass, edges: ['front'], hand: item.hinge });
            }
            const pin = requiredProduct(context, 'shelfPin').kind('shelfPin');
            const depth = carcassFront - carcassBack;
            const pins = carcassMade.adjustable.flatMap(shelf => [settings.shelf.pins.fromFront, depth - settings.shelf.pins.fromBack]
                .map(fromFront => pin.hole(fromFront, shelf.h[0])));
            const hinges = hinge.heights(made.h, carcassMade.shelves.map(shelf => (shelf.h[0] + shelf.h[1]) / 2), t, pins);
            if (hinges === undefined) {
                warn(`${placeOf(item)}: the front's height ${made.h[1] - made.h[0]} is over the last row `
                    + `of the hinge's perDoor (${settings.hardware.hinge?.product}).`, item.index);
                return;
            }
            const right = item.hinge === 'right';
            const side = right ? item.x[1] - t : item.x[0] + t;
            const edge = right ? side - made.x[1] : made.x[0] - side;
            const other = right ? carcass.x[0] + t / 2 : carcass.x[1] - t / 2;
            const bumpers = right ? item.x[0] === carcass.x[0] : item.x[1] === carcass.x[1];
            const hand = right ? 'right' : 'left';
            made.hinges = hinges;
            for (const at of hinges) {
                fit(to, 'hinge', [side, -carcassFront, at], 'hardware', of => of.kind('hinge').shape(hand, gap, edge));
                if (bumpers) {
                    fit(node, 'bumper', [other, -carcassFront, at], 'hardware', of => of.kind('bumper').shape(gap));
                    made.bumpers++;
                }
            }
            if (hasTag(item, 'doorDrawers'))
                doorDrawers(carcass, item, to, node);
            return;
        }
        if (opening !== 'drawer')
            return;
        if (settings.drawers?.board !== undefined) {
            boardDrawer(carcass, item, to, made);
            return;
        }
        const frontHeight = made.h[1] - made.h[0];
        const role = frontHeight > (settings.drawers?.drawerMUpTo ?? 0) ? 'drawer'
            : 'drawerM';
        const system = requiredProduct(context, role).kind('drawerSystem');
        const tb = boards.thickness('drawerBox');
        const innerX0 = carcass.x[0] + t;
        const width = carcass.x[1] - carcass.x[0] - 2 * t;
        const depth = carcassFront - carcassBack;
        const SIZE = { drawer: 'D', drawerM: 'M', innerDrawer: '' };
        /** a drawer of a system at its bottom h: its boards (bottom, back) and its metal */
        const drawerOf = (into, kind, of, h) => {
            const names = ['Drawer bottom', kind === 'innerDrawer' ? 'Inner drawer back'
                    : `Drawer back ${SIZE[kind]}`];
            of.drawerBox(false, width, tb).boards.forEach((part, j) => {
                board(into, 'drawerBox', boxOf([innerX0 + part.x[0], innerX0 + part.x[1]], fromWall(carcassBack + part.y[0], carcassBack + part.y[1]), [h + part.h[0], h + part.h[1]]), 'drawers', {
                    kind: j ? 'drawerBack' : 'drawerBottom', name: itemAt(names, j ? 1 : 0), carcass,
                    inner: kind === 'innerDrawer'
                });
            });
            fit(into, kind, [innerX0, -carcassBack, h], 'drawers', product => product.kind('drawerSystem').shape(width, depth));
        };
        const onBottom = item.h[0] === carcass.h[0];
        const bottomH = item.h[0] + (onBottom ? t : 0) + system.drawerBox(onBottom, width, tb).lift;
        made.drawer = { system: role, bins: hasTag(item, 'bins'), inner: hasTag(item, 'innerDrawer') };
        slides(to, system.extension);
        drawerOf(to, role, system, bottomH);
        if (hasTag(item, 'bins') && settings.hardware.bins) {
            fit(to, 'bins', [innerX0, -carcassBack, bottomH + tb], 'drawers', of => of.kind('bins').shape(width, depth));
        }
        if (hasTag(item, 'innerDrawer')) {
            const innerSystem = requiredProduct(context, 'innerDrawer').kind('drawerSystem');
            const h = bottomH + system.innerLift(innerSystem);
            const inner = draft('innerDrawer', 'Inner drawer', 'drawer', boxOf([innerX0, innerX0 + width], fromWall(carcassBack, carcassFront), [h, item.h[1]]));
            slides(inner, innerSystem.extension, 'drawer', 'innerDrawer');
            drawerOf(inner, 'innerDrawer', innerSystem, h);
            to.children.push(inner);
        }
    };
    /* ---- what runs along the group ---- */
    /** a strip's back strips at the carcasses' backs, cut as the carcasses beside it (upright) or
        under it (lying) */
    const backStrips = (to, item) => {
        const [x0, x1] = item.x;
        const [h0, h1] = item.h;
        const upright = h1 - h0 > x1 - x0;
        const depth = settings.strip?.depth ?? 0;
        const beside = upright ? G.carcasses.filter(c => (c.x[0] === x1 || c.x[1] === x0)
            && c.h[0] < h1 && c.h[1] > h0) : [];
        const under = upright ? []
            : G.carcasses.filter(c => c.h[1] === h0 && c.x[0] < x1 && c.x[1] > x0)
                .sort((a, b) => a.x[0] - b.x[0]);
        let spans = upright ? [[h0, h1]] : [[x0, x1]];
        if (under.length)
            spans = under.map(c => [Math.max(x0, c.x[0]), Math.min(x1, c.x[1])]);
        if (beside.length) {
            const stacked = beside.filter(c => beside.some(u => u.h[0] === c.h[1] && u.x[0] === c.x[0]));
            const joints = [...new Set(stacked.map(c => c.h[1]))].sort((a, b) => a - b);
            const ends = [Math.max(h0, Math.min(...beside.map(c => c.h[0]))), ...joints,
                Math.min(h1, Math.max(...beside.map(c => c.h[1])))];
            spans = ends.slice(0, -1).map((a, k) => [a, itemAt(ends, k + 1)]);
            if (!G.island)
                counts.wallBrackets += spans.length - 1;
            const length = (carcasses) => carcasses.reduce((sum, c) => sum + Math.min(c.h[1], h1) - Math.max(c.h[0], h0), 0);
            const left = beside.filter(c => c.x[1] === x0);
            const right = beside.filter(c => c.x[0] === x1);
            counts.screwed += length(left.length ? left : right);
            if (left.length)
                counts.fromInside += length(right);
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
    const seenSides = (item) => {
        const over = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0;
        const by = {
            top: other => other.h[0] === item.h[1] && over(other.x, item.x),
            bottom: other => other.h[1] === item.h[0] && over(other.x, item.x),
            left: other => other.x[1] === item.x[0] && over(other.h, item.h),
            right: other => other.x[0] === item.x[1] && over(other.h, item.h)
        };
        return SIDES.filter(side => G.items.some(other => FRONT_TYPES.includes(other.type)
            && openingOf(other) !== 'fixed' && by[side](other)));
    };
    /** a front panel's piece: banded where it is seen, a lacquered one lacquered there */
    const frontPanel = (box, item) => {
        const sides = seenSides(item);
        const made = piece('frontPanel', box, {
            kind: 'frontPanel', name: `Front panel ${boards.thickness('frontPanel')}`, item, edges: sides
        });
        if (boards.lacquered('frontPanel')) {
            const n = (runs) => made.edges.filter(edge => edge.along === runs).length;
            lacquer(made, made.size[0] >= made.size[1] ? { long: n(0), short: n(1) }
                : { long: n(1), short: n(0) }, sides);
        }
    };
    const alongs = [];
    const topItem = G.items.find(item => item.type === 'worktop');
    const worktopSettings = settings.worktop;
    if (topItem && worktopSettings) {
        const use = G.island ? 'islandWorktop' : 'worktop';
        const reach = frontFace + worktopSettings.overhang;
        G.worktop = { fromWall: [0, reach], h: topItem.h, use };
        const has = boards.depth(use);
        if (reach > has)
            warn(`Group ${G.group}: the worktop is ${reach} deep, its board `
                + `${boards.key(use)} ${has}.`);
    }
    const worktop = G.worktop;
    /** the cut-outs in the worktop: for the sink and the hob of a base carcass, centred on it */
    const cutouts = [];
    if (worktop) {
        for (const carcass of G.carcasses.filter(each => each.base)) {
            for (const purpose of WORKTOP_CUTOUTS.filter(flag => carcass.flags.includes(flag))) {
                const at = settings.cutouts?.[purpose];
                const of = productOfRole(context, purpose);
                const middle = (carcass.x[0] + carcass.x[1]) / 2;
                if (!at || !of) {
                    warn(`${carcass.name}: no ${purpose} (settings.appliances.${purpose}) or no `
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
    /** a worktop as boxes round its cut-outs */
    const worktopBoards = (to, use) => {
        const { x: [x0, x1], y: [py0, py1], h } = to.box;
        const holes = cutouts.filter(cut => cut.x[0] >= x0 && cut.x[1] <= x1);
        const ends = [x0, x1, ...holes.flatMap(cut => [cut.x[0], cut.x[1]])];
        const xs = [...new Set(ends)].sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k++) {
            const a = itemAt(xs, k);
            const b = itemAt(xs, k + 1);
            let y = py1;
            const over = holes.filter(cut => cut.x[0] <= a && cut.x[1] >= b)
                .sort((p, q) => p.fromWall[0] - q.fromWall[0]);
            for (const hole of over) {
                board(to, use, boxOf([a, b], [-hole.fromWall[0], y], h));
                y = -hole.fromWall[1];
            }
            board(to, use, boxOf([a, b], [py0, y], h));
        }
    };
    /* a worktop's and an end panel's edges the room sees: the front; an island's back; a
       worktop's end over an end panel, or banded all round; less what its maker finishes */
    const onlySpaces = (a, b) => G.items.every(item => item.type === 'space'
        || item.x[1] <= a || item.x[0] >= b || (worktop !== undefined && topItem !== undefined
        && item.h[0] >= topItem.h[0]));
    const endPanels = G.items.filter(item => item.type === 'endPanel');
    const endPanelAt = {
        left: item => endPanels.some(panel => panel.x[0] >= item.x[0]
            && onlySpaces(item.x[0], panel.x[0])),
        right: item => endPanels.some(panel => panel.x[1] <= item.x[1]
            && onlySpaces(panel.x[1], item.x[1]))
    };
    const topPiece = (use, box, item) => {
        const end = item.type === 'endPanel';
        const seen = ['front'];
        if (G.island || (!end && hasTag(item, 'banded')))
            seen.push('back');
        if (!end)
            seen.push(...ENDS.filter(side => endPanelAt[side](item) || hasTag(item, 'banded')));
        const factory = boards.factoryEdges(use);
        const made = piece(use, box, {
            kind: end ? 'endPanel' : 'worktop', name: end ? 'End panel' : 'Worktop', item,
            edges: seen.filter(side => !factory.includes(side))
        });
        made.factoryEdges = seen.filter(side => factory.includes(side));
        return made;
    };
    const topPieces = [];
    for (const item of G.items) {
        const [x0, x1] = item.x;
        const [h0, h1] = item.h;
        const width = x1 - x0;
        const height = h1 - h0;
        if (item.type === 'worktop' && worktop) {
            const use = worktop.use;
            const node = draft('worktop', 'Worktop', 'worktop', boxOf(item.x, fromWall(worktop.fromWall[0], worktop.fromWall[1]), item.h), item);
            const made = topPiece(use, node.box, item);
            worktopBoards(node, use);
            for (const body of node.bodies) {
                if (body.form === 'board') {
                    body.piece = made;
                    body.grain = 'x';
                }
            }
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
        }
        else if (item.type === 'endPanel') {
            if (!worktop || !worktopSettings) {
                warn(`Group ${G.group}: an end panel with no worktop on it.`, item.index);
                continue;
            }
            const y0 = worktop.fromWall[0] + (G.island ? worktopSettings.endPanelOverhang : 0);
            const y1 = worktop.fromWall[1] - worktopSettings.endPanelOverhang;
            const use = G.island ? 'islandEndPanel' : 'endPanel';
            const node = draft('endPanel', 'End panel', 'endPanel', boxOf(item.x, fromWall(y0, y1), item.h), item);
            whole(node, use);
            const made = topPiece(use, node.box, item);
            for (const body of node.bodies) {
                if (body.form === 'board') {
                    body.piece = made;
                    body.grain = 'h';
                }
            }
            alongs.push(node);
        }
        else if (item.type === 'wallPanel') {
            const covered = G.items.some(other => other !== item && other.type !== 'space'
                && other.h[0] === h1 && other.x[0] < x1 && other.x[1] > x0);
            const thickness = boards.thickness('wallPanel');
            const node = draft('wallPanel', 'Wall panel', 'wallPanel', boxOf(item.x, fromWall(0, thickness), item.h), item);
            whole(node, 'wallPanel', {
                kind: 'wallPanel', name: `Wall panel ${thickness}`, item, edges: covered ? [] : ['top']
            });
            alongs.push(node);
        }
        else if (item.type === 'plasterboard') {
            const P = settings.plasterboard;
            if (P === undefined)
                throw new Error('cabinets: settings.plasterboard: none');
            const node = draft('plasterboard', 'Plasterboard casing', 'plasterboard', boxOf(item.x, fromWall(0, P.depth), item.h), item);
            node.bodies.push({ form: 'box', box: node.box, material: 'plasterWhite',
                layer: 'plasterboard' });
            const long = Math.max(width, height);
            const short = Math.min(width, height);
            piece(undefined, node.box, { kind: 'plasterboard', name: 'Plasterboard - face', item, size: [short, long] });
            piece(undefined, node.box, { kind: 'plasterboard', name: 'Plasterboard - side', item, size: [P.depth, long] });
            counts.udProfileLength += 2 * long;
            counts.cdProfileLength += long + (Math.ceil(long / P.studSpacing) + 1) * (P.depth + short);
            counts.plasterEdgeLength += long;
            alongs.push(node);
        }
        else if (item.type === 'strip') {
            const depth = settings.strip?.depth ?? 0;
            const upright = height > width;
            const node = draft('strip', upright ? 'Front strip' : 'Horizontal front strip', 'strip', boxOf(item.x, fromWall(frontFace - depth, frontFace), item.h), item);
            const made = whole(node, 'strip', {
                kind: 'strip', item,
                name: `${upright ? 'Front strip' : 'Horizontal front strip'} ${boards.thickness('strip')} `
                    + `on edge (depth ${depth})`
            });
            if (made && boards.lacquered('strip'))
                lacquer(made, LACQUERED.strip, ['front']);
            if (item.carcass === undefined)
                backStrips(node, item);
            alongs.push(node);
        }
        else if (item.type === 'plinth') {
            const node = draft('plinth', 'Plinth', 'plinth', boxOf(item.x, fromWall(plinthFace - boards.thickness('plinth'), plinthFace), item.h), item);
            const made = whole(node, 'plinth', { kind: 'plinth', name: 'Plinth', item });
            if (made && boards.lacquered('plinth'))
                lacquer(made, LACQUERED.plinth, []);
            alongs.push(node);
        }
        else if (item.type === 'frontPanel' && item.carcass === undefined) {
            const node = draft('frontPanel', 'Front panel', 'frontPanel', boxOf(item.x, fromWall(frontFace - boards.thickness('frontPanel'), frontFace), item.h), item);
            whole(node, 'frontPanel');
            frontPanel(node.box, item);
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
        const node = draft('islandBackPanel', 'Island back panel', 'islandBackPanel', boxOf([x0, x1], fromWall(carcassBack - thickness, carcassBack), [0, tops]));
        whole(node, 'frontPanel', { kind: 'islandBackPanel', name: `Island back panel ${thickness}` });
        alongs.push(node);
    }
    /* ---- the carcasses, their modules, their appliances; a dishwasher's bay ---- */
    const covers = (item, carcass) => item.column <= carcass.column
        && item.column + item.span - 1 >= carcass.column + carcass.span - 1;
    const units = [];
    const feetOf = (role) => settings.appliances[role]?.feetHeight ?? 0;
    const heightsAt = (heights, at) => ({
        ...(heights.feetHeight !== undefined ? { feetHeight: heights.feetHeight } : {}),
        body: [heights.body[0] + at, heights.body[1] + at],
        ...(heights.fascia ? { fascia: [heights.fascia[0] + at, heights.fascia[1] + at] } : {}),
        ...(heights.door ? { door: [heights.door[0] + at, heights.door[1] + at] } : {})
    });
    for (const carcass of G.carcasses) {
        const node = draft(carcass.name, `Carcass ${carcass.name}`, 'carcass', boxOf(carcass.x, fromWall(carcassBack, carcassFront), carcass.h));
        const carcassMade = carcassBoards(carcass);
        const middle = (carcass.x[0] + carcass.x[1]) / 2;
        node.bodies.push(...carcassMade.bodies);
        for (const member of carcass.members) {
            member.clear = carcassMade.clearAround(member.h[0], member.h[1]);
        }
        /* shelf pins under the adjustable shelves, at the front and the back of both sides */
        const pins = settings.shelf.pins;
        for (const shelf of carcassMade.adjustable) {
            const sides = [['left', carcass.x[0] + t], ['right', carcass.x[1] - t]];
            for (const [hand, side] of sides) {
                for (const y of [carcassBack + pins.fromBack, carcassFront - pins.fromFront]) {
                    fit(node, 'shelfPin', [side, -y, shelf.h[0]], 'shelves', of => of.kind('shelfPin').shape(hand));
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
            fit(node, 'pullOut', [x0, -carcassFront, h0], 'hardware', of => of.kind('pullOutRunners').shape(x1 - x0, x0 - left, right - x1));
        }
        for (const member of carcass.members) {
            if (BOX_TYPES.includes(member.type)) {
                const name = member.type.charAt(0).toUpperCase() + member.type.slice(1);
                const module = draft(member.type, name, 'module', boxOf(member.x, fromWall(carcassBack, carcassFront), member.h), member);
                front(module, member);
                inside(carcass, member, module, node, carcassMade);
                /* a pull-out shelf: the shelf and the machine on it slide out together, after the door */
                const role = PULL_OUT.find(tag => hasTag(member, tag));
                if (role && pullOut) {
                    const P = settings.pullOutShelf;
                    const at = node.bodies.findIndex(body => body.box === pullOut);
                    const shelf = draft('pullOut', 'Pull-out shelf', 'drawer', boxOf(pullOut.x, pullOut.y, [pullOut.h[0], Math.min(pullOut.h[1] + (P?.machineHeight ?? 0), member.h[1])]));
                    slides(shelf, requiredProduct(context, 'pullOut').kind('pullOutRunners').extension, 'door');
                    if (at >= 0)
                        shelf.bodies.push(...node.bodies.splice(at, 1));
                    if (settings.appliances[role]) {
                        shelf.children.push(appliance(role, [(pullOut.x[0] + pullOut.x[1]) / 2, pullOut.y[0] + MACHINE_SETBACK,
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
                    module.children.push(appliance(role, [(member.x[0] + member.x[1]) / 2, -carcassFront, floor], role, of => of.kind('builtIn').shape(feet)));
                    const heights = requiredProduct(context, role).kind('appliance').heights(feet);
                    member.appliance = heightsAt(heights, floor);
                }
                node.children.push(module);
            }
            else if (member.type === 'frontPanel') {
                const panel = draft('frontPanel', 'Front panel', 'frontPanel', boxOf(member.x, fromWall(carcassFront, panelFace), member.h), member);
                whole(panel, 'frontPanel');
                frontPanel(panel.box, member);
                node.children.push(panel);
            }
        }
        /* a fridge-freezer on the bottom board, its doors carried by the fronts */
        if (carcass.flags.includes('fridge') && settings.appliances.fridgeFreezer) {
            const door = carcass.boxes.find(item => hasTag(item, 'fridge', 'freezer'));
            const hand = door?.hinge === 'left' ? 'left' : 'right';
            const floor = carcass.h[0] + t;
            node.children.push(appliance('fridgeFreezer', [middle, -carcassFront, floor], 'fridge', of => of.kind('fridgeFreezer').shape(hand)));
            const fridge = requiredProduct(context, 'fridgeFreezer').kind('appliance');
            const heights = heightsAt(fridge.heights(0), floor);
            for (const item of carcass.boxes.filter(each => hasTag(each, 'fridge', 'freezer'))) {
                item.appliance = heights;
            }
        }
        /* the sink and the hob in their cut-outs; the tap behind the sink, the trap under it */
        for (const cut of cutouts.filter(each => each.carcass === carcass)) {
            if (!worktop)
                break;
            const x = (cut.x[0] + cut.x[1]) / 2;
            const y = (cut.fromWall[0] + cut.fromWall[1]) / 2;
            const top = worktop.h[1];
            node.children.push(appliance(cut.purpose, [x, -y, top], cut.purpose, of => (cut.purpose === 'sink' ? of.kind('sink').shape() : of.kind('hob').shape())));
            if (cut.purpose !== 'sink')
                continue;
            const tapFromBack = settings.installation?.sink?.tapFromBack ?? 0;
            node.children.push(appliance('sinkTap', [x, -(worktop.fromWall[0] + tapFromBack), top], 'sink', of => of.kind('standing').shape()));
            const trap = requiredProduct(context, 'trap').kind('trap');
            const layout = trap.layout(y);
            const drain = requiredProduct(context, 'sink').kind('sink').drain;
            if (!layout)
                warn(`${carcass.name}: the sink's drain is ${y} from the wall: too near for `
                    + `the trap.`);
            else {
                node.children.push(appliance('trap', [x + drain[0], -y + drain[1], top + drain[2]], 'trap', of => of.kind('trap').shape(layout)));
            }
        }
        /* a basin on the top over it, its tap over its tap's hole; its holes through the top */
        const basinCut = carcass.flags.includes('basin') && carcass.base ? settings.cutouts?.basin
            : undefined;
        const basinProduct = productOfRole(context, 'basin');
        if (basinCut && basinProduct && worktop) {
            const basin = basinProduct.kind('basin');
            const at = [middle, -(worktop.fromWall[0] + basinCut.fromBack), worktop.h[1]];
            node.children.push(appliance('basin', at, 'basin', of => of.kind('basin').shape()));
            const top = topPieces.find(each => each.box.x[0] <= middle && each.box.x[1] >= middle);
            if (!top)
                warn(`${carcass.name}: no top over it for the basin's holes.`);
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
                node.children.push(appliance('basinTap', [at[0] + tap[0], at[1] + tap[1], at[2] + tap[2]], 'basin', of => of.kind('standing').shape()));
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
            fit(node, 'plinthGrille', [middle, -plinthFace, grilleAt.fromFloor], 'plinth', of => of.kind('plinthGrille').shape(carcass.x[1] - carcass.x[0] - 2 * GRILLE_FROM_SIDE));
        }
        /* measured from what lies on the zero over its columns: the worktop, else the plasterboard */
        const parent = alongs.find(each => each.kind === 'worktop' && each.item
            && covers(each.item, carcass))
            ?? alongs.find(each => each.kind === 'plasterboard' && each.item
                && covers(each.item, carcass));
        (parent ? parent.children : units).push(node);
    }
    for (const item of G.items.filter(each => hasTag(each, 'dishwasher'))) {
        const bay = draft('dishwasher', 'Dishwasher bay', 'bay', boxOf(item.x, fromWall(carcassBack, frontFace), item.h), item);
        front(bay, item);
        if (settings.appliances.dishwasher) {
            const feet = feetOf('dishwasher');
            const machine = appliance('dishwasher', [(item.x[0] + item.x[1]) / 2, -carcassFront, feet], 'dishwasher', of => of.kind('standing').shape());
            const heights = requiredProduct(context, 'dishwasher').kind('appliance').heights(feet);
            item.appliance = heightsAt(heights, feet);
            if (worktop && topItem && machine.box.h[1] !== topItem.h[0]) {
                warn(`${placeOf(item)}: the dishwasher on its feet is ${machine.box.h[1]}, the worktop's `
                    + `underside ${topItem.h[0]}.`, item.index);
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
        units.push(appliance('hood', [(hob.x[0] + hob.x[1]) / 2, 0, hoodAt.bottomHeight], 'hood', of => of.kind('hood').shape(below, toCeiling)));
    }
    /* ---- the group's tree ---- */
    const children = [...alongs, ...units.sort((a, b) => a.box.x[0] - b.box.x[0])];
    const all = (drafts) => drafts.flatMap(each => [each, ...all(each.children)]);
    const every = all(children);
    const group = {
        id: `g${G.group}`, name: `G${G.group}${G.name ? ` · ${G.name}` : ''}`, kind: 'group',
        box: boxOf([0, G.length], [Math.min(-1, ...every.map(each => each.box.y[0])), 0], [0, Math.max(1, ...every.map(each => each.box.h[1]))]),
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
            if (into)
                holeIn(into, hole);
        }
    }
    for (const text of holeProblems(pieces))
        warn(text);
    return { node: nodeOf(group, [0, 0, 0]), pieces, fronts, counts };
}
/** ids unique among siblings: the kind, numbered when more */
function named(list) {
    const count = new Map();
    const seen = new Map();
    for (const each of list)
        count.set(each.id, (count.get(each.id) ?? 0) + 1);
    for (const each of list) {
        if ((count.get(each.id) ?? 0) > 1) {
            const n = (seen.get(each.id) ?? 0) + 1;
            seen.set(each.id, n);
            each.id = `${each.id}_${n}`;
        }
    }
    for (const each of list)
        named(each.children);
}
/* ================= THE MODEL: DRAFTS AS NODES ================= */
/** a draft as a node: its zero (its left, its back, its bottom) from its parent's; its extent and
    its bodies from its zero */
function nodeOf(each, parent) {
    const zero = [each.box.x[0], each.box.y[1], each.box.h[0]];
    const own = (box) => boxOf([box.x[0] - zero[0], box.x[1] - zero[0]], [box.y[0] - zero[1], box.y[1] - zero[1]], [box.h[0] - zero[2], box.h[1] - zero[2]]);
    const parts = each.bodies.map(body => {
        if (body.form === 'box') {
            return { form: 'box', box: own(body.box), material: body.material, layer: body.layer };
        }
        return {
            form: 'board', box: own(body.box), board: body.board, layer: body.layer,
            ...(body.grain ? { grain: body.grain } : {}),
            finished: body.piece ? finishedOf(body.box, body.piece) : []
        };
    });
    const data = {
        kind: each.kind, name: each.name, ...(each.layer ? { layer: each.layer } : {}), parts,
        ...(each.product ? { product: each.product } : {}),
        ...(each.shape ? { shape: each.shape } : {}),
        movers: each.movers, ...(each.moves ? { moves: each.moves } : {})
    };
    return {
        id: each.id, offset: [zero[0] - parent[0], zero[1] - parent[1], zero[2] - parent[2]], turn: 0,
        extent: own(each.box), data, children: each.children.map(child => nodeOf(child, zero))
    };
}
/* ================= WHAT LEAVES THE BUILD ================= */
function placedOf(item) {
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
function countsOf(groups, pieces, fronts, partial) {
    const items = groups.flatMap(group => group.items);
    const carcasses = groups.flatMap(group => group.carcasses);
    const n = (kind) => pieces.filter(each => each.kind === kind).length;
    const sum = (of) => fronts.reduce((total, each) => total + of(each), 0);
    const system = (role) => sum(each => (each.drawer?.system === role ? 1 : 0));
    const total = (of) => partial.reduce((all, each) => all + of(each), 0);
    const placed = {};
    for (const each of partial) {
        for (const role of [...HARDWARE_ROLES, ...APPLIANCE_ROLES]) {
            const count = each.placed[role];
            if (count)
                placed[role] = (placed[role] ?? 0) + count;
        }
    }
    const types = {};
    const tags = {};
    for (const item of items) {
        types[item.type] = (types[item.type] ?? 0) + 1;
        for (const tag of item.tags)
            tags[tag] = (tags[tag] ?? 0) + 1;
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
function assemble(design, catalog, ceilingHeight) {
    const stop = stops(design, catalog);
    if (stop.length)
        throw new Error(`cabinets: ${stop.join(' ')}`);
    const problems = [];
    const warn = (text, index, skipped = false) => {
        problems.push({ ...(index !== undefined ? { index } : {}), text, skipped });
    };
    const boards = boardsOf(design, catalog);
    const frontThickness = design.materials.cabinet !== undefined ? boards.thickness('cabinet')
        : design.materials.drawer !== undefined ? boards.thickness('drawer') : 0;
    const items = itemsOf(design, warn);
    const groups = layoutOf(design, items, boards, warn);
    const context = {
        design, settings: design.settings, boards, catalog, frontThickness, ceilingHeight
    };
    const assembled = groups.map(group => assembleGroup(group, context, warn));
    const pieceWorks = assembled.flatMap(each => each.pieces);
    const frontWorks = assembled.flatMap(each => each.fronts);
    /* each item as it leaves: one Placed, the same wherever it is named */
    const placedBy = new Map();
    const placed = (item) => {
        const known = placedBy.get(item);
        if (known)
            return known;
        const made = placedOf(item);
        placedBy.set(item, made);
        return made;
    };
    const carcassOf = (carcass) => ({
        name: carcass.name, group: carcass.group, column: carcass.column, span: carcass.span,
        x: carcass.x, h: carcass.h, kind: carcass.kind, onPlinth: carcass.floor, hung: carcass.hung,
        flags: carcass.flags, modules: carcass.boxes.map(placed), members: carcass.members.map(placed),
        grille: carcass.grille
    });
    const layoutGroups = groups.map(group => ({
        group: group.group, name: group.name,
        columns: group.widths.map((_, i) => [itemAt(group.columnX, i),
            itemAt(group.columnX, i + 1)]),
        island: group.island, depths: group.depths, components: group.items.map(placed),
        carcasses: group.carcasses.map(carcassOf), ...(group.worktop ? { worktop: group.worktop } : {})
    }));
    const pieces = pieceWorks.map(each => ({
        kind: each.kind, name: each.name, ...(each.use ? { use: each.use } : {}),
        ...(each.board ? { board: each.board } : {}), size: each.size, box: each.box, group: each.group,
        ...(each.carcass ? { carcass: each.carcass } : {}), place: each.place,
        ...(each.component ? { component: placed(each.component) } : {}), edges: each.edges,
        ...(each.lacquer ? { lacquer: each.lacquer } : {}), factoryEdges: each.factoryEdges,
        ...(each.hand ? { hand: each.hand } : {}), holes: each.holes,
        ...(each.holesFrom ? { holesFrom: each.holesFrom } : {}), cutouts: each.cutouts,
        inner: each.inner
    }));
    const fronts = frontWorks.map(each => ({
        component: placed(each.component), group: each.group,
        ...(each.carcass ? { carcass: each.carcass } : {}), x: each.x, h: each.h, opening: each.opening,
        open: each.open, ...(each.hand ? { hand: each.hand } : {}), hinges: each.hinges,
        bumpers: each.bumpers, ...(each.drawer ? { drawer: each.drawer } : {}),
        ...(each.doorDrawers ? { doorDrawers: each.doorDrawers } : {})
    }));
    return {
        layout: { groups: layoutGroups },
        model: assembled.map(each => each.node),
        making: { pieces, fronts,
            counts: countsOf(groups, pieceWorks, frontWorks, assembled.map(each => each.counts)) },
        problems
    };
}
export const cabinets = { vocabulary, read, fileText, assemble, placeLabel };
