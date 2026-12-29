// ts/src/library/catalog.ts: library/catalog, implemented. Its contract: api/library/catalog.d.ts.
//
// The library's files, read when the catalog opens: the groups, the shops, the materials, the
// products. Their types are the library's own, kept here, never in api/. Each is read by its
// schema (core/json), which the compiler sees has every field of the type and no other; a key
// not of it is a fault in the file, said where it is. A product is made from its
// entry when asked, with what was chosen of it; every product with each of its options is made
// once when the catalog opens, so a fault in the data shows then, where it is.
import * as v from 'valibot';
import { json } from '../core/json.js';
import { shapes } from './shapes.js';
/* ================= SCHEMAS OF VALUES ================= */
const number = v.number();
const text = v.string();
const flag = v.boolean();
const { vec2 } = json;
const { range } = json;
const optional = v.exactOptional;
const texts = v.array(text);
const numbers = v.array(number);
/** 1 or −1 */
const SIGN = v.picklist([1, -1]);
const CATALOG_FILE = v.strictObject({ groups: texts });
const LINK = v.strictObject({ name: text, url: optional(text) });
const SHOPS_FILE = v.strictObject({
    shops: v.pipe(v.record(v.string(), v.strictObject({
        name: text, links: optional(v.array(LINK))
    })), v.transform(Object.entries))
});
/* ================= MATERIALS, TEXTURES ================= */
const SPECKLE = v.strictObject({
    size: number, background: text, count: number, dot: vec2, tile: number,
    dots: v.array(v.strictObject({ above: number, color: text, alpha: optional(vec2) }))
});
const MATERIAL = v.strictObject({
    name: optional(text), finish: optional(v.picklist(['metal'])), color: optional(text),
    roughness: optional(number), metalness: optional(number), clearcoat: optional(number),
    clearcoatRoughness: optional(number), opacity: optional(number), reflect: optional(number),
    emissive: optional(text), glow: optional(number), plan: optional(text),
    hatch: optional(v.strictTuple([text, text])),
    noise: optional(v.strictObject({ strength: number, grain: number, tile: number })),
    grass: optional(v.strictObject({ tile: number })),
    slabs: optional(v.strictObject({ size: number, jointColor: text })),
    wood: optional(v.strictObject({ decor: text, board: number, vertical: flag })),
    image: optional(v.strictObject({ key: text, turn: flag })),
    speckle: optional(SPECKLE)
});
const MATERIALS_FILE = v.strictObject({
    materials: v.pipe(v.record(v.string(), MATERIAL), v.transform(Object.entries))
});
const TEXTURE_FILE = v.strictObject({
    kind: v.picklist(['wood', 'stone']), size: vec2, faces: texts
});
const COMMON_FIELDS = {
    name: text, spec: optional(text), maker: optional(text), source: optional(text),
    note: optional(text), pack: optional(number), code: optional(text), decor: optional(text),
    metal: optional(text), unit: optional(text),
    price: optional(v.strictObject({
        amount: number, shop: optional(text), checked: optional(text)
    })),
    links: optional(v.array(LINK)), shape: optional(text)
};
const COMMON = v.strictObject(COMMON_FIELDS);
const OPTION_SETS = v.record(v.string(), v.record(v.string(), v.record(v.string(), v.unknown())));
const BODY = v.strictObject({
    width: number, depth: number, height: number
});
const FOOTPRINT = v.strictObject({ width: number, depth: number });
const DRILLED = v.strictObject({ diameter: number, depth: number });
const CUTOUT = v.strictObject({ width: number, depth: number });
const FASCIA = v.strictObject({
    width: number, height: number, thickness: number, bottom: number
});
const HINGED_DOOR = v.strictObject({
    hinge: v.picklist(['left', 'right', 'bottom']), angle: number
});
const DOOR_SPAN = v.strictObject({ bottom: number, top: number });
const RADIUS = v.strictObject({ radius: number });
const MATERIAL_ONLY = v.strictObject({ material: text });
/** a kind of its object's schema, its entry made of it as checked */
function kindSpec(schema, make) {
    const given = Object.entries(schema.entries);
    return {
        keys: given.map(([key]) => key),
        numbers: given.filter(([, field]) => field === number
            || (typeof field === 'object' && field !== null && 'wrapped' in field
                && field.wrapped === number)).map(([key]) => key),
        read: (value, at) => make(json.check(schema, value, at))
    };
}
/** a fixture's kind: its body and its own fields, its entry the two apart */
function fixtureSpec(schema, make) {
    const own = kindSpec(schema, () => ({ kind: 'none' }));
    return {
        keys: ['body', ...own.keys], numbers: own.numbers,
        read: (value, at) => {
            const { body, ...rest } = Object.fromEntries(fieldsOf(value));
            return make({
                body: json.check(BODY, body, `${at}.body`), dimensions: json.check(schema, rest, at)
            });
        }
    };
}
const HINGE_HOLES = v.strictObject({
    spacing: number, fromFront: number, diameter: number, depth: number
});
const DRAWER_BOX = v.strictObject({
    sideHeight: number, backHeight: number,
    bottom: v.strictObject({ inset: number, depth: number, fromBack: number }),
    back: v.strictObject({ inset: number }), lift: v.strictObject({ bottom: number, above: number })
});
/** each kind by its shape's name; a board and a tile by their group */
const KINDS = {
    hinge: kindSpec(v.strictObject({
        post: number, angle: number, fromEnd: number, aboveShelf: number,
        perDoor: v.array(v.strictObject({ maxHeight: optional(number), count: number })),
        cup: v.strictObject({ diameter: number, depth: number, fromEdge: number, inDoor: number }),
        plate: v.strictObject({
            height: number, thickness: number, fromFront: range, holes: HINGE_HOLES
        })
    }), entry => ({ kind: 'hinge', entry })),
    drawerSystem: kindSpec(v.strictObject({
        length: number, sideFromCarcass: number, sideThickness: number, fromBack: number,
        fromFront: number, box: DRAWER_BOX, hasGallery: optional(flag),
        holes: v.strictObject({ diameter: number, depth: number, fromFront: numbers,
            belowDrawer: number }),
        inner: optional(v.strictObject({ gap: number }))
    }), entry => ({ kind: 'drawerSystem', entry })),
    ballRunners: kindSpec(v.strictObject({
        length: number, height: number, clearance: number,
        holes: v.strictObject({
            diameter: number, depth: number, fromFront: numbers, aboveBottom: number
        })
    }), entry => ({ kind: 'ballRunners', entry })),
    pullOutRunners: kindSpec(v.strictObject({
        length: number, clearance: number,
        holes: v.strictObject({
            diameter: number, depth: number, fromFront: numbers, belowShelf: number
        })
    }), entry => ({ kind: 'pullOutRunners', entry })),
    bumper: kindSpec(v.strictObject({ hole: DRILLED }), entry => ({ kind: 'bumper', entry })),
    shelfPin: kindSpec(v.strictObject({
        hole: DRILLED, belowShelf: number
    }), entry => ({ kind: 'shelfPin', entry })),
    bins: kindSpec(v.strictObject({
        count: number, height: number
    }), entry => ({ kind: 'bins', entry })),
    cupHandle: kindSpec(v.strictObject({
        length: number, width: number, depth: number,
        holes: v.strictObject({ spacing: number, diameter: number })
    }), entry => ({ kind: 'cupHandle', entry })),
    leg: kindSpec(v.strictObject({
        radius: number, footRadius: number, footHeight: number
    }), entry => ({ kind: 'leg', entry })),
    downlight: kindSpec(v.strictObject({
        diameter: number, depth: number
    }), entry => ({ kind: 'downlight', entry })),
    pendant: kindSpec(v.strictObject({
        shadeDiameter: number
    }), entry => ({ kind: 'pendant', entry })),
    plinthGrille: kindSpec(v.strictObject({
        width: number, height: number
    }), entry => ({ kind: 'plinthGrille', entry })),
    trap: kindSpec(v.strictObject({
        drain: v.strictObject({ diameter: number }), drop: range, reach: range,
        outlet: v.strictObject({ height: number, length: number, diameter: number,
            socketDiameter: number })
    }), entry => ({ kind: 'trap', entry })),
    sink: kindSpec(v.strictObject({
        body: FOOTPRINT, bowl: v.strictObject({ width: number, height: number, depth: number }),
        rimHeight: number, wallThickness: number, cutout: CUTOUT
    }), entry => ({ kind: 'sink', entry })),
    hob: kindSpec(v.strictObject({
        body: BODY, glass: FOOTPRINT, cutout: CUTOUT
    }), entry => ({ kind: 'hob', entry })),
    basin: kindSpec(v.strictObject({
        body: BODY, wallThickness: number, shelfDepth: number, material: text,
        holes: v.array(v.strictObject({
            for: v.picklist(['tap', 'drain']), diameter: number, along: number, fromBack: number
        }))
    }), entry => ({ kind: 'basin', entry })),
    oven: kindSpec(v.strictObject({
        body: BODY, fascia: FASCIA, door: HINGED_DOOR, controlPanelHeight: number
    }), entry => ({ kind: 'oven', entry })),
    microwave: kindSpec(v.strictObject({
        body: BODY, fascia: FASCIA, door: HINGED_DOOR, controlColumnWidth: number
    }), entry => ({ kind: 'microwave', entry })),
    dishwasher: kindSpec(v.strictObject({
        body: BODY, door: v.strictObject({ height: number, angle: number })
    }), entry => ({ kind: 'dishwasher', entry })),
    fridgeFreezer: kindSpec(v.strictObject({
        body: BODY, doorDepth: number,
        doors: v.strictObject({ freezer: DOOR_SPAN, fridge: DOOR_SPAN, angle: number })
    }), entry => ({ kind: 'fridgeFreezer', entry })),
    hood: kindSpec(v.strictObject({
        body: BODY, chimney: FOOTPRINT
    }), entry => ({ kind: 'hood', entry })),
    coffeeMachine: kindSpec(v.strictObject({ body: BODY }), entry => ({ kind: 'coffeeMachine', entry })),
    airFryer: kindSpec(v.strictObject({ body: BODY }), entry => ({ kind: 'airFryer', entry })),
    kitchenTap: kindSpec(v.strictObject({
        height: number, length: number, base: v.strictObject({ diameter: number, height: number }),
        tubeDiameter: number, bendReach: number, spout: v.strictObject({
            height: number, reach: number
        }),
        lever: v.strictObject({ height: number, length: number })
    }), entry => ({ kind: 'kitchenTap', entry })),
    basinTap: kindSpec(v.strictObject({
        height: number, spoutLength: number
    }), entry => ({ kind: 'basinTap', entry })),
    mirror: kindSpec(v.strictObject({
        body: BODY
    }), entry => ({ kind: 'mirror', entry })),
    linearDrain: kindSpec(v.strictObject({ body: BODY }), entry => ({ kind: 'linearDrain', entry })),
    wallCabinet: fixtureSpec(MATERIAL_ONLY, entry => ({ kind: 'wallCabinet', entry })),
    box: fixtureSpec(MATERIAL_ONLY, entry => ({ kind: 'box', entry })),
    glassDoor: kindSpec(v.strictObject({
        body: BODY, material: text, angle: number
    }), entry => ({ kind: 'glassDoor', entry })),
    showerScreen: fixtureSpec(v.strictObject({
        fixedWidth: number
    }), entry => ({ kind: 'showerScreen', entry })),
    towelRail: fixtureSpec(v.strictObject({
        rail: RADIUS, bracket: v.strictObject({ radius: number, heights: numbers }),
        inlet: v.strictObject({ radius: number, heights: range }),
        bar: v.strictObject({ radius: number, length: number, pitch: number, groups: v.array(range) })
    }), entry => ({ kind: 'towelRail', entry })),
    wcFrame: fixtureSpec(v.strictObject({
        plate: v.strictObject({
            width: number, height: number, centreHeight: number, thickness: number, slot: vec2
        }),
        frame: v.strictObject({ profileSize: number, fromWall: range, railHeight: number }),
        cistern: v.strictObject({ inset: number, fromWall: range, heights: range }),
        feet: v.strictObject({ width: number, fromWall: range, height: number })
    }), entry => ({ kind: 'wcFrame', entry })),
    showerCorner: fixtureSpec(v.strictObject({
        glassThickness: number, frontFromWall: number, frontWidth: number, sideLength: number,
        fixedWidth: number, paneHeight: number, door: v.strictObject({ angle: number, sign: SIGN })
    }), entry => ({ kind: 'showerCorner', entry })),
    showerSet: fixtureSpec(v.strictObject({
        arm: v.strictObject({ x: number, h: number, reach: number, rise: number }), head: RADIUS,
        thermostat: v.strictObject({
            x: range, h: number
        }), handset: v.strictObject({ x: number, h: number })
    }), entry => ({ kind: 'showerSet', entry })),
    floorTap: fixtureSpec(v.strictObject({
        column: v.strictObject({ x: number, radius: number, height: number }), plate: RADIUS,
        spout: v.strictObject({ reach: number, h: number })
    }), entry => ({ kind: 'floorTap', entry })),
    bath: fixtureSpec(v.strictObject({
        rimWidth: number, floorHeight: number, material: text
    }), entry => ({ kind: 'bath', entry })),
    wcBowl: fixtureSpec(v.strictObject({
        rimHeight: number, bolts: v.strictObject({ inset: number, h: number }), material: text
    }), entry => ({ kind: 'wcBowl', entry })),
    pipe: fixtureSpec(v.strictObject({
        segments: number, material: text
    }), entry => ({ kind: 'pipe', entry })),
    riser: fixtureSpec(v.strictObject({
        segments: number, material: text,
        socket: v.strictObject({ radius: number, height: number, centreHeight: number })
    }), entry => ({ kind: 'riser', entry }))
};
const BOARD_KIND = kindSpec(v.strictObject({
    thickness: number, depth: optional(number), length: optional(number),
    frameWidth: optional(number),
    lacquered: optional(flag), factoryEdges: optional(texts), texture: optional(text),
    color: optional(text), core: optional(text),
    coreSurface: optional(v.picklist(['chipboard', 'fibre']))
}), entry => ({ kind: 'board', entry }));
const TILE_KIND = kindSpec(v.strictObject({
    length: number, width: number, joint: number, formats: optional(v.array(vec2)), texture: text
}), entry => ({ kind: 'tile', entry }));
/** a product of no kind a room asks: what every product has, only */
const PLAIN = { keys: [], numbers: [], read: () => ({ kind: 'none' }) };
/** a product's kind, by its group or its shape */
function kindOf(group, shape) {
    if (group === 'boards')
        return BOARD_KIND;
    if (group === 'tiles')
        return TILE_KIND;
    if (shape === undefined)
        return PLAIN;
    const kind = typeof shape === 'string' ? KINDS[shape] : undefined;
    if (kind === undefined)
        throw new Error(`library: no shape ${String(shape)}`);
    return kind;
}
/** an object's fields, by key; an object not one: no fields */
const fieldsOf = (value) => new Map(typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.entries(value) : []);
/** the fields of these keys of a map, as an object */
const picked = (fields, keys) => Object.fromEntries([...fields].filter(([key]) => keys.includes(key)));
const COMMON_KEYS = Object.keys(COMMON_FIELDS);
/**
 * a product of a group, each option chosen over it: each option's fields over the product's
 * own, one level deep; its value as its field where the product has that field (a runners'
 * length, a service's code: a number where the field is one), else only a choice among the
 * options (a tap's metal). An option not of it, or one giving its own value again (its key
 * gives it, once), throws; so does a field of neither the product's kind nor every product's
 */
function readProduct(group, key, base, selected) {
    const at = `library: products/${group}.json: products.${key}`;
    const fields = fieldsOf(base);
    const kind = kindOf(group, fields.get('shape'));
    const options = json.check(OPTION_SETS, fields.get('options') ?? {}, `${at}.options`);
    fields.delete('options');
    for (const [field, value] of selected) {
        const data = options[field]?.[value];
        if (data === undefined)
            throw new Error(`${at}: no option ${field} ${value}`);
        const where = `${at}.options.${field}.${value}`;
        if (data[field] !== undefined)
            throw new Error(`${where}: ${field}: given by its key, once`);
        const own = ['options', 'shape'].filter(name => data[name] !== undefined);
        if (own.length) {
            throw new Error(`${where}: ${own.join(', ')}: the product's own, not an option's`);
        }
        if (kind.keys.includes(field) || COMMON_KEYS.includes(field)) {
            const asNumber = Number(value);
            const numeric = kind.numbers.includes(field) && value.trim() !== ''
                && Number.isFinite(asNumber);
            fields.set(field, numeric ? asNumber : value);
        }
        for (const [name, given] of Object.entries(data))
            fields.set(name, given);
    }
    const others = [...fields.keys()].filter(name => !COMMON_KEYS.includes(name)
        && !kind.keys.includes(name) && fields.get(name) !== null);
    if (others.length)
        throw new Error(`${at}: ${others.join(', ')}: not known`);
    return {
        common: json.check(COMMON, picked(fields, COMMON_KEYS), at),
        kind: kind.read(picked(fields, kind.keys), at)
    };
}
/** the choices a product offers: by field, the values */
function optionsOf(group, key, base) {
    const at = `library: products/${group}.json: products.${key}.options`;
    const options = json.check(OPTION_SETS, fieldsOf(base).get('options') ?? {}, at);
    return new Map(Object.entries(options).map(([field, values]) => [field, Object.keys(values)]));
}
/** a products/<group>.json: its products by key, each read when chosen */
const PRODUCTS_FILE = v.strictObject({
    products: v.pipe(v.record(v.string(), v.unknown()), v.transform(Object.entries))
});
/* ================= THE CATALOG ================= */
const CATALOG_VERSION = 1;
const SHOPS_VERSION = 1;
const MATERIALS_VERSION = 2;
const PRODUCTS_VERSION = 7;
const TEXTURE_VERSION = 1;
/** a value or, when none, what it says throws */
function found(value, what) {
    if (value === undefined)
        throw new Error(`library: no ${what}`);
    return value;
}
/* ================= LOOKS ================= */
/** how a board looks: its decor, else its colour lacquered or matt; its core, fibre unless its
    maker says chipboard */
function boardLook(board) {
    const core = board.core === undefined ? undefined
        : { color: board.core, surface: board.coreSurface ?? 'fibre' };
    const withCore = core === undefined ? {} : { core };
    if (board.texture !== undefined) {
        return { finish: 'decor', texture: board.texture,
            ...(board.color === undefined ? {} : { color: board.color }), ...withCore };
    }
    const color = found(board.color, 'colour nor decor of a board');
    return { finish: board.lacquered ? 'lacquer' : 'matt', color, ...withCore };
}
/** how a product looks: a board's, a tile's face; none: it is drawn in its materials */
function lookOf(kind) {
    if (kind.kind === 'board')
        return boardLook(kind.entry);
    if (kind.kind === 'tile')
        return { finish: 'tile', texture: kind.entry.texture };
    return undefined;
}
/* ================= KINDS ================= */
const boardOf = (key, board) => ({
    thickness: board.thickness,
    ...(board.depth === undefined ? {} : { depth: board.depth }),
    ...(board.length === undefined ? {} : { length: board.length }),
    frameWidth: board.frameWidth ?? 0,
    lacquered: board.lacquered ?? false,
    factoryEdges: board.factoryEdges ?? [],
    solids: (box, finished, grain, cutouts) => shapes.board(box, { board: key,
        ...(finished ? { finished } : {}), ...(grain ? { grain } : {}) }, board.frameWidth ?? 0, cutouts)
});
/** the sizes a tile is made in, the same either way round */
const sameFormat = (first, second) => Math.min(...first) === Math.min(...second) && Math.max(...first) === Math.max(...second);
function tileOf(key, tile) {
    const { length, width, joint } = tile;
    const formats = tile.formats ?? [[length, width]];
    const module = (size) => {
        if (size === undefined)
            return { length, width, joint };
        if (!formats.some(format => sameFormat(format, size))) {
            throw new Error(`library: ${key}: not made ${size[0]} × ${size[1]}`);
        }
        return { length: Math.max(...size), width: Math.min(...size), joint };
    };
    return { formats, joint, module };
}
function hingeOf(hinge) {
    const { spacing, fromFront, diameter } = hinge.plate.holes;
    /**
     * its heights on a door: its row's count spread between fromEnd from each end; one on a shelf
     * moved over it (half its board and aboveShelf over its middle), then up a unit at a time till
     * its plate's holes miss the pins' holes (1 between their edges) and it is clear of every shelf
     */
    const heights = (door, shelves, thickness, pins) => {
        const [bottom, top] = door;
        const height = top - bottom;
        const row = hinge.perDoor.find(each => each.maxHeight === undefined
            || height <= each.maxHeight);
        if (row === undefined)
            return undefined;
        const reach = thickness / 2 + hinge.aboveShelf;
        const near = shelves.filter(shelf => shelf > bottom && shelf < top);
        const missesPins = (at) => [at - spacing / 2, at + spacing / 2].every(holeAt => pins.every(pin => Math.hypot(pin.fromFront - fromFront, pin.height - holeAt)
            >= (diameter + pin.diameter) / 2 + 1));
        const clear = (at) => near.every(shelf => Math.abs(at - shelf) >= reach) && missesPins(at);
        const spread = (_, i) => Math.round(bottom + hinge.fromEnd + ((height - 2 * hinge.fromEnd) * i) / (row.count - 1));
        return Array.from({ length: row.count }, spread).map(at => {
            const hit = near.find(shelf => Math.abs(at - shelf) < reach);
            if (hit === undefined)
                return at;
            let up = Math.ceil(hit + reach);
            while (!clear(up) && up < top)
                up++;
            return up;
        });
    };
    const shape = (hand, doorGap, edgeOffset) => shapes.hinge(hinge, hand, doorGap, edgeOffset);
    return { post: hinge.post, openingAngle: hinge.angle, heights, shape };
}
/** a drawer system's shape's dimensions, from its entry */
const drawerDimensions = (system) => ({
    sideFromCarcass: system.sideFromCarcass,
    sideThickness: system.sideThickness,
    sideHeight: system.box.sideHeight,
    fromBack: system.fromBack,
    fromFront: system.fromFront,
    holes: system.holes,
    hasGallery: system.hasGallery ?? false,
    isInner: system.inner !== undefined
});
/** an inner drawer's gap over the drawer under it, kept for innerLift */
const INNER_GAP = new WeakMap();
function drawerSystemOf(key, system) {
    const { sideHeight, backHeight, bottom, back, lift } = system.box;
    const drawerBox = (onBottom, width, thickness) => {
        const bottomBoard = {
            x: [bottom.inset / 2, width - bottom.inset / 2],
            y: [bottom.fromBack, bottom.fromBack + bottom.depth],
            h: [0, thickness]
        };
        const backBoard = {
            x: [back.inset / 2, width - back.inset / 2],
            y: [bottom.fromBack, bottom.fromBack + thickness],
            h: [thickness, thickness + backHeight]
        };
        return { lift: onBottom ? lift.bottom : lift.above, boards: [bottomBoard, backBoard] };
    };
    const innerLift = (inner) => {
        const gap = INNER_GAP.get(inner);
        if (gap === undefined)
            throw new Error(`library: ${key}: over it, a drawer not an inner one`);
        return sideHeight + gap;
    };
    const shape = (insideWidth, insideDepth) => shapes.drawerSystem(drawerDimensions(system), insideWidth, insideDepth);
    const made = { extension: system.length, drawerBox, innerLift, shape };
    if (system.inner !== undefined)
        INNER_GAP.set(made, system.inner.gap);
    return made;
}
function trapOf(trap) {
    const [shortest] = trap.drop;
    const [reachLow, reachHigh] = trap.reach;
    /** as short as its maker allows; its outlet at the wall, a pipe to it beyond its reach */
    const layout = (fromWall) => {
        const reach = Math.min(fromWall - trap.outlet.length, reachHigh);
        if (reach < reachLow)
            return undefined;
        return { drop: shortest, reach, toWall: fromWall - reach - trap.outlet.length };
    };
    const shape = ({ drop, reach, toWall }) => shapes.trap(trap, drop, reach, toWall);
    return { layout, shape };
}
function basinOf(basin) {
    const holes = basin.holes.map(hole => ({
        purpose: hole.for, diameter: hole.diameter, along: hole.along, fromBack: hole.fromBack
    }));
    const hole = (purpose) => {
        const one = holes.find(each => each.purpose === purpose);
        return one === undefined ? undefined : [one.along, -one.fromBack, basin.body.height];
    };
    return { holes, hole, shape: () => shapes.basin(basin) };
}
/** an appliance's heights: an oven's or a microwave's body on its feet and its fascia, a
    dishwasher's door, a fridge-freezer's body */
function applianceOf(kind) {
    const body = kind.entry.body;
    const heights = (feetHeight) => {
        if (kind.kind === 'fridgeFreezer')
            return { body: [0, body.height] };
        if (kind.kind === 'dishwasher') {
            const door = kind.entry.door.height;
            return { feetHeight, body: [0, body.height], door: [body.height - door, body.height] };
        }
        const fasciaBottom = feetHeight + kind.entry.fascia.bottom;
        const fasciaTop = fasciaBottom + kind.entry.fascia.height;
        const bodyRange = [feetHeight, feetHeight + body.height];
        return { feetHeight, body: bodyRange, fascia: [fasciaBottom, fasciaTop] };
    };
    return { body, heights };
}
/** the size a room gives a product, each one given over its maker's */
const sizeOver = (body, size) => ({
    width: size?.width ?? body.width,
    depth: size?.depth ?? body.depth,
    height: size?.height ?? body.height
});
/** a product drawn to the room's size, as a fixture */
const fixture = (draw, body) => ({ shape: (size) => draw(sizeOver(body, size)) });
/** what a room may ask a product as, by its kind */
function kindsOf(key, kind) {
    if (kind.kind === 'board')
        return { board: boardOf(key, kind.entry) };
    if (kind.kind === 'tile')
        return { tile: tileOf(key, kind.entry) };
    if (kind.kind === 'hinge')
        return { hinge: hingeOf(kind.entry) };
    if (kind.kind === 'drawerSystem')
        return { drawerSystem: drawerSystemOf(key, kind.entry) };
    if (kind.kind === 'ballRunners') {
        const runners = kind.entry;
        const ballRunners = {
            length: runners.length, clearance: runners.clearance, extension: runners.length,
            shape: boxWidth => shapes.ballRunners(runners, boxWidth)
        };
        return { ballRunners };
    }
    if (kind.kind === 'pullOutRunners') {
        const runners = kind.entry;
        const pullOutRunners = {
            length: runners.length, clearance: runners.clearance, extension: runners.length,
            shape: (shelfWidth, leftGap, rightGap) => shapes.pullOutRunners(runners, shelfWidth, leftGap, rightGap)
        };
        return { pullOutRunners };
    }
    if (kind.kind === 'bumper') {
        const bumper = kind.entry;
        return { bumper: { shape: doorGap => shapes.bumper(bumper.hole, doorGap) } };
    }
    if (kind.kind === 'shelfPin') {
        const pin = kind.entry;
        const hole = (fromFront, shelfBottom) => ({ fromFront, height: shelfBottom - pin.belowShelf, diameter: pin.hole.diameter });
        return { shelfPin: { hole, shape: hand => shapes.shelfPin(pin, hand) } };
    }
    if (kind.kind === 'bins') {
        const bins = kind.entry;
        return {
            bins: { shape: (insideWidth, insideDepth) => shapes.bins(bins, insideWidth, insideDepth) }
        };
    }
    if (kind.kind === 'cupHandle') {
        const handle = kind.entry;
        return { cupHandle: { shape: (hand, front) => shapes.cupHandle(handle, hand, front) } };
    }
    if (kind.kind === 'leg') {
        const leg = kind.entry;
        return { leg: { shape: height => shapes.leg(leg, height) } };
    }
    if (kind.kind === 'downlight') {
        const downlight = kind.entry;
        return { downlight: { shape: ceiling => shapes.downlight(downlight, ceiling) } };
    }
    if (kind.kind === 'pendant') {
        const pendant = kind.entry;
        return { pendant: { shape: (ceiling, shade) => shapes.pendant(pendant, ceiling, shade) } };
    }
    if (kind.kind === 'plinthGrille') {
        const grille = kind.entry;
        return { plinthGrille: { shape: maxWidth => shapes.plinthGrille(grille, maxWidth) } };
    }
    if (kind.kind === 'trap')
        return { trap: trapOf(kind.entry) };
    if (kind.kind === 'sink') {
        const entry = kind.entry;
        const sink = {
            cutout: entry.cutout, drain: [0, 0, -entry.bowl.height], shape: () => shapes.sink(entry)
        };
        return { sink };
    }
    if (kind.kind === 'hob') {
        const hob = kind.entry;
        return { hob: { cutout: hob.cutout, shape: () => shapes.hob(hob) } };
    }
    if (kind.kind === 'basin')
        return { basin: basinOf(kind.entry) };
    if (kind.kind === 'oven') {
        const oven = kind.entry;
        return {
            appliance: applianceOf(kind),
            builtIn: { shape: feetHeight => shapes.oven(oven, feetHeight) }
        };
    }
    if (kind.kind === 'microwave') {
        const microwave = kind.entry;
        return {
            appliance: applianceOf(kind),
            builtIn: { shape: feetHeight => shapes.microwave(microwave, feetHeight) }
        };
    }
    if (kind.kind === 'dishwasher') {
        const dishwasher = kind.entry;
        return {
            appliance: applianceOf(kind), standing: { shape: () => shapes.dishwasher(dishwasher) }
        };
    }
    if (kind.kind === 'fridgeFreezer') {
        const fridge = kind.entry;
        return {
            appliance: applianceOf(kind),
            fridgeFreezer: { shape: hand => shapes.fridgeFreezer(fridge, hand) }
        };
    }
    if (kind.kind === 'hood') {
        const hood = kind.entry;
        return {
            hood: { shape: (worktopBelow, toCeiling) => shapes.hood(hood, worktopBelow, toCeiling) }
        };
    }
    if (kind.kind === 'coffeeMachine') {
        const machine = kind.entry;
        return { standing: { shape: () => shapes.coffeeMachine(machine.body) } };
    }
    if (kind.kind === 'airFryer') {
        const fryer = kind.entry;
        return { standing: { shape: () => shapes.airFryer(fryer.body) } };
    }
    if (kind.kind === 'kitchenTap') {
        const tap = kind.entry;
        return { standing: { shape: () => shapes.kitchenTap(tap) } };
    }
    if (kind.kind === 'basinTap') {
        const tap = kind.entry;
        return { standing: { shape: () => shapes.basinTap(tap) } };
    }
    if (kind.kind === 'glassDoor') {
        const door = kind.entry;
        return { glassDoor: { shape: hand => shapes.glassDoor(door, hand) } };
    }
    if (kind.kind === 'showerScreen') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.showerScreen(dimensions.fixedWidth, size), body) };
    }
    return { ...fixtureKind(kind) };
}
/** a product drawn to the room's size: its kind, by its shape */
function fixtureKind(kind) {
    if (kind.kind === 'mirror')
        return { fixture: fixture(shapes.mirror, kind.entry.body) };
    if (kind.kind === 'linearDrain') {
        return { fixture: fixture(shapes.linearDrain, kind.entry.body) };
    }
    if (kind.kind === 'wallCabinet' || kind.kind === 'box') {
        const { body, dimensions } = kind.entry;
        const draw = kind.kind === 'box' ? shapes.box : shapes.wallCabinet;
        return { fixture: fixture(size => draw(dimensions.material, size), body) };
    }
    if (kind.kind === 'towelRail') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.towelRail(dimensions, size), body) };
    }
    if (kind.kind === 'wcFrame') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.wcFrame(dimensions, size), body) };
    }
    if (kind.kind === 'showerCorner') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.showerCorner(dimensions, size), body) };
    }
    if (kind.kind === 'showerSet') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.showerSet(dimensions, size), body) };
    }
    if (kind.kind === 'floorTap') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.floorTap(dimensions, size), body) };
    }
    if (kind.kind === 'bath') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.bath(dimensions, size), body) };
    }
    if (kind.kind === 'wcBowl') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.wcBowl(dimensions, size), body) };
    }
    if (kind.kind === 'pipe') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.pipe(dimensions, size), body) };
    }
    if (kind.kind === 'riser') {
        const { body, dimensions } = kind.entry;
        return { fixture: fixture(size => shapes.riser(dimensions, size), body) };
    }
    return {};
}
/* ================= PRODUCTS ================= */
function priceOf(common, shops) {
    const price = common.price;
    if (price === undefined)
        return undefined;
    const shop = price.shop === undefined ? undefined
        : found(shops.get(price.shop), `shop ${price.shop}`);
    return {
        amount: price.amount,
        ...(shop === undefined ? {} : { shop }),
        ...(price.checked === undefined ? {} : { checked: price.checked })
    };
}
function productOf(key, group, entry, shops) {
    const { common, kind } = entry;
    const kinds = kindsOf(key, kind);
    const look = lookOf(kind);
    const price = priceOf(common, shops);
    return Object.freeze({
        key,
        group,
        name: common.name,
        ...(common.spec === undefined ? {} : { spec: common.spec }),
        ...(common.maker === undefined ? {} : { maker: common.maker }),
        ...(common.source === undefined ? {} : { source: common.source }),
        ...(common.note === undefined ? {} : { note: common.note }),
        ...(common.pack === undefined ? {} : { pack: common.pack }),
        ...(common.code === undefined ? {} : { code: common.code }),
        ...(common.decor === undefined ? {} : { decor: common.decor }),
        ...(common.metal === undefined ? {} : { metal: common.metal }),
        ...(common.unit === undefined ? {} : { unit: common.unit }),
        ...(price === undefined ? {} : { price }),
        links: common.links ?? [],
        ...(look === undefined ? {} : { look }),
        kind(name) {
            const asked = kinds[name];
            if (asked === undefined)
                throw new Error(`library: ${key}: not a ${name}`);
            return asked;
        }
    });
}
/* ================= THE CATALOG ================= */
const shopOf = (shop) => ({ name: shop.name, links: shop.links ?? [] });
async function open(folder) {
    const read = (path, format, version, schema) => json.read(new URL(path, folder), format, version, `library: ${path}`, schema);
    const index = await read('catalog.json', 'catalog', CATALOG_VERSION, CATALOG_FILE);
    const [shopsFile, materialsFile, ...groupFiles] = await Promise.all([
        read('shops.json', 'shops', SHOPS_VERSION, SHOPS_FILE),
        read('materials.json', 'materials', MATERIALS_VERSION, MATERIALS_FILE),
        ...index.groups.map(group => read(`products/${group}.json`, 'products', PRODUCTS_VERSION, PRODUCTS_FILE))
    ]);
    const shops = new Map(shopsFile.shops.map(([key, shop]) => [key, shopOf(shop)]));
    const materials = new Map(materialsFile.materials);
    /* every product by key, with its group; a key in two groups is a fault */
    const entries = new Map();
    const keysOf = new Map();
    index.groups.forEach((group, i) => {
        const products = found(groupFiles[i], `products/${group}.json`).products;
        keysOf.set(group, products.map(([key]) => key));
        for (const [key, data] of products) {
            const twice = entries.get(key);
            if (twice !== undefined)
                throw new Error(`library: ${key} in ${twice.group} and in ${group}`);
            entries.set(key, { group, data });
        }
    });
    const made = new Map();
    const product = (key, options) => {
        const entry = found(entries.get(key), `product ${key}`);
        const pairs = Object.entries(options ?? {}).sort(([first], [second]) => first < second ? -1 : first > second ? 1 : 0);
        const id = `${key} ${JSON.stringify(pairs)}`;
        const known = made.get(id);
        if (known !== undefined)
            return known;
        const result = productOf(key, entry.group, readProduct(entry.group, key, entry.data, pairs), shops);
        made.set(id, result);
        return result;
    };
    /* every product made once now, each option chosen in turn (a product sold in lengths has its
       length in its options), so a fault in the data shows when the catalog opens */
    const variantsOf = new Map();
    for (const [key, entry] of entries) {
        const options = optionsOf(entry.group, key, entry.data);
        const variants = options.size === 0 ? [{}] : [...options].flatMap(([field, values]) => values.map((value) => ({ [field]: value })));
        for (const each of variants)
            product(key, each);
        variantsOf.set(key, variants);
    }
    const textures = new Map();
    const texture = (key) => {
        const known = textures.get(key);
        if (known !== undefined)
            return known;
        const reading = read(`textures/${key}.json`, 'texture', TEXTURE_VERSION, TEXTURE_FILE);
        textures.set(key, reading);
        return reading;
    };
    return Object.freeze({
        product,
        groups: () => index.groups,
        productKeys: (group) => found(keysOf.get(group), `group ${group}`),
        variants: (key) => found(variantsOf.get(key), `product ${key}`),
        materialKeys: () => [...materials.keys()],
        material: (key) => found(materials.get(key), `material ${key}`),
        texture
    });
}
export const catalogs = { open };
