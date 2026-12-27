// ts/src/house/assembly.ts: house/assembly, implemented. Its contract: api/house/assembly.d.ts.
//
// In sections: the model file read and checked; the model placed (each node's box in the
// house); what the house tells a room (its shell); the tree; the rooms' files; the house
// assembled; the menu's places.
import { json } from '../core/json.js';
import { rooms as roomAssembly } from '../room/assembly.js';
import { cabinets } from '../room/cabinets.js';
import { houseShapes } from './shapes.js';
/* ================= THE MODEL FILE ================= */
const FORMAT = 'house';
const VERSION = 2;
const { number, text, flag, vec2, vec3, range, optional } = json;
const texts = json.list(text);
const FACING = json.oneOf(['S', 'E', 'N', 'W']);
const SIDE = json.oneOf(['S', 'E', 'N', 'W', 'down']);
const RECT = json.object({ x: range, y: range });
const RECTS = json.list(RECT);
/** up the roof's pitch toward +y (1) or −y (−1) */
const PITCH = {
    check: (value, at) => (json.ruled(number, n => n === 1 || n === -1, 'one of 1, -1').check(value, at) > 0 ? 1 : -1)
};
const LINE = json.object({ h: number, y: number, pitch: PITCH });
const LINES = optional(json.list(LINE));
const OPEN_RANGE = json.object({ from: optional(number), to: optional(number) });
/** what every node has */
const NODE = { id: text, name: optional(text), offset: vec3, size: vec3 };
const BOX_NODE = json.object(NODE);
const ELEMENT_TYPE = json.object({
    name: text, material: text, cap: text, thickness: optional(number), layer: text,
    floor: optional(text), opened: optional(flag), host: optional(flag), ceiling: optional(flag),
    facade: optional(json.object({ raw: text }))
});
const GLAZED = json.object({
    ...NODE, kind: json.oneOf(['window', 'glassDoor']), label: optional(text), outer: FACING,
    cols: optional(number), transoms: optional(json.list(number)), below: LINES
});
const LEAF = json.object({ ...NODE, handle: optional(number) });
const OUTER_DOOR = json.object({
    ...NODE, kind: json.oneOf(['gate', 'entrance']), label: text, outer: FACING,
    leaves: json.list(LEAF), windows: optional(json.list(GLAZED))
});
const INNER_DOOR = json.object({
    ...NODE, kind: json.oneOf(['door']), label: text, hinge: FACING, opens: FACING,
    flush: FACING, product: text, extras: optional(texts)
});
/** an opening, by its kind */
const OPENING = {
    check(value, at) {
        const kind = typeof value === 'object' && value !== null && 'kind' in value
            ? value.kind : undefined;
        if (kind === 'window' || kind === 'glassDoor')
            return GLAZED.check(value, at);
        if (kind === 'gate' || kind === 'entrance')
            return OUTER_DOOR.check(value, at);
        if (kind === 'door')
            return INNER_DOOR.check(value, at);
        throw new Error(`${at}.kind: one of window, glassDoor, gate, entrance, door; is ${JSON.stringify(kind)}`);
    }
};
const ELEMENT = json.object({
    ...NODE, type: text, floor: optional(text), top: optional(json.oneOf(['roof'])),
    section: optional(json.list(vec2)), below: LINES, cuts: optional(texts), outer: optional(SIDE),
    openings: optional(json.list(OPENING))
});
const ELEMENTS = json.object({ ...NODE, elements: json.list(ELEMENT) });
const ROOM_PLACE = json.object({
    ...NODE, use: text, number, drawnArea: number, area: optional(RECTS),
    files: json.list(json.oneOf(['cabinets', 'docs', 'scene']))
});
const FLOOR = json.object({
    ...NODE, level: text, inside: RECTS, elements: json.list(ELEMENT), rooms: json.list(ROOM_PLACE)
});
const ROOF_WINDOW = json.object({ ...NODE, label: text, place: text });
const ROOF = json.object({
    ...NODE, pitch: number, eave: number, width: number, thickness: number, x: range,
    faces: json.object({ top: text, bottom: text, ends: text, eaves: text, reveals: text }),
    cap: text, cuts: texts, layer: text, floor: text,
    windowFrame: json.object({
        width: number, frame: range, glass: range, material: text, glazing: text, layer: text
    }),
    elements: json.list(ELEMENT), windows: json.list(ROOF_WINDOW)
});
const FLIGHT = json.object({ x: vec2, y: vec2, first: number, count: number });
const VOID = json.object({ ...NODE, boxes: json.list(BOX_NODE) });
const STAIR = json.object({
    ...NODE, risers: number, tread: number, material: text, layer: text,
    flights: json.list(FLIGHT), voids: json.list(VOID)
});
const FINISH = json.object({
    elements: optional(texts), side: optional(SIDE), x: optional(OPEN_RANGE),
    y: optional(OPEN_RANGE), h: optional(OPEN_RANGE), below: LINES, material: text
});
const LEAF_LOOK = json.object({
    material: text, depth: range, grooves: number, groove: text, grooveDepth: range,
    grooveHeight: number,
    handle: optional(json.object({
        length: number, width: number, depth: range, centre: number, material: text
    }))
});
const FRAMES = json.object({
    width: number, depth: number, bar: number, glassDepth: number, material: text, glass: text,
    innerDoor: json.object({
        frame: number, stop: number, gap: number, bottom: number, depth: number, angle: number,
        material: text, frameMaterial: text,
        handle: json.object({
            height: number, inset: number, rosette: number, rosetteDepth: number, offset: number,
            lever: number, width: number, material: text
        })
    }),
    leaves: json.object({ gate: LEAF_LOOK, entrance: LEAF_LOOK })
});
const HOUSE_MODEL = json.object({
    ...NODE, source: text, notes: texts, split: number, types: json.mapOf(ELEMENT_TYPE),
    frames: FRAMES, finishes: json.list(FINISH), foundation: ELEMENTS, floors: json.list(FLOOR),
    facade: ELEMENTS, roof: ROOF, stair: STAIR
});
const LAWN = json.object({
    rect: RECT, h: number, depth: number, material: text, aroundHouse: optional(flag)
});
const SURFACE = json.object({ name: text, rect: RECT, h: number, material: text });
const MODEL_FILE = json.object({
    ...NODE, lawn: LAWN, surfaces: json.list(SURFACE), layer: text, floor: text,
    house: HOUSE_MODEL
});
/** every element of the house: its foundation's, its floors', its facade's, under its roof */
const elementsOf = (house) => [
    ...house.foundation.elements, ...house.floors.flatMap(floor => floor.elements),
    ...house.facade.elements, ...house.roof.elements
];
/** the faults of a model the schema does not see: an id twice, a type or a cut naming nothing,
    an opening in an element that hosts none */
function faultsOf(model) {
    const { house } = model;
    const ids = [];
    const add = (node) => { ids.push(node.id); };
    const addOpening = (opening) => {
        add(opening);
        if (opening.kind === 'gate' || opening.kind === 'entrance') {
            opening.leaves.forEach(add);
            (opening.windows ?? []).forEach(add);
        }
    };
    [model, house, house.foundation, ...house.floors, house.facade, house.roof, house.stair]
        .forEach(add);
    for (const element of elementsOf(house)) {
        add(element);
        (element.openings ?? []).forEach(addOpening);
    }
    house.floors.forEach(floor => floor.rooms.forEach(add));
    house.roof.windows.forEach(add);
    house.stair.voids.forEach(each => { add(each); each.boxes.forEach(add); });
    const twice = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    const cuttable = new Set([...elementsOf(house).map(element => element.id),
        ...house.stair.voids.map(each => each.id)]);
    const elements = elementsOf(house);
    return [
        ...twice.map(id => `${id}: an id twice`),
        ...elements.filter(element => house.types[element.type] === undefined)
            .map(element => `${element.id}: type ${element.type}: not named`),
        ...[...elements, house.roof].flatMap(each => (each.cuts ?? [])
            .filter(cut => !cuttable.has(cut)).map(cut => `${each.id}: cut ${cut}: names nothing`)),
        ...elements.filter(element => element.openings?.length && !house.types[element.type]?.host)
            .map(element => `${element.id}: openings in an element that hosts none`)
    ];
}
async function read(url) {
    const name = url.pathname.split('/').pop() ?? '';
    const model = await json.read(url, FORMAT, VERSION, `house: ${name}`, MODEL_FILE);
    const faults = faultsOf(model);
    if (faults.length)
        throw new Error(`house: ${name}: ${faults.join('; ')}`);
    return model;
}
/* ================= THE MODEL PLACED ================= */
/** a box from a zero, so big */
const boxAt = (zero, size) => ({ x: [zero[0], zero[0] + size[0]], y: [zero[1], zero[1] + size[1]],
    h: [zero[2], zero[2] + size[2]] });
const plus = (zero, offset) => [zero[0] + offset[0], zero[1] + offset[1], zero[2] + offset[2]];
/** a node's own box, from its zero */
const extentOf = (node) => boxAt([0, 0, 0], node.size);
/** every element and room with its box in the house's axes */
function placed(house) {
    const elements = [];
    const rooms = [];
    const typeOf = (element) => {
        const type = house.types[element.type];
        if (type === undefined)
            throw new Error(`house: ${element.id}: type ${element.type}`);
        return type;
    };
    const group = (zero, list) => {
        for (const element of list) {
            elements.push({ element, type: typeOf(element),
                box: boxAt(plus(zero, element.offset), element.size) });
        }
    };
    group(house.foundation.offset, house.foundation.elements);
    for (const floor of house.floors) {
        group(floor.offset, floor.elements);
        for (const place of floor.rooms) {
            const zero = plus(floor.offset, place.offset);
            rooms.push({ place, zero, box: boxAt(zero, place.size) });
        }
    }
    group(house.facade.offset, house.facade.elements);
    group(house.roof.offset, house.roof.elements);
    return { elements, rooms };
}
/* ================= WHAT THE HOUSE TELLS A ROOM ================= */
/** less than this is nothing */
const MM = 1;
/** the sides of a footprint of rects: each rect's sides, less where another rect lies beyond
    one, touching it (no wall there) */
function sidesOf(rects) {
    const sides = [];
    for (const rect of rects) {
        const four = [
            { along: 'x', at: rect.y[0], inward: 1, from: rect.x[0], to: rect.x[1] },
            { along: 'x', at: rect.y[1], inward: -1, from: rect.x[0], to: rect.x[1] },
            { along: 'y', at: rect.x[0], inward: 1, from: rect.y[0], to: rect.y[1] },
            { along: 'y', at: rect.x[1], inward: -1, from: rect.y[0], to: rect.y[1] }
        ];
        for (const side of four) {
            let runs = [[side.from, side.to]];
            for (const other of rects) {
                if (other === rect)
                    continue;
                const run = side.along === 'x' ? other.x : other.y;
                const across = side.along === 'x' ? other.y : other.x;
                const beyond = side.inward > 0 ? across[1] : across[0];
                if (Math.abs(beyond - side.at) > MM)
                    continue;
                runs = runs.flatMap(([a, b]) => [[a, Math.min(b, run[0])], [Math.max(a, run[1]), b]])
                    .filter(([c, d]) => d - c > MM);
            }
            for (const [from, to] of runs)
                sides.push({ ...side, from, to });
        }
    }
    return sides;
}
/** a box moved by −zero: into a room's axes */
const inAxes = (box, zero) => ({
    x: [box.x[0] - zero[0], box.x[1] - zero[0]], y: [box.y[0] - zero[1], box.y[1] - zero[1]],
    h: [box.h[0] - zero[2], box.h[1] - zero[2]]
});
/** the axis a wall runs along: its longer */
const runsAlong = (box) => (box.x[1] - box.x[0] >= box.y[1] - box.y[0] ? 'x' : 'y');
/** a room's shell, in its axes: its ceiling (the lowest slab over its footprint, over its floor;
    none: its own height), the roof's slopes over it, its walls (its footprint's sides, each with
    the openings of the host walls whose face is on it), its doorways (its part of each passage
    on its sides, from its side's line to the door's line) */
function shellOf(room, elements, house) {
    const r = room.box;
    const near = (box) => box.x[0] < r.x[1] && box.x[1] > r.x[0] && box.y[0] < r.y[1] && box.y[1] > r.y[0];
    let low = r.h[1];
    const hosts = [];
    const openingsZero = (element) => [element.box.x[0], element.box.y[0], element.box.h[0]];
    for (const each of elements) {
        const box = each.box;
        if (each.type.ceiling && near(box) && box.h[0] > r.h[0])
            low = Math.min(low, box.h[0]);
        if (!each.type.host || !(box.h[0] < r.h[1] && box.h[1] > r.h[0]))
            continue;
        const across = runsAlong(box) === 'x' ? 1 : 0;
        hosts.push({
            box: inAxes(box, room.zero),
            openings: (each.element.openings ?? []).map(opening => {
                const own = boxAt(plus(openingsZero(each), opening.offset), opening.size);
                const line = houseShapes.doorLine(opening, own, box, house.frames);
                return {
                    box: inAxes(own, room.zero), kind: opening.kind,
                    ...(line === undefined ? {} : { doorLine: line - room.zero[across] })
                };
            })
        });
    }
    const footprint = room.place.area ?? [{ x: [0, r.x[1] - r.x[0]], y: [0, r.y[1] - r.y[0]] }];
    const doorways = [];
    const walls = sidesOf(footprint).map((side) => {
        const on = hosts.flatMap(host => {
            const face = side.along === 'x' ? (side.inward > 0 ? host.box.y[1] : host.box.y[0])
                : (side.inward > 0 ? host.box.x[1] : host.box.x[0]);
            if (runsAlong(host.box) !== side.along || Math.abs(face - side.at) >= MM)
                return [];
            return host.openings.filter(opening => {
                const run = side.along === 'x' ? opening.box.x : opening.box.y;
                return run[0] < side.to && run[1] > side.from;
            });
        });
        for (const opening of on) {
            if (opening.doorLine === undefined)
                continue;
            const run = side.along === 'x' ? opening.box.x : opening.box.y;
            const u0 = Math.max(run[0], side.from);
            const u1 = Math.min(run[1], side.to);
            const c0 = Math.min(side.at, opening.doorLine);
            const c1 = Math.max(side.at, opening.doorLine);
            if (u1 - u0 >= MM && c1 - c0 >= MM) {
                doorways.push(side.along === 'x' ? { x: [u0, u1], y: [c0, c1] }
                    : { x: [c0, c1], y: [u0, u1] });
            }
        }
        return { ...side, openings: on.map(opening => ({ box: opening.box, kind: opening.kind })) };
    });
    /* the roof's underside: up from either eave, h = eave + tan · y in the house's axes */
    const { roof } = house;
    const tan = Math.tan(roof.pitch * Math.PI / 180);
    const dy = r.y[0];
    const dh = r.h[0];
    const slopes = [
        { height: roof.eave - dh + tan * dy, rise: tan },
        { height: roof.eave - dh + tan * (roof.width - dy), rise: -tan }
    ];
    return {
        id: room.place.id, floor: footprint, ceilingHeight: low - r.h[0], slopes, walls, doorways
    };
}
/* ================= THE TREE ================= */
/** an opening's layer, by its kind */
const OPENING_LAYER = {
    window: 'windows', glassDoor: 'outerDoors', gate: 'outerDoors', entrance: 'outerDoors',
    door: 'innerDoors'
};
/** a node of the model in the tree: its id, offset, box; its data, its children */
function nodeOf(node, data, children = []) {
    return {
        id: node.id, offset: node.offset, turn: 0, extent: extentOf(node), data,
        ...(children.length ? { children } : {})
    };
}
function openingNode(opening) {
    const layer = OPENING_LAYER[opening.kind];
    const name = opening.name ?? opening.id;
    const children = opening.kind === 'gate' || opening.kind === 'entrance'
        ? [...opening.leaves.map(leaf => nodeOf(leaf, { kind: 'leaf', name: leaf.name ?? leaf.id,
                layer })), ...(opening.windows ?? []).map(openingNode)] : [];
    return nodeOf(opening, { kind: 'opening', name, opening, layer }, children);
}
function elementNode(element, types) {
    const type = types[element.type];
    if (type === undefined)
        throw new Error(`house: ${element.id}: type ${element.type}`);
    return nodeOf(element, {
        kind: 'element', name: element.name ?? type.name, element, type, layer: type.layer
    }, (element.openings ?? []).map(openingNode));
}
/* ================= THE ROOMS' FILES ================= */
async function readRooms(model, folder) {
    const places = model.house.floors.flatMap(floor => floor.rooms)
        .filter(place => place.files.includes('scene'));
    const files = await Promise.all(places.map(async (place) => {
        const scene = await roomAssembly.read(new URL(`${place.id}.scene.json`, folder));
        if (!place.files.includes('cabinets'))
            return [place.id, { scene }];
        const design = await cabinets.read(new URL(`${place.id}.cabinets.json`, folder));
        return [place.id, { scene, cabinets: design }];
    }));
    return Object.fromEntries(files);
}
/* ================= THE HOUSE ASSEMBLED ================= */
function assemble(model, files, catalog) {
    const { house } = model;
    /* each inner door's product: the library's */
    for (const element of elementsOf(house)) {
        for (const opening of element.openings ?? []) {
            if (opening.kind !== 'door')
                continue;
            try {
                catalog.product(opening.product);
            }
            catch (fault) {
                throw new Error(`house: ${opening.id}: ${fault instanceof Error ? fault.message : fault}`);
            }
        }
    }
    const { elements, rooms: placedRooms } = placed(house);
    const assembled = [];
    const problems = [];
    const roomNode = (place) => {
        const where = placedRooms.find(each => each.place === place);
        if (where === undefined)
            throw new Error(`house: ${place.id}: not placed`);
        const shell = shellOf(where, elements, house);
        const data = { kind: 'room', name: place.name ?? place.id, place, shell };
        const own = files[place.id];
        if (!place.files.includes('scene') || own === undefined)
            return nodeOf(place, data);
        const room = roomAssembly.assemble(shell, own.scene, own.cabinets, catalog);
        assembled.push({ id: place.id, room });
        problems.push(...room.problems.map(problem => ({ ...problem, room: place.id })));
        return nodeOf(place, data, room.nodes);
    };
    const elementsGroup = (group) => nodeOf(group, { kind: 'group', name: group.name ?? group.id }, group.elements.map(element => elementNode(element, house.types)));
    const { roof, stair } = house;
    const houseNode = nodeOf(house, { kind: 'house', name: house.name ?? house.id }, [
        elementsGroup(house.foundation),
        ...house.floors.map(floor => nodeOf(floor, { kind: 'floor', name: floor.name ?? floor.id, level: floor.level }, [
            ...floor.elements.map(element => elementNode(element, house.types)),
            ...floor.rooms.map(roomNode)
        ])),
        elementsGroup(house.facade),
        nodeOf(roof, { kind: 'roof', name: roof.name ?? roof.id, layer: roof.layer }, [
            ...roof.elements.map(element => elementNode(element, house.types)),
            ...roof.windows.map(window => nodeOf(window, {
                kind: 'roofWindow', name: window.name ?? window.id, window,
                layer: roof.windowFrame.layer
            }))
        ]),
        nodeOf(stair, { kind: 'stair', name: stair.name ?? stair.id, layer: stair.layer }, stair.voids.map(each => nodeOf(each, { kind: 'void', name: each.name ?? each.id }, each.boxes.map(box => nodeOf(box, { kind: 'void', name: box.name ?? box.id })))))
    ]);
    const tree = nodeOf(model, {
        kind: 'site', name: model.name ?? model.id, layer: model.layer, floor: model.floor
    }, [houseNode]);
    return { tree, rooms: assembled, problems };
}
/* ================= THE MENU'S PLACES ================= */
function places(model) {
    return model.house.floors.map(floor => ({ id: floor.id, name: floor.name ?? floor.id, rooms: floor.rooms }));
}
export const houses = { read, readRooms, assemble, places };
