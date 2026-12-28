// ts/src/room/docs.ts: room/docs, implemented. Its contract: api/room/docs.d.ts.
//
// In sections: the blocks; a front's name; the rows; the products; the docs file; the
// estimate; the notes; the module.
import * as v from 'valibot';
import { json } from '../core/json.js';
/* ================= THE BLOCKS ================= */
/** a block of its own for these kinds of piece, its code; in this order */
const BY_KIND = [
    ['fronts', 'FR', ['front']],
    ['strips', 'LI', ['strip']],
    ['plinths', 'CO', ['plinth']],
    ['frontPanels', 'PA', ['frontPanel', 'islandBackPanel']],
    ['wallPanels', 'PS', ['wallPanel']]
];
/** after the boards' blocks */
const BY_KIND_LAST = [
    ['worktops', 'BL', ['worktop']],
    ['endPanels', 'PK', ['endPanel']],
    ['plaster', 'GK', ['plasterboard']]
];
const KINDS_OWN = [...BY_KIND, ...BY_KIND_LAST].flatMap(each => each[2]);
/** every other piece by its board: the block named by the first of these uses its board has,
    its code */
const BY_USE = [['carcass', 'KO'], ['drawerBox', 'SZ'], ['backPanel', 'PL'], ['hobPanel', 'PP']];
/* ================= A FRONT'S NAME: WHAT IT DOES ================= */
function frontName(front) {
    if (front === undefined)
        return 'front';
    if (front.opening === 'fixed')
        return 'dummy front';
    if (front.opening === 'fridge' || front.opening === 'dishwasher') {
        return 'front on an appliance door';
    }
    if (front.opening === 'drawer')
        return front.drawer?.bins ? 'drawer, bins' : 'drawer';
    return front.doorDrawers ? 'door, drawers behind it' : 'door';
}
/* ================= THE ROWS ================= */
/** to 0.001 m² or m */
const thousandths = (value) => Math.round(value * 1000) / 1000;
/** the longer side first, its edges turned with it */
function longFirst(size, edges) {
    if (size[0] >= size[1])
        return { size, edges };
    return { size: [size[1], size[0]], edges: edges.map(edge => ({ ...edge,
            along: edge.along === 0 ? 1 : 0 })) };
}
/** the same pieces together, a row each: by name, the longest first */
function rowsOf(cuts) {
    const rows = new Map();
    for (const cut of cuts) {
        const { piece } = cut;
        const key = JSON.stringify([cut.name, piece.board ?? '', cut.size, cut.edges,
            piece.lacquer ?? '']);
        const row = rows.get(key) ?? { first: cut, count: 0, where: new Map(), cutouts: new Map() };
        row.count++;
        const at = piece.carcass ?? piece.place;
        row.where.set(at, (row.where.get(at) ?? 0) + 1);
        for (const cutout of piece.cutouts)
            row.cutouts.set(JSON.stringify(cutout), cutout);
        rows.set(key, row);
    }
    return [...rows.values()].map(({ first, count, where, cutouts }) => {
        const [a, b] = first.size;
        const banding = first.edges.reduce((sum, edge) => sum + edge.length, 0);
        return {
            name: first.name, ...(first.piece.board ? { board: first.piece.board } : {}),
            size: first.size, edges: first.edges,
            ...(first.piece.lacquer ? { lacquer: first.piece.lacquer } : {}), count,
            where: [...where].map(([at, times]) => (times > 1 ? `${at} ×${times}` : at)),
            cutouts: [...cutouts.values()], area: thousandths(a * b * count / 1e6),
            banding: thousandths(banding * count / 1000), cutting: thousandths((a + b) * count / 1000)
        };
    }).sort((first, second) => first.name.localeCompare(second.name)
        || second.size[0] - first.size[0] || second.size[1] - first.size[1]);
}
function blockOf(id, code, rows) {
    const boards = [...new Set(rows.map(row => row.board))];
    const [board] = boards;
    const sum = (of) => thousandths(rows.reduce((total, row) => total + of(row), 0));
    return { id, ...(boards.length === 1 && board !== undefined ? { board } : {}), code, rows,
        count: sum(row => row.count), area: sum(row => row.area), banding: sum(row => row.banding),
        cutting: sum(row => row.cutting) };
}
function cutList(pieces, fronts) {
    const frontOf = (piece) => fronts.find(front => piece.component !== undefined && front.component.index === piece.component.index
        && front.group === piece.group);
    const cut = (piece) => (piece.kind === 'front'
        ? { piece, name: frontName(frontOf(piece)), size: piece.size, edges: piece.edges }
        : { piece, name: piece.name, ...longFirst(piece.size, piece.edges) });
    const own = (list) => list.flatMap(([id, code, kinds]) => {
        const mine = pieces.filter(piece => kinds.includes(piece.kind));
        return mine.length ? [blockOf(id, code, rowsOf(mine.map(cut)))] : [];
    });
    /* every other piece by its board, a block named by the first use of that board */
    const rest = pieces.filter(piece => !KINDS_OWN.includes(piece.kind));
    const boards = [...new Set(rest.map(piece => piece.board))];
    const byBoard = boards.map(board => {
        const mine = rest.filter(piece => piece.board === board);
        const uses = mine.flatMap(piece => (piece.use ? [piece.use] : []));
        const [id, code] = BY_USE.find(([use]) => uses.includes(use)) ?? [uses[0] ?? 'other', 'XX'];
        return { order: BY_USE.findIndex(([use]) => use === id), block: blockOf(id, code, rowsOf(mine.map(cut))) };
    }).sort((first, second) => first.order - second.order).map(each => each.block);
    return [...own(BY_KIND), ...byBoard, ...own(BY_KIND_LAST)];
}
/* ================= THE PRODUCTS ================= */
/** every product standing in a room (fixtures, lamps, the cabinets' hardware and appliances),
    where each stands (its node's path); a product with its options as the catalog makes it once:
    the same, one */
function placedOf(nodes) {
    const found = new Map();
    const walk = (node, above) => {
        const path = above ? `${above}/${node.id}` : node.id;
        const { data } = node;
        const product = data.kind === 'fixture' ? data.product
            : 'movers' in data ? data.product : undefined;
        if (product !== undefined)
            found.set(product, [...found.get(product) ?? [], path]);
        for (const child of node.children ?? [])
            walk(child, path);
    };
    for (const node of nodes)
        walk(node, '');
    return found;
}
/* ================= THE DOCS FILE ================= */
const FORMAT = 'docs';
const VERSION = 3;
const text = v.string();
const optional = v.exactOptional;
const RULES = ['confirmats', 'carcassBrackets', 'drawerScrews', 'drawerOpeners',
    'hangers', 'wallBrackets', 'wallAnchors', 'bracketScrews', 'backScrews', 'jointScrews',
    'insideScrews', 'dummyBrackets', 'plinthClips', 'cutleryTrays', 'worktopJoints', 'udProfiles',
    'cdProfiles', 'cornerBead', 'seal', 'plasterboard'];
const RATE = v.strictObject({ product: text, per: v.number() });
const EXTRA = v.strictObject({ product: text, quantity: v.number(), use: text });
const NOTE = v.strictObject({ topic: text, description: optional(text), assumed: optional(text),
    decide: optional(text), references: optional(v.array(text)) });
const DOCS_FILE = v.strictObject({
    banding: v.record(text, text), cutting: optional(text),
    rates: v.record(v.picklist(RULES), RATE), extras: v.array(EXTRA),
    notes: v.array(v.strictObject({ name: text, notes: v.array(NOTE) }))
});
const read = (url) => json.read(url, FORMAT, VERSION, `room: ${url.pathname.split('/').pop() ?? ''}`, DOCS_FILE);
/* ================= THE ESTIMATE ================= */
/** to 0.01 */
const cents = (value) => Math.round(value * 100) / 100;
/** what a rule counts from in a room, the things counted, as said */
function ruleBase(rule, room, blocks) {
    const counts = room.cabinets?.making.counts;
    const area = (id) => blocks.find(block => block.id === id)?.area ?? 0;
    const drawers = counts ? counts.drawers.drawer + counts.drawers.drawerM + counts.drawers.board
        : 0;
    const per = (amount, of) => ({ amount, of });
    switch (rule) {
        case 'confirmats':
        case 'carcassBrackets': return per(counts?.carcasses ?? 0, 'carcasses');
        case 'drawerScrews':
        case 'drawerOpeners': return per(drawers, 'drawers');
        case 'hangers': return per(counts?.hungCarcasses ?? 0, 'carcasses hung');
        case 'wallBrackets':
        case 'wallAnchors':
        case 'bracketScrews':
            return per(counts?.wallBrackets ?? 0, 'wall brackets');
        case 'backScrews': return per(area('backPanel'), 'm² of backs');
        case 'jointScrews': return per((counts?.jointLength.screwed ?? 0) / 1000, 'm of joints');
        case 'insideScrews':
            return per((counts?.jointLength.fromInside ?? 0) / 1000, 'm of joints from inside');
        case 'dummyBrackets': return per(counts?.tags.dummy ?? 0, 'dummy fronts');
        case 'plinthClips': return per(counts?.placed.leg ?? 0, 'legs');
        case 'cutleryTrays': return per(counts?.innerDrawers ?? 0, 'inner drawers');
        case 'worktopJoints': return per(counts?.types.endPanel ?? 0, 'end panels');
        case 'udProfiles': return per((counts?.udProfileLength ?? 0) / 1000, 'm of UD');
        case 'cdProfiles': return per((counts?.cdProfileLength ?? 0) / 1000, 'm of CD');
        case 'cornerBead':
        case 'seal':
            return per((counts?.plasterEdgeLength ?? 0) / 1000, 'm of outer edges');
        case 'plasterboard': return per(area('plaster'), 'm² of casing');
    }
}
/** the units bought as measured, not whole */
const MEASURES = ['m', 'm²'];
/** a number as said in a counted line */
const said = (value) => String(cents(value));
/** what a room buys: its boards by its cut list, every product standing in it, its tiles; with
    its docs file: the banding, the cutting, the rules, the extras */
function roomBought({ room, docs }, catalog) {
    const blocks = room.cabinets ? cutList(room.cabinets.making.pieces, room.cabinets.making.fronts)
        : [];
    const bought = [];
    /* the boards: every row of the cut list by its board */
    const rows = blocks.flatMap(block => block.rows.map(row => ({ block, row })));
    for (const board of [...new Set(rows.flatMap(each => each.row.board ?? []))]) {
        const product = catalog.product(board);
        const its = rows.filter(each => each.row.board === board);
        const area = its.reduce((sum, each) => sum + each.row.area, 0);
        const codes = [...new Set(its.map(each => each.block.code))].join(', ');
        const sheet = product.group === 'boards' ? product.kind('board') : undefined;
        if (product.unit === 'm') {
            const length = its.reduce((sum, each) => sum + each.row.size[0] * each.row.count, 0) / 1000;
            bought.push({ product, amount: length, unit: 'm',
                basis: `cut list ${codes}: ${said(length)} m` });
        }
        else if (sheet?.length !== undefined && sheet.depth !== undefined) {
            const one = sheet.length * sheet.depth / 1e6;
            const unit = product.unit ?? 'sheet';
            bought.push({ product, amount: area / one, unit,
                basis: `cut list ${codes}: ${said(area)} m² / ${said(one)} m² a ${unit}` });
        }
        else {
            bought.push({ product, amount: area, unit: 'm²',
                basis: `cut list ${codes}: ${said(area)} m²` });
        }
    }
    /* the banding of each board, the cutting of the sheets */
    const banding = new Map();
    let cutting = 0;
    const cutCodes = new Set();
    for (const { block, row } of rows) {
        const band = row.board === undefined ? undefined : docs?.banding[row.board];
        if (band !== undefined && row.banding > 0) {
            const sum = banding.get(band) ?? { metres: 0, codes: new Set() };
            sum.metres += row.banding;
            sum.codes.add(block.code);
            banding.set(band, sum);
        }
        const unit = row.board === undefined ? undefined : catalog.product(row.board).unit;
        if (unit === 'sheet') {
            cutting += row.cutting;
            cutCodes.add(block.code);
        }
    }
    for (const [key, { metres, codes }] of banding) {
        bought.push({ product: catalog.product(key), amount: metres, unit: 'm',
            basis: `cut list ${[...codes].join(', ')}: ${said(metres)} m banded` });
    }
    if (docs?.cutting !== undefined && cutting > 0) {
        bought.push({ product: catalog.product(docs.cutting), amount: cutting,
            unit: 'm',
            basis: `cut list ${[...cutCodes].join(', ')}: ${said(cutting)} m cut` });
    }
    /* every product standing in the room */
    for (const [product, where] of placedOf(room.nodes)) {
        bought.push({ product, amount: where.length, unit: product.unit ?? 'pc',
            basis: `the model: ${where.length} placed`, where });
    }
    /* the rules */
    for (const rule of RULES) {
        const rate = docs?.rates[rule];
        if (rate === undefined)
            continue;
        const base = ruleBase(rule, room, blocks);
        const amount = base.amount * rate.per;
        if (amount === 0)
            continue;
        const product = catalog.product(rate.product);
        bought.push({ product, amount, unit: product.unit ?? 'pc',
            basis: `assumed: ${rate.per} a thing × ${said(base.amount)} ${base.of}` });
    }
    /* the tiles as laid */
    for (const laid of room.laid) {
        bought.push({ product: catalog.product(laid.tiling.product, laid.tiling.options),
            amount: laid.count.area, unit: 'm²',
            basis: `laid on the ${laid.where}: ${said(laid.count.area)} m²` });
    }
    /* what the model does not hold */
    for (const extra of docs?.extras ?? []) {
        const product = catalog.product(extra.product);
        bought.push({ product, amount: extra.quantity, bought: true,
            unit: product.unit ?? 'pc', use: extra.use, basis: 'the docs file' });
    }
    return bought;
}
/** a thing bought as its item: its things in its unit (a pack: whole packs) */
function itemOf(bought) {
    const [first] = bought;
    if (first === undefined)
        throw new Error('room: an estimate\'s item of nothing');
    const { product, unit } = first;
    const pack = product.pack ?? 1;
    /* as bought (a pack: a pack); counted: packs of it */
    const amount = bought.reduce((sum, each) => sum + (each.bought ? each.amount * pack
        : each.amount), 0);
    /* a measure as counted; a thing whole: a sheet, a piece, a pack */
    const quantity = MEASURES.includes(unit) ? cents(amount / pack)
        : Math.ceil(cents(amount / pack));
    const price = product.price?.amount;
    const uses = bought.flatMap(each => (each.use ? [each.use] : []));
    return {
        product, ...(uses.length ? { use: uses.join('; ') } : {}), quantity,
        unit, ...(price === undefined ? {} : { price,
            value: cents(quantity * price) }),
        basis: [...bought.map(each => each.basis),
            ...(product.pack === undefined ? [] : [`${product.pack} a ${product.unit ?? 'pc'}`])],
        where: bought.flatMap(each => each.where ?? [])
    };
}
function estimate(rooms, extras, catalog) {
    /* each room's, its id before each line and each place; the extras as listed */
    const all = rooms.flatMap(entry => roomBought(entry, catalog).map((each) => ({
        ...each, basis: `${entry.id}: ${each.basis}`,
        ...(each.where ? { where: each.where.map(path => `${entry.id}/${path}`) } : {})
    })));
    for (const extra of extras) {
        const product = catalog.product(extra.product);
        all.push({ product, amount: extra.quantity, bought: true, unit: product.unit ?? 'pc',
            use: extra.use, basis: `as listed: ${extra.quantity}` });
    }
    /* the same product with the same options (the catalog's one), one item: the rooms' boards
       together, then whole */
    const byProduct = new Map();
    for (const each of all) {
        byProduct.set(each.product, [...byProduct.get(each.product) ?? [], each]);
    }
    const items = [...byProduct.values()].map(itemOf);
    const categories = catalog.groups().flatMap((group) => {
        const its = items.filter(item => item.product.group === group);
        return its.length ? [{ name: group, items: its,
                sum: cents(its.reduce((sum, item) => sum + (item.value ?? 0), 0)) }] : [];
    });
    return { categories, total: cents(categories.reduce((sum, each) => sum + each.sum, 0)),
        unpriced: items.filter(item => item.value === undefined).length };
}
/* ================= THE NOTES ================= */
function notes(room, docs, estimate) {
    /* what a note may be about: the carcasses and places of the cabinets, the room's nodes, the
       products of its estimate */
    const known = new Set();
    for (const piece of room.cabinets?.making.pieces ?? []) {
        if (piece.carcass !== undefined)
            known.add(piece.carcass);
        known.add(piece.place);
    }
    const walk = (node) => {
        known.add(node.id);
        for (const child of node.children ?? [])
            walk(child);
    };
    for (const node of room.nodes)
        walk(node);
    for (const category of estimate.categories) {
        for (const item of category.items)
            known.add(item.product.key);
    }
    return docs.notes.map(group => ({ name: group.name, notes: group.notes.map(note => ({
            topic: note.topic,
            ...(note.description === undefined ? {} : { description: note.description }),
            ...(note.assumed === undefined ? {} : { assumed: note.assumed }),
            ...(note.decide === undefined ? {} : { decide: note.decide }),
            references: (note.references ?? []).map(id => ({ id, found: known.has(id) }))
        })) }));
}
/* ================= THE MODULE ================= */
/* ================= THE CHECK ================= */
function check(rooms) {
    return { name: 'Notes: what they refer to', about: 'Each note\'s carcass, place, node or'
            + ' product: in the room as assembled, in its estimate.',
        items: rooms.flatMap(({ id, notes }) => notes.flatMap(group => group.notes.flatMap(note => note.references.filter(reference => !reference.found)
            .map(reference => `${id}: ${note.topic}: ${reference.id}`)))) };
}
export const roomDocs = {
    read,
    cutList: room => (room.cabinets ? cutList(room.cabinets.making.pieces, room.cabinets.making.fronts) : []),
    estimate,
    notes,
    check
};
