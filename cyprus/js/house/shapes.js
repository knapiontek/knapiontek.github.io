// ts/src/house/shapes.ts: house/shapes, implemented. Its contract: api/house/shapes.d.ts.
//
// In sections: the sides of the house; the house placed; the prisms of the model; the elements;
// the roof; the windows and the outer doors; the roof windows; the inner doors; the stair; what
// is drawn; the site; the house in 3D; its check: no solid in another.
import { geometry } from '../core/geometry.js';
import { rooms as roomAssembly } from '../room/assembly.js';
const { plane, region, slope, solid, vector } = geometry;
const SIDE = {
    E: { axis: 'x', sign: 1 }, W: { axis: 'x', sign: -1 },
    N: { axis: 'y', sign: 1 }, S: { axis: 'y', sign: -1 }, up: { axis: 'h', sign: 1 },
    down: { axis: 'h', sign: -1 }
};
/* ================= THE HOUSE PLACED ================= */
const DEG = Math.PI / 180;
const plus = (zero, offset) => [zero[0] + offset[0], zero[1] + offset[1], zero[2] + offset[2]];
/** a node's box in the house: its zero, its size */
const boxAt = (zero, size) => ({ x: [zero[0], zero[0] + size[0]], y: [zero[1], zero[1] + size[1]],
    h: [zero[2], zero[2] + size[2]] });
/** a line of a node's (over y, h, in its axes), in the house's */
const lineIn = (line, zero) => ({ ...line, h: line.h + zero[2], y: line.y + zero[1] });
/** every element and opening of the house with its zero and box in the house's axes */
function placed(house) {
    const elements = [];
    const openings = [];
    const group = (zero, list) => {
        for (const element of list) {
            const type = house.types[element.type];
            if (type === undefined)
                throw new Error(`house: ${element.id}: type ${element.type}`);
            const at = plus(zero, element.offset);
            const wall = { element, type, zero: at, box: boxAt(at, element.size) };
            elements.push(wall);
            for (const opening of element.openings ?? []) {
                const own = plus(at, opening.offset);
                openings.push({ opening, wall, zero: own, box: boxAt(own, opening.size) });
                if (opening.kind !== 'gate' && opening.kind !== 'entrance')
                    continue;
                for (const window of opening.windows ?? []) {
                    const beside = plus(own, window.offset);
                    openings.push({ opening: window, wall, zero: beside, box: boxAt(beside, window.size) });
                }
            }
        }
    };
    group(house.foundation.offset, house.foundation.elements);
    for (const floor of house.floors)
        group(floor.offset, floor.elements);
    group(house.facade.offset, house.facade.elements);
    group(house.roof.offset, house.roof.elements);
    return { elements, openings };
}
function roofLines(house) {
    const { roof } = house;
    const tan = Math.tan(roof.pitch * DEG);
    return {
        tan, depth: roof.thickness / Math.cos(roof.pitch * DEG),
        under: [{ height: roof.eave, rise: tan }, { height: roof.eave + tan * roof.width, rise: -tan }]
    };
}
/** a line of the model (its height at y, rising the roof's pitch toward +y or −y) as a slope */
const slopeOf = (line, roof) => ({ height: line.h - line.pitch * roof.tan * line.y, rise: line.pitch * roof.tan });
/** the plane facing +x: its x along y, its y along h */
const ACROSS_X = { normal: [1, 0, 0], offset: 0 };
/** a section over y, h swept along x */
const alongX = (section, x) => solid.sweep(ACROSS_X, section, x);
/** a box under its slopes; through a section over y, h (none: the box's) */
function prism(box, under, section) {
    const cut = solid.cut(solid.of(box), under.map(slope.under));
    return section === undefined ? cut
        : solid.intersect(cut, alongX(region.ofPolygon(section), box.x));
}
/** the limits of an open range along an axis, as half-spaces */
function limits(range, axis) {
    const along = (sign) => [axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0];
    return [
        ...(range?.from === undefined ? [] : [{ normal: along(-1), offset: -range.from }]),
        ...(range?.to === undefined ? [] : [{ normal: along(1), offset: range.to }])
    ];
}
/** a rect over u, h: a region of a wall's plane */
const rect2 = (u, h) => region.ofRect({ x: u, y: h });
/** the part of a region between u = from and u = to */
const stripOf = (of, from, to) => region.clip(of, [{ normal: [-1, 0], offset: -from }, { normal: [1, 0], offset: to }]);
/** the part of a region within width of middle along h: a bar across it */
const bandOf = (of, axis, middle, width) => {
    const normal = (sign) => [axis === 0 ? sign : 0, axis === 1 ? sign : 0];
    return region.clip(of, [{ normal: normal(-1), offset: -(middle - width / 2) },
        { normal: normal(1), offset: middle + width / 2 }]);
};
/** a region less every region of a list */
const less = (of, cuts) => cuts.reduce((rest, cut) => region.minus(rest, cut), of);
/** a solid less every solid of a list */
const lessAll = (of, cuts) => cuts.reduce((rest, cut) => solid.minus(rest, cut), of);
/** the middle of a solid's heights */
const middleOf = (of) => {
    const heights = solid.heights(of);
    return heights === undefined ? 0 : (heights[0] + heights[1]) / 2;
};
function houseShapesOf(house) {
    const given = [];
    const movers = new Map();
    const give = (id, zero, part) => {
        if (!solid.isEmpty(part.solid))
            given.push({ id, zero, part });
    };
    const roof = roofLines(house);
    const { elements, openings } = placed(house);
    const levels = house.floors.map(floor => floor.level);
    const floorOf = (h) => (h < house.split ? levels[0] : levels[levels.length - 1]) ?? '';
    const frames = house.frames;
    /* ---------- the prisms of the model ---------- */
    const elementPrism = (placedElement) => {
        const { element, zero, box } = placedElement;
        const lines = (element.below ?? []).map(line => slopeOf(lineIn(line, zero), roof));
        const section = element.section?.map((point) => [point[0] + zero[1], point[1] + zero[2]]);
        return prism(box, element.top === 'roof' ? [...lines, ...roof.under] : lines, section);
    };
    const openingPrism = (opening) => {
        const below = 'below' in opening.opening ? opening.opening.below ?? [] : [];
        return prism(opening.box, below.map(line => slopeOf(lineIn(line, opening.zero), roof)));
    };
    const elementById = new Map(elements.map(each => [each.element.id, each]));
    const voids = new Map(house.stair.voids.map(each => {
        const zero = plus(house.stair.offset, each.offset);
        return [each.id, each.boxes.map(box => solid.of(boxAt(plus(zero, box.offset), box.size)))];
    }));
    const cutPrisms = (id) => {
        const element = elementById.get(id);
        return element ? [elementPrism(element)] : voids.get(id) ?? [];
    };
    const openingPrisms = openings.map(openingPrism);
    /* ---------- the elements: cut, split between the floors, finished ---------- */
    const finishCuts = (rule) => [
        ...limits(rule.x, 0), ...limits(rule.y, 1), ...limits(rule.h, 2),
        ...(rule.below ?? []).map(line => slope.under(slopeOf(line, roof)))
    ];
    /** a side's outward direction */
    const outward = (side) => {
        const { axis, sign } = SIDE[side];
        return [axis === 'x' ? sign : 0, axis === 'y' ? sign : 0, axis === 'h' ? sign : 0];
    };
    const SIDES = ['N', 'S', 'E', 'W', 'up', 'down'];
    /** a point in a box (a millimetre's give) */
    const within = (box, point) => point[0] > box.x[0] - 1
        && point[0] < box.x[1] + 1 && point[1] > box.y[0] - 1 && point[1] < box.y[1] + 1
        && point[2] > box.h[0] - 1 && point[2] < box.h[1] + 1;
    /** a box's bound on a side (its x, y or h there) */
    const boundOf = (box, side) => {
        const { axis, sign } = SIDE[side];
        const range = axis === 'x' ? box.x : axis === 'y' ? box.y : box.h;
        return sign > 0 ? range[1] : range[0];
    };
    /* the facade's finish: coats on the faces (core/paint), the element as it is under them.
       A face of the element's box on one of its outer sides is finished, as the elevation of
       that side has it; a reveal of an opening through it (a face in the opening's box), as the
       elevation of the opening's side; every other face bare. An elevation: the element's own
       finish (an EPS's), the rules of that side (or of none, or naming the element) over it, a
       later over an earlier. A face takes the field the material behind it is in: a field's
       bound in the face's plane counts it in only when the field runs on behind it */
    const coatsOf = (each, of) => {
        const { type, element, box } = each;
        const outer = element.outer ?? [];
        if (!outer.length)
            return [];
        const through = openings.flatMap(opening => ('outer' in opening.opening
            && outer.includes(opening.opening.outer) ? [{ box: opening.box,
                side: opening.opening.outer }] : [])).filter(opening => opening.box.x[0] < box.x[1]
            && opening.box.x[1] > box.x[0]
            && opening.box.y[0] < box.y[1] && opening.box.y[1] > box.y[0]
            && opening.box.h[0] < box.h[1] && opening.box.h[1] > box.h[0]);
        /* the elevation a face is finished as: its side's, if outer; an opening's it is a reveal of */
        const elevationOf = (face) => {
            const on = SIDES.find(side => vector.dot(face.normal, outward(side)) > 1 - 1e-9
                && face.points.every(point => {
                    const { axis } = SIDE[side];
                    return Math.abs(point[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] - boundOf(box, side)) < 1;
                }));
            if (on)
                return outer.includes(on) ? on : undefined;
            return through.find(opening => face.points.every(point => within(opening.box, point)))
                ?.side;
        };
        return solid.faces(of).flatMap(face => {
            const side = elevationOf(face);
            if (!side)
                return [];
            const at = plane.of(face);
            const whole = plane.region(at, face);
            /* a field's bounds on the face: across it, cut; along it (parallel), in or out whole */
            const fieldOf = (rule) => {
                const cuts = finishCuts(rule);
                const inside = cuts.every(cut => {
                    if (Math.abs(Math.abs(vector.dot(cut.normal, face.normal)) - 1) > 1e-9)
                        return true;
                    const gap = cut.offset - vector.dot(cut.normal, face.points[0] ?? [0, 0, 0]);
                    return gap > 1e-6 || (gap > -1e-6 && vector.dot(cut.normal, face.normal) > 0);
                });
                return inside ? region.clip(whole, cuts.filter(cut => Math.abs(Math.abs(vector.dot(cut.normal, face.normal)) - 1) > 1e-9)
                    .map(cut => plane.cut(at, cut))) : region.ofRect({ x: [0, 0], y: [0, 0] });
            };
            const rules = house.finishes.filter(rule => (rule.elements
                ? rule.elements.includes(element.id) : !!type.facade)
                && (!rule.side || rule.side === side));
            const looks = [
                ...(type.facade ? [{ look: type.material, area: whole }] : []),
                ...rules.map(rule => ({ look: rule.material, area: fieldOf(rule) }))
            ];
            return looks.flatMap(({ look, area }) => region.polygons(area).map((polygon) => ({ form: 'coat', face: { points: polygon.map(point => plane.unproject(at, point)),
                    normal: face.normal }, look, layer: 'facade' })));
        });
    };
    for (const each of elements) {
        const { element, type } = each;
        let cut = lessAll(elementPrism(each), (element.cuts ?? []).flatMap(cutPrisms));
        if (type.opened)
            cut = lessAll(cut, openingPrisms);
        const halves = solid.split(cut, house.split);
        for (const half of [halves.below, halves.above]) {
            const coats = coatsOf(each, half);
            give(element.id, each.zero, {
                solid: half, material: type.facade ? type.facade.raw : type.material, cap: type.cap,
                floor: element.floor ?? type.floor ?? floorOf(middleOf(half)),
                ...(coats.length ? { coats } : {})
            });
        }
    }
    /* ---------- the roof: two slopes less its cuts and the roof windows ---------- */
    const { roof: model } = house;
    /** the slope a span of y is under: the nearer eave's */
    const slopeFor = (y) => roof.under[(y[0] + y[1]) / 2 > model.width / 2 ? 1 : 0];
    /** a slab of the roof between y and y′ along a slope, from depth[0] to depth[1] over it */
    const slopeSlab = (x, y, along, depth) => {
        const h = (at) => slope.heightAt(along, at);
        return alongX(region.ofPolygon([[y[0], h(y[0]) + depth[0]], [y[1], h(y[1]) + depth[0]],
            [y[1], h(y[1]) + depth[1]], [y[0], h(y[0]) + depth[1]]]), x);
    };
    /** a slab square to a slope: between the lines square to it through the roof's top at y and
        y′, from depth[0] to depth[1] over its underside */
    const squareSlab = (x, y, along, depth) => {
        const at = (where, over) => {
            const t = (over - roof.depth) / (1 + along.rise * along.rise);
            return [where - along.rise * t, slope.heightAt(along, where) + roof.depth + t];
        };
        return alongX(region.ofPolygon([at(y[0], depth[0]), at(y[1], depth[0]),
            at(y[1], depth[1]), at(y[0], depth[1])]), x);
    };
    const roofWindows = model.windows.map(window => {
        const zero = plus(model.offset, window.offset);
        const box = boxAt(zero, window.size);
        return { window, zero, x: box.x, y: box.y };
    });
    {
        const zero = model.offset;
        const slopes = [
            slopeSlab(model.x, [0, model.width / 2], roof.under[0], [0, roof.depth]),
            slopeSlab(model.x, [model.width / 2, model.width], roof.under[1], [0, roof.depth])
        ];
        const holes = [...model.cuts.flatMap(cutPrisms), ...roofWindows.map(window => squareSlab(window.x, window.y, slopeFor(window.y), [-roof.depth, 2 * roof.depth]))];
        for (const each of slopes) {
            give(model.id, zero, {
                solid: lessAll(each, holes), material: model.faces.top, cap: model.cap,
                floor: model.floor, layer: 'roofPlanes', faces: model.faces, eaves: [0, model.width]
            });
        }
    }
    /* ---------- the windows and the outer doors: flush with their wall's outer face ---------- */
    /** a part drawn as it is, never cut */
    const fixture = (id, zero, of, material, edges = false) => give(id, zero, { solid: of, material, cap: material, floor: floorOf(middleOf(of)),
        ...(edges ? {} : { edges: false }) });
    /** the plane of an opening, its wall's outer face toward outer */
    const planeOf = (opening, outer) => {
        const side = SIDE[outer];
        const wall = opening.wall.box;
        const face = side.axis === 'x' ? wall.x[side.sign > 0 ? 1 : 0] : wall.y[side.sign > 0 ? 1 : 0];
        const facesX = side.axis === 'x';
        const span = facesX ? opening.box.y : opening.box.x;
        const below = 'below' in opening.opening ? opening.opening.below ?? [] : [];
        const heads = facesX ? below.map(line => {
            const along = slopeOf(lineIn(line, opening.zero), roof);
            return { normal: [-along.rise, 1], offset: along.height };
        }) : [];
        const outline = region.clip(rect2(span, opening.box.h), heads);
        const across = (depth) => {
            const ends = [face - side.sign * depth[0], face - side.sign * depth[1]];
            return [Math.min(...ends), Math.max(...ends)];
        };
        const slab = (of, depth) => {
            const [low, high] = across(depth);
            if (facesX)
                return alongX(of, [low, high]);
            /* facing y: the plane facing −y, its x along x, its y along h */
            return solid.sweep({ normal: [0, -1, 0], offset: 0 }, of, [-high, -low]);
        };
        return { outline, facesX, slab };
    };
    /** a leaf: its grooves, its handle where its node puts it (none: no handle) */
    const leafFixtures = (door, id, zero, plane, of, box, handleAt) => {
        const look = frames.leaves[door.kind];
        fixture(id, zero, plane.slab(of, look.depth), look.material);
        const [h1, h2] = box.h;
        const handle = handleAt === undefined || !look.handle ? undefined
            : rect2([handleAt - look.handle.width / 2, handleAt + look.handle.width / 2], [h1 + look.handle.centre - look.handle.length / 2,
                h1 + look.handle.centre + look.handle.length / 2]);
        if (handle && look.handle) {
            fixture(id, zero, plane.slab(handle, look.handle.depth), look.handle.material);
        }
        for (let i = 1; i <= look.grooves; i++) {
            const groove = bandOf(of, 1, h1 + (h2 - h1) * i / (look.grooves + 1), look.grooveHeight);
            fixture(id, zero, plane.slab(less(groove, handle ? [handle] : []), look.grooveDepth), look.groove);
        }
    };
    /** a glazed opening's frame, bars and glass: the frame inset all round, mullions through,
        transoms stopping at them; the panes the glass between the bars */
    const glazedFixtures = (glazed, id, zero, plane, outline) => {
        const inner = region.polygons(outline).map(polygon => region.inset(polygon, frames.width))
            .reduce((all, each) => region.union(all, each));
        const cols = glazed.cols ?? 1;
        const bounds = region.polygons(inner).flatMap(polygon => polygon.map(point => point[0]));
        const [u1, u2] = [Math.min(...bounds), Math.max(...bounds)];
        const mullions = [];
        for (let i = 1; i < cols; i++) {
            mullions.push(bandOf(inner, 0, u1 + (u2 - u1) * i / cols, frames.bar));
        }
        const transoms = (glazed.transoms ?? []).map(h => less(bandOf(inner, 1, h + zero[2], frames.bar), mullions));
        const bars = [...mullions, ...transoms];
        for (const piece of [region.minus(outline, inner), ...bars]) {
            fixture(id, zero, plane.slab(piece, [0, frames.depth]), frames.material);
        }
        const glass = [(frames.depth - frames.glassDepth) / 2,
            (frames.depth + frames.glassDepth) / 2];
        fixture(id, zero, plane.slab(less(inner, bars), glass), frames.glass);
    };
    for (const each of openings) {
        const { opening } = each;
        if (opening.kind === 'door')
            continue;
        const plane = planeOf(each, opening.outer);
        if (!('leaves' in opening)) {
            glazedFixtures(opening, opening.id, each.zero, plane, plane.outline);
            continue;
        }
        for (const leaf of opening.leaves) {
            const zero = plus(each.zero, leaf.offset);
            const box = boxAt(zero, leaf.size);
            const along = plane.facesX ? box.y : box.x;
            leafFixtures(opening, leaf.id, zero, plane, stripOf(plane.outline, along[0], along[1]), box, leaf.handle === undefined ? undefined : along[0] + leaf.handle);
        }
    }
    /* ---------- the roof windows: in the slope, four bars and the glass between ---------- */
    for (const { window, zero, x, y } of roofWindows) {
        const look = model.windowFrame;
        const across = look.width * Math.cos(model.pitch * DEG);
        const along = slopeFor(y);
        const over = (depth) => [roof.depth + depth[0], roof.depth + depth[1]];
        const inner = [x[0] + look.width, x[1] - look.width];
        const bars = [
            [[x[0], inner[0]], y], [[inner[1], x[1]], y],
            [inner, [y[0], y[0] + across]], [inner, [y[1] - across, y[1]]]
        ];
        for (const [bx, by] of bars) {
            give(window.id, zero, { solid: squareSlab(bx, by, along, over(look.frame)),
                material: look.material, cap: look.material, floor: model.floor, edges: false });
        }
        give(window.id, zero, { solid: squareSlab(inner, [y[0] + across, y[1] - across], along, over(look.glass)), material: look.glazing, cap: look.glazing, floor: model.floor,
            edges: false });
    }
    /* ---------- the inner doors: hidden, the leaf flush with the wall on the door's flush side, a
       frame of two steps; the leaf and its handles turn about the hinge ---------- */
    const look = frames.innerDoor;
    for (const each of openings) {
        const { opening, zero } = each;
        if (opening.kind !== 'door')
            continue;
        const { x, y, h } = each.box;
        const runsX = x[1] - x[0] > y[1] - y[0];
        const [u1, u2] = runsX ? x : y;
        const [n1, n2] = runsX ? y : x;
        const sign = SIDE[opening.opens].sign;
        const flushSign = SIDE[opening.flush].sign;
        const flush = flushSign > 0 ? n2 : n1;
        const back = flush - flushSign * look.depth;
        const middle = (flush + back) / 2;
        const near = sign === flushSign ? [middle, flush] : [back, middle];
        const far = sign === flushSign ? [back, middle] : [middle, flush];
        const face = sign === flushSign ? flush : back;
        /** a box from ranges along the wall, across it and up, in the house's axes */
        const boxOf = (u, n, up) => {
            const across = [Math.min(n[0], n[1]), Math.max(n[0], n[1])];
            return solid.of(runsX ? { x: u, y: across, h: up } : { x: across, y: u, h: up });
        };
        const steps = [[near, look.frame], [far, look.stop]];
        for (const [depth, width] of steps) {
            fixture(opening.id, zero, boxOf([u1, u1 + width], depth, [h[0], h[1] - width]), look.frameMaterial, true);
            fixture(opening.id, zero, boxOf([u2 - width, u2], depth, [h[0], h[1] - width]), look.frameMaterial, true);
            fixture(opening.id, zero, boxOf([u1, u2], depth, [h[1] - width, h[1]]), look.frameMaterial, true);
        }
        const a = u1 + look.frame + look.gap;
        const b = u2 - look.frame - look.gap;
        const floor = floorOf((h[0] + h[1]) / 2);
        const leaf = (of, material) => give(opening.id, zero, { solid: of, material, cap: material, floor, mover: 'leaf' });
        leaf(boxOf([a, b], near, [h[0] + look.bottom, h[1] - look.frame - look.gap]), look.material);
        leaf(boxOf([u1 + look.stop + look.gap, u2 - look.stop - look.gap], far, [h[0] + look.bottom, h[1] - look.stop - look.gap]), look.material);
        const hinge = SIDE[opening.hinge].sign > 0 ? b : a;
        const free = hinge === a ? b : a;
        const inward = free > hinge ? -1 : 1;
        const handle = look.handle;
        const hu = free + inward * handle.inset;
        const hh = h[0] + handle.height;
        const faces = [[face, sign], [face - sign * look.depth, -sign]];
        for (const [f, out] of faces) {
            leaf(boxOf([hu - handle.rosette / 2, hu + handle.rosette / 2], [f, f + out * handle.rosetteDepth], [hh - handle.rosette / 2, hh + handle.rosette / 2]), handle.material);
            const lever = inward > 0 ? [hu, hu + handle.lever] : [hu - handle.lever, hu];
            leaf(boxOf(lever, [f + out * handle.offset, f + out * (handle.offset + handle.width)], [hh - handle.width / 2, hh + handle.width / 2]), handle.material);
        }
        /* the hinge: an upright axis on the opening face */
        const axis = runsX ? [hinge, face] : [face, hinge];
        const turn = (runsX ? Math.sign(free - hinge) * sign : -Math.sign(free - hinge) * sign) > 0;
        movers.set(opening.id, [{
                id: 'leaf', pivot: [axis[0] - zero[0], axis[1] - zero[1], h[0] - zero[2]], axis: [0, 0, 1],
                sign: turn ? 1 : -1, travel: look.angle
            }]);
    }
    /* ---------- the stair: floating treads, the landing a flight of one ---------- */
    {
        const { stair } = house;
        const base = house.floors[0]?.offset[2] ?? 0;
        const top = house.floors[house.floors.length - 1]?.offset[2] ?? 0;
        const rise = (top - base) / stair.risers;
        for (const flight of stair.flights) {
            const step = (flight.y[1] - flight.y[0]) / flight.count;
            for (let i = 0; i < flight.count; i++) {
                const ya = flight.y[0] + i * step;
                const yb = ya + step;
                const at = base + (flight.first + i) * rise;
                const tread = solid.of({
                    x: [Math.min(...flight.x), Math.max(...flight.x)],
                    y: [Math.min(ya, yb), Math.max(ya, yb)], h: [at - stair.tread, at]
                });
                give(stair.id, stair.offset, { solid: tread, material: stair.material,
                    cap: stair.material, floor: floorOf(middleOf(tread)) });
            }
        }
    }
    /* ---------- each node its shape, its parts in its own axes; every node drawn one ---------- */
    const drawn = new Map();
    const ids = [...elements.map(each => each.element.id), ...openings.flatMap(each => [each.opening.id, ...('leaves' in each.opening ? each.opening.leaves.map(leaf => leaf.id)
                : [])]), ...model.windows.map(window => window.id), model.id, house.stair.id];
    for (const id of ids)
        drawn.set(id, { parts: [], movers: movers.get(id) ?? [] });
    for (const { id, zero, part } of given) {
        const offset = [-zero[0], -zero[1], -zero[2]];
        const moved = { ...part, solid: solid.place({ offset, turn: 0 }, part.solid),
            ...(part.coats === undefined ? {} : { coats: part.coats.map(coat => ({ ...coat,
                    face: { ...coat.face, points: coat.face.points.map(point => plus(point, offset)) } })) }),
            ...(part.eaves === undefined ? {} : { eaves: [part.eaves[0] - zero[1],
                    part.eaves[1] - zero[1]] }) };
        drawn.get(id)?.parts.push(moved);
    }
    return Object.fromEntries([...drawn].map(([id, shape]) => [id, shape]));
}
/* ================= THE SITE ================= */
/** the site's parts, in its axes: the lawn round the house's footprint (the box round its
    elements; none round: the whole rect), the surfaces on the lawn; drawn without edges */
function siteShape(file) {
    const { lawn, house } = file;
    const boxes = placed(house).elements.map(each => each.box);
    const [x0, y0] = house.offset;
    const foot = {
        x: [x0 + Math.min(...boxes.map(box => box.x[0])), x0 + Math.max(...boxes.map(box => box.x[1]))],
        y: [y0 + Math.min(...boxes.map(box => box.y[0])), y0 + Math.max(...boxes.map(box => box.y[1]))]
    };
    const { x, y } = lawn.rect;
    const strips = lawn.aroundHouse ? [
        { x, y: [y[0], foot.y[0]] }, { x, y: [foot.y[1], y[1]] },
        { x: [x[0], foot.x[0]], y: foot.y }, { x: [foot.x[1], x[1]], y: foot.y }
    ] : [lawn.rect];
    const top = lawn.h;
    const part = (rect, h, material) => ({
        solid: solid.of({ ...rect, h }), material, cap: material, floor: file.floor, edges: false
    });
    return { movers: [], parts: [
            ...strips.filter(rect => rect.x[0] < rect.x[1] && rect.y[0] < rect.y[1])
                .map(rect => part(rect, [top - lawn.depth, top], lawn.material)),
            ...file.surfaces.map(surface => part(surface.rect, [top, surface.h], surface.material))
        ] };
}
/** the shapes of the site and its house */
const shapes = (file) => ({ ...houseShapesOf(file.house), [file.id]: siteShape(file) });
/* ================= THE HOUSE IN 3D ================= */
/** a room's lamps' layers (room/assembly): what lights a room is none of its furniture */
const LAMPS = ['downlights', 'pendants'];
const NOTHING = { parts: [], lights: [], movers: [] };
/** a part of the house as a model's: its look a material's or, a roof's, by side; its coats
    after it (the facade's finish on its faces) */
const housePart = (part) => [{
        form: 'solid', solid: part.solid, cap: part.cap, floor: part.floor,
        look: part.faces && part.eaves ? { ...part.faces, eavesAt: part.eaves } : part.material,
        ...(part.layer === undefined ? {} : { layer: part.layer }),
        ...(part.edges === false ? { edges: false } : {}),
        ...(part.mover === undefined ? {} : { mover: part.mover })
    }, ...part.coats ?? []];
/** a room's parts, the fittings in its metal */
function roomParts(parts, metal, where) {
    return parts.flatMap((part, piece) => {
        /* a board as its board draws it: its solids one piece */
        if (part.form === 'board') {
            return part.solids.map(each => ({ ...each, layer: part.layer, piece }));
        }
        if (part.material !== 'metal')
            return [part];
        if (metal === undefined)
            throw new Error(`${where}: a part in the fittings' metal, no metal`);
        return [{ ...part, material: metal }];
    });
}
/** what a room's node is drawn with */
function roomDrawn(data, metal, where) {
    switch (data.kind) {
        case 'fixture':
            return { parts: roomParts(data.shape.parts, metal, where), lights: data.shape.lights,
                movers: data.shape.movers };
        case 'casing':
            return { ...NOTHING, parts: roomParts(data.parts, metal, where) };
        case 'tiles':
            return { ...NOTHING, parts: data.faces.map((face) => ({ form: 'coat',
                    face: { points: face.points, normal: face.normal }, look: face.look,
                    layer: data.layer })) };
        default: {
            const cabinet = data;
            return { parts: roomParts([...cabinet.parts, ...cabinet.shape?.parts ?? []], metal, where),
                lights: cabinet.shape?.lights ?? [], movers: [...cabinet.movers,
                    ...cabinet.shape?.movers ?? []] };
        }
    }
}
/** a node of a room's, of the house's tree's (a room's nodes have their parts, a shape, faces;
    the house's are drawn by their shapes) */
const roomNodeOf = (data) => ('parts' in data || 'shape' in data || 'faces' in data ? data : undefined);
/** a node's own layer (none: its parent's) */
const layerOf = (data) => ('layer' in data ? data.layer : undefined);
/** a node's own floor: a floor's level, an element's or its type's (none: its parent's) */
function floorOf(data) {
    if (data.kind === 'floor')
        return data.level;
    if (data.kind === 'site')
        return data.floor;
    if (data.kind === 'element')
        return data.element.floor ?? data.type.floor;
    return undefined;
}
function model3d(house, shapes) {
    const metals = new Map(house.rooms.map(({ id, room }) => [id, room.metal]));
    const walk = (node, above) => {
        const { data } = node;
        const path = above.path ? `${above.path}/${node.id}` : node.id;
        const inRoom = roomNodeOf(data);
        const shape = inRoom ? undefined : shapes[node.id];
        const drawn = inRoom ? roomDrawn(inRoom, metals.get(above.room ?? ''), path)
            : shape ? { ...NOTHING, parts: shape.parts.flatMap(housePart), movers: shape.movers }
                : NOTHING;
        const parts = new Set(shape?.parts.map(part => part.floor));
        const [only] = parts;
        const floor = floorOf(data) ?? (parts.size === 1 ? only : undefined) ?? above.floor;
        const layer = layerOf(data) ?? above.layer;
        const own = { path, ...(layer === undefined ? {} : { layer }),
            ...(floor === undefined ? {} : { floor }),
            ...(data.kind === 'room' ? { room: node.id } : above.room ? { room: above.room } : {}) };
        const cabinet = inRoom && inRoom.kind !== 'fixture' && inRoom.kind !== 'casing'
            && inRoom.kind !== 'tiles' ? inRoom : undefined;
        const fixture = inRoom?.kind === 'fixture' ? inRoom : undefined;
        const furniture = above.room !== undefined && above.path.endsWith(`/${above.room}`)
            && (cabinet?.kind === 'group' || (fixture !== undefined && !LAMPS.includes(fixture.layer)));
        const product = fixture?.product.key ?? cabinet?.product?.key;
        const modelled = {
            name: data.name, ...(layer === undefined ? {} : { layer }),
            ...(floor === undefined ? {} : { floor }),
            ...(cabinet?.kind === 'group' ? { cabinets: true } : {}),
            ...(furniture ? { furniture: true } : {}),
            ...(cabinet?.kind === 'carcass' ? { wholeFromAbove: true } : {}),
            ...(product === undefined ? {} : { product }),
            parts: drawn.parts, lights: drawn.lights, movers: drawn.movers,
            ...(cabinet?.moves === undefined ? {} : { mover: cabinet.moves })
        };
        return { id: node.id, offset: node.offset, turn: node.turn,
            ...(node.extent === undefined ? {} : { extent: node.extent }), data: modelled,
            ...(node.children === undefined ? {} : {
                children: node.children.map(child => walk(child, own))
            }) };
    };
    return walk(house.tree, { path: '' });
}
function check(house, shapes) {
    const found = [];
    const at = new Map();
    const walk = (node, parent, above) => {
        const axes = geometry.axes.compose(parent, { offset: node.offset, turn: node.turn });
        const path = above ? `${above}/${node.id}` : node.id;
        const { data } = node;
        if (data.kind === 'room') {
            at.set(node.id, { axes, path });
            return;
        }
        const shape = shapes[node.id];
        if (shape !== undefined) {
            for (const part of shape.parts) {
                const layer = part.layer ?? ('layer' in data ? data.layer : '');
                found.push({ what: `${path} ${layer}`, layer, inRoom: false,
                    solid: geometry.solid.place(axes, part.solid) });
            }
        }
        for (const child of node.children ?? [])
            walk(child, axes, path);
    };
    walk(house.tree, { offset: [0, 0, 0], turn: 0 }, '');
    const houseSolids = found.length;
    for (const { id, room } of house.rooms) {
        const place = at.get(id);
        if (place === undefined)
            throw new Error(`house: ${id}: no room in the tree`);
        for (const solid of roomAssembly.solids(room, place.axes, place.path)) {
            found.push({ ...solid, inRoom: true });
        }
    }
    return { name: 'House: no solid in another', about: `Every solid of the house (${houseSolids}`
            + ` of its own, ${found.length - houseSolids} in its rooms) against every other, but what`
            + ' stands in a room against itself (the room\'s own Test): each overlap of 1 mm or more each'
            + ' way listed. Checked: what is a box or a prism (walls, slabs, the roof, EPS, windows,'
            + ' doors, the rooms\' boards). Not checked: what is round or bent (pipes, legs, hinge cups,'
            + ' taps, lamps, a basin\'s bowl), seen in the 3D view; the tiles (they have no thickness).',
        items: [...new Set(geometry.solid.overlaps(found, each => each.solid, (first, second) => !first.inRoom || !second.inRoom)
                .map(([first, second]) => `${first.what} × ${second.what}`))] };
}
export const houseShapes = { shapes, model3d, check };
