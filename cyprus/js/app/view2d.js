// ts/src/app/view2d.ts: app/view2d, implemented. Its contract: api/app/view2d.d.ts.
//
// In sections: the plan's points; what is drawn of the house; the furniture seen from above; a
// detail's footprint; the sheets; the screen.
import { geometry } from '../core/geometry.js';
import { plans } from '../core/plan.js';
import { ui } from '../core/ui.js';
import { shapes } from '../library/shapes.js';
const { axes, solid, vector } = geometry;
const MM = 1;
const DEG = Math.PI / 180;
/* ================= THE PLAN'S POINTS: u the house's −y, v its −x ================= */
/** the house's point [x, y] on the plan */
const uv = (x, y) => [-y, -x];
/** a box's footprint [x0, x1, y0, y1] on the plan */
const rectOf = (x, y) => ({ x: [-y[1], -y[0]], y: [-x[1], -x[0]] });
const polygonOf = (rect) => [[rect.x[0], rect.y[0]], [rect.x[1], rect.y[0]],
    [rect.x[1], rect.y[1]], [rect.x[0], rect.y[1]]];
const inRect = (rect, u, v) => u >= rect.x[0] - MM
    && u <= rect.x[1] + MM && v >= rect.y[0] - MM && v <= rect.y[1] + MM;
/** a box's footprint on the plan */
const footOf = (box) => rectOf(box.x, box.y);
/* the furniture in 2D, seen from above (about 1:50), not cut: a carcass one rectangle with its
   front; the tops (worktops, end panels) one figure, no joints (a product in their layer, an
   inspection hatch in a casing, is no top nor built); an appliance its body; a sink, a
   hob, a sanitary fitting the outlines of its details; what is built its own outlines; what is
   over the cut not drawn. Left out: the boards, drawers, hardware, handles, strips, plinths,
   backs, legs, holes, the installations, the lights, the tiles */
/** past a carcass's front or under it: not its outline */
const NOT_CARCASS = ['handles', 'hardware', 'holes', 'legs'];
const APPLIANCES = ['hood', 'oven', 'microwave', 'coffee', 'airfryer', 'fridge', 'dishwasher'];
const DETAILED = ['sink', 'hob', 'basin', 'bath', 'wc', 'shower', 'mirror', 'wallCabinet', 'radiator'];
/** a rectangle's corners about its middle, in halves of its size */
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const BUILT = ['casings', 'plasterboard'];
const TOPS = ['worktop', 'endPanels'];
/** the house's sides on the plan, and the way each faces */
const SIDE = { E: 'top', W: 'bottom', N: 'left', S: 'right' };
const OUT = {
    E: { axis: 0, sign: 1 }, W: { axis: 0, sign: -1 }, N: { axis: 1, sign: 1 },
    S: { axis: 1, sign: -1 }
};
/** a solid of a part, in the root's axes; none: not a box or an extrusion along x */
function solidIn(part, at) {
    if (part.form === 'coat')
        return undefined;
    const own = part.form === 'solid' ? part.solid : shapes.solid(part);
    return own && solid.place(at, own);
}
/** a solid's box; none: nothing */
const boxOf = (of) => solid.bounds(of);
/* ================= A DETAIL'S FOOTPRINT ================= */
/** the convex hull of points */
function hull(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
        const out = [];
        for (const point of list) {
            for (let last = out.length; last >= 2; last = out.length) {
                const a = out[last - 2];
                const b = out[last - 1];
                if (!a || !b || turn(a, b, point) > 0)
                    break;
                out.pop();
            }
            out.push(point);
        }
        out.pop();
        return out;
    };
    return [...half(sorted), ...half([...sorted].reverse())];
}
/** a detail seen from above: the hull of its points on the plan, its bottom and its top. Its
    points: a box's corners, a round form's rims, a tube's line grown by its radius, a mesh's
    points */
function footprint(part, at) {
    const points = [];
    /** a circle of a radius round a point, square to an axis */
    const circle = (centre, radius, axis) => {
        const unit = vector.unit(axis);
        const across = Math.abs(unit[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        const u = vector.unit(vector.cross(unit, across));
        const v = vector.cross(unit, u);
        for (let k = 0; k < 24; k++) {
            const t = k * Math.PI / 12;
            points.push(vector.add(centre, vector.add(vector.scale(u, radius * Math.cos(t)), vector.scale(v, radius * Math.sin(t)))));
        }
    };
    /** a flat rectangle's corners: turned from facing h to its axis the shortest way, as 3D
        turns it (half a turn about y when it faces down) */
    const flat = (centre, [width, height], axis) => {
        const n = vector.unit(axis);
        const k = [-n[1], n[0], 0];
        const c = n[2];
        for (const [x, y] of CORNERS) {
            const p = [x * width / 2, y * height / 2, 0];
            const turned = c > -1 + 1e-9
                ? vector.add(vector.add(vector.scale(p, c), vector.cross(k, p)), vector.scale(k, vector.dot(k, p) / (1 + c)))
                : [-p[0], p[1], 0];
            points.push(vector.add(centre, turned));
        }
    };
    const corners = (box) => {
        for (const x of box.x)
            for (const y of box.y)
                for (const h of box.h)
                    points.push([x, y, h]);
    };
    switch (part.form) {
        case 'box':
            corners(part.box);
            break;
        case 'solid': {
            const box = boxOf(part.solid);
            if (box)
                corners(box);
            break;
        }
        case 'extrude':
            for (const [y, h] of part.outline) {
                points.push(vector.add(part.at, [0, y, h]), vector.add(part.at, [part.length, y, h]));
            }
            break;
        case 'cylinder': {
            const half = vector.scale(vector.unit(part.axis), part.length / 2);
            circle(vector.subtract(part.at, half), part.radius[0], part.axis);
            circle(vector.add(part.at, half), part.radius[1], part.axis);
            break;
        }
        case 'ring':
            circle(part.at, part.radius[1], part.axis);
            break;
        case 'rectangle':
        case 'text':
            flat(part.at, part.size, part.axis);
            break;
        case 'tube':
            for (const point of part.points) {
                for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
                    points.push(vector.add(point, [(d[0] ?? 0) * part.radius, (d[1] ?? 0) * part.radius,
                        (d[2] ?? 0) * part.radius]));
                }
            }
            break;
        case 'mesh': {
            const m = (i) => part.matrix[i] ?? 0;
            for (let i = 0; i + 2 < part.positions.length; i += 3) {
                const q = [part.positions[i] ?? 0, part.positions[i + 1] ?? 0,
                    part.positions[i + 2] ?? 0];
                points.push([0, 1, 2].map(k => m(4 * k) * q[0] + m(4 * k + 1) * q[1] + m(4 * k + 2) * q[2]
                    + m(4 * k + 3)).reduce((made, value, k) => (k === 0 ? [value, made[1], made[2]] : k === 1 ? [made[0], value, made[2]]
                    : [made[0], made[1], value]), [0, 0, 0]));
            }
            break;
        }
        default:
            return undefined;
    }
    if (!points.length)
        return undefined;
    const placed = points.map(point => axes.place(at, point));
    return { polygon: hull(placed.map(point => uv(point[0], point[1]))),
        bottom: Math.min(...placed.map(point => point[2])),
        top: Math.max(...placed.map(point => point[2])) };
}
function plan(file, model, catalog, settings) {
    const materials = new Map(catalog.materialKeys()
        .map(key => [key, catalog.material(key)]));
    const drawer = plans.drawer(materials);
    const size = drawer.size;
    const { house: design } = file;
    const at = (path) => {
        const found = model.find(path);
        if (!found)
            throw new Error(`view2d: ${path}: not in the model`);
        return found;
    };
    const house = at('house');
    const zero = model.axes(house).offset;
    const FLOORS = design.floors;
    const TOP = FLOORS[FLOORS.length - 1];
    const floorNode = (floor) => at(`house/${floor.id}`);
    const roof = design.roof;
    const TAN = Math.tan(roof.pitch * DEG);
    const level = (floor) => model.axes(floorNode(floor)).offset[2];
    const floorTop = (floor) => model.box(floorNode(floor))?.h[1] ?? level(floor);
    const cutOf = (floor) => {
        const cut = settings.cut[floor.id];
        if (cut === undefined)
            throw new Error(`${floor.id}: no view.plan cut`);
        return cut;
    };
    /** the floor a height is on */
    const floorAt = (h) => (h - zero[2] < design.split ? FLOORS[0] : TOP);
    const ROOMS = FLOORS.flatMap(floor => floor.rooms.map(place => ({ place, floor, node: at(`house/${floor.id}/${place.id}`) })));
    const roomIds = new Set(ROOMS.map(room => room.place.id));
    /** a node's rectangles (its axes) in the house's: a room's floor area, a floor's inside */
    const rectsOf = (node, rects) => {
        const own = model.axes(node);
        return rects.map(rect => {
            const a = axes.place(own, [rect.x[0], rect.y[0], 0]);
            const b = axes.place(own, [rect.x[1], rect.y[1], 0]);
            return rectOf([Math.min(a[0], b[0]), Math.max(a[0], b[0])], [Math.min(a[1], b[1]), Math.max(a[1], b[1])]);
        });
    };
    const areaOf = (room) => rectsOf(room.node, room.place.area
        ?? [{ x: [0, room.place.size[0]], y: [0, room.place.size[1]] }]);
    /* the house's solids: each part of the house (not the furniture, not the roof, not an inner
       door's leaf), in the house */
    const labels = new Map();
    const doorIds = new Set();
    for (const element of [...design.foundation.elements, ...FLOORS.flatMap(floor => floor.elements), ...design.facade.elements, ...roof.elements]) {
        for (const opening of element.openings ?? []) {
            if (opening.kind === 'door')
                doorIds.add(opening.id);
            if (opening.label === undefined)
                continue;
            labels.set(opening.id, { label: opening.label,
                ...('outer' in opening ? { outer: opening.outer } : {}) });
        }
    }
    for (const window of roof.windows)
        labels.set(window.id, { label: window.label });
    const roofWindowIds = new Set(roof.windows.map(window => window.id));
    const voidIds = new Set(design.stair.voids.map(each => each.id));
    const SOLIDS = [];
    const STAIR = [];
    const OPENINGS = [];
    const ROOF_WINDOWS = [];
    const VOIDS = [];
    const DOORS = [];
    const walk = (node) => {
        if (roomIds.has(node.id))
            return;
        const { data } = node;
        const layer = data.layer ?? '';
        const box = model.box(node);
        const labelled = labels.get(node.id);
        if (labelled && box) {
            OPENINGS.push({ box, ...labelled, ...(roofWindowIds.has(node.id) ? { roof: true } : {}) });
        }
        if (roofWindowIds.has(node.id) && box)
            ROOF_WINDOWS.push(box);
        if (voidIds.has(node.id)) {
            for (const child of model.children(node)) {
                const inside = model.box(child);
                if (inside)
                    VOIDS.push(inside);
            }
        }
        const door = doorIds.has(node.id);
        if (door && data.movers.length)
            DOORS.push(node);
        if (layer !== 'roofPlanes' && layer !== 'roofWindows') {
            const own = model.axes(node);
            for (const part of data.parts) {
                if (part.form !== 'solid' || (door && part.mover))
                    continue;
                const placed = solidIn(part, own);
                if (!placed)
                    continue;
                const each = { solid: placed, cap: part.cap ?? '', floor: part.floor ?? data.floor ?? '',
                    layer: part.layer ?? layer };
                SOLIDS.push(each);
                if (each.layer === 'stair')
                    STAIR.push(each);
            }
        }
        model.children(node).forEach(walk);
    };
    walk(house);
    const voidsAt = (h) => VOIDS.filter(box => box.h[0] <= h && box.h[1] >= h);
    /* where two rooms of a floor meet with no wall between them */
    const BORDERS = [];
    ROOMS.forEach((a, i) => {
        for (const b of ROOMS.slice(i + 1)) {
            if (a.floor !== b.floor)
                continue;
            for (const p of areaOf(a)) {
                for (const q of areaOf(b)) {
                    const vs = [Math.max(p.y[0], q.y[0]), Math.min(p.y[1], q.y[1])];
                    const us = [Math.max(p.x[0], q.x[0]), Math.min(p.x[1], q.x[1])];
                    const add = (line) => {
                        BORDERS.push({ floor: a.floor, line });
                    };
                    for (const u of [Math.abs(p.x[1] - q.x[0]) < MM ? p.x[1] : undefined,
                        Math.abs(p.x[0] - q.x[1]) < MM ? p.x[0] : undefined]) {
                        if (u !== undefined && vs[1] - vs[0] > MM)
                            add([[u, vs[0]], [u, vs[1]]]);
                    }
                    for (const v of [Math.abs(p.y[1] - q.y[0]) < MM ? p.y[1] : undefined,
                        Math.abs(p.y[0] - q.y[1]) < MM ? p.y[0] : undefined]) {
                        if (v !== undefined && us[1] - us[0] > MM)
                            add([[us[0], v], [us[1], v]]);
                    }
                }
            }
        }
    });
    /* the stair: one rule for the whole plan: what the cut crosses is its section (drawn with the
       house's solids), what is under it a full line, what is wholly over it dashed; from the
       floor above, all of it shows through the hole */
    function stairOf(floor, h, holes) {
        const under = [];
        const over = [];
        for (const each of STAIR) {
            const box = boxOf(each.solid);
            if (!box || (box.h[0] < h && box.h[1] > h))
                continue;
            const top = box.h[1];
            const q = footOf(box);
            const own = top > level(floor) && top <= floorTop(floor) + MM;
            const seen = top < h && holes.some(hole => inRect(hole, (q.x[0] + q.x[1]) / 2, (q.y[0] + q.y[1]) / 2));
            if (own || seen)
                (top <= h ? under : over).push(q);
        }
        return { under, over };
    }
    function planStair(stair, solid) {
        return stair.under.map(q => drawer.rect(q, `fill="none" stroke="#5f6a66" stroke-width=`
            + `"${size.line.cut}"`)).join('') + stair.over.map(q => drawer.dashed(polygonOf(q), true, `stroke="#8a8d88" stroke-width="${size.line.over * size.line.dashed}" stroke-dasharray=`
            + `"${size.line.dash}"`, solid)).join('');
    }
    /* under the roof: the clear heights, the roof windows, the stair hole */
    function planUnderRoof(floor, holes, solid) {
        const inside = rectsOf(floorNode(floor), floor.inside);
        const v1 = Math.min(...inside.map(q => q.y[0]));
        const v2 = Math.max(...inside.map(q => q.y[1]));
        const clear = size.clear;
        let drawn = '';
        for (const height of settings.clearHeights ?? []) {
            const d = (level(floor) - zero[2] + height - roof.eave) / TAN;
            for (const y of [d, roof.width - d]) {
                const left = y < roof.width / 2;
                const u = -(zero[1] + y);
                drawn += drawer.dashed([[u, v1], [u, v2]], false, `stroke="#8a8d88" stroke-dasharray=`
                    + `"${size.line.clear}" stroke-width="${size.line.over * size.line.dashed}"`, solid)
                    + drawer.text([u + (left ? -clear.inset : clear.inset), v1 + clear.down], String(height), `font-size="${clear.font}" fill="#8a8d88" text-anchor=`
                        + `"${left ? 'end' : 'start'}"`);
            }
        }
        for (const window of ROOF_WINDOWS) {
            drawn += drawer.dashed(polygonOf(footOf(window)), true, `stroke="#3a6f8f" stroke-dasharray=`
                + `"${size.line.window}" stroke-width="${size.line.cut * size.line.dashed}"`, solid);
        }
        for (const hole of holes) {
            drawn += drawer.dashed(polygonOf(hole), true, `stroke="#a3a7a2" stroke-dasharray=`
                + `"${size.line.hole}" stroke-width="${size.line.thin * size.line.dashed}"`, solid);
        }
        return drawn;
    }
    /* the inner doors: the leaf open and its swing */
    const doorsOf = (doors) => doors.flatMap(node => {
        const mover = node.data.movers[0];
        if (!mover || 'direction' in mover)
            return [];
        const turning = mover;
        const own = model.axes(node);
        const pivot = axes.place(own, turning.pivot);
        const angle = turning.sign * turning.travel * DEG;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const turn = (point) => [pivot[0] + (point[0] - pivot[0]) * c
                - (point[1] - pivot[1]) * s, pivot[1] + (point[0] - pivot[0]) * s
                + (point[1] - pivot[1]) * c];
        const leaf = node.data.parts.filter(part => part.form === 'solid'
            && part.mover === turning.id).flatMap(part => {
            const placed = solidIn(part, own);
            const box = placed && boxOf(placed);
            return box ? [box] : [];
        }).sort((p, q) => (q.x[1] - q.x[0]) * (q.y[1] - q.y[0]) - (p.x[1] - p.x[0])
            * (p.y[1] - p.y[0]))[0];
        if (!leaf)
            return [];
        const corners = [[leaf.x[0], leaf.y[0]], [leaf.x[1], leaf.y[0]],
            [leaf.x[1], leaf.y[1]], [leaf.x[0], leaf.y[1]]];
        const distance = (p) => Math.hypot(p[0] - pivot[0], p[1] - pivot[1]);
        const free = corners.reduce((best, p) => (distance(p) > distance(best) ? p : best));
        const open = turn(free);
        /* the plan keeps the turn (u −y, v −x); an SVG arc's sweep 1 is clockwise on the page */
        return [{ leaf: corners.map(turn).map(p => uv(p[0], p[1])), hinge: uv(pivot[0], pivot[1]),
                free: uv(free[0], free[1]), open: uv(open[0], open[1]), sweep: angle > 0 ? 0 : 1 }];
    });
    /* the whole house's dimensions on each side: the openings of that side's walls on this
       floor, then the whole */
    function planChains(floor, box) {
        return FACINGS.map(side => {
            const where = SIDE[side];
            const across = where === 'top' || where === 'bottom';
            const ends = across ? [box.x[0], box.x[1]] : [box.y[0], box.y[1]];
            const openings = OPENINGS.filter(each => each.outer === side
                && floorAt((each.box.h[0] + each.box.h[1]) / 2) === floor).flatMap(each => {
                const q = footOf(each.box);
                return across ? [q.x[0], q.x[1]] : [q.y[0], q.y[1]];
            });
            return drawer.chain(box, where, 0, [...ends, ...openings])
                + drawer.chain(box, where, 1, ends);
        }).join('');
    }
    const sheets = FLOORS.map(floor => {
        const floorLevel = level(floor);
        const h = floorLevel + cutOf(floor);
        const rooms = ROOMS.filter(room => room.floor === floor);
        const holes = voidsAt(floorLevel).map(footOf);
        const floorRects = rooms.flatMap(areaOf);
        /* what the cut meets: the floor's solids */
        const sections = SOLIDS.filter(each => each.floor === floor.level)
            .flatMap(each => sectionsOf(each, h));
        const roofBox = model.box(at('house/roof'));
        /* the roof's length (its overhang with it), the house's width */
        const box = rectOf(roofBox ? roofBox.x : [0, 0], [zero[1], zero[1] + roof.width]);
        const furniture = rooms.flatMap(room => furnitureOf(model, room.node));
        const doors = doorsOf(DOORS.filter(node => {
            const extent = model.box(node);
            return extent !== undefined && floorAt((extent.h[0] + extent.h[1]) / 2) === floor;
        }));
        const labelled = OPENINGS.filter(each => (each.roof
            || (each.box.h[0] <= h && each.box.h[1] >= h))
            && floorAt((each.box.h[0] + each.box.h[1]) / 2) === floor).map(each => {
            const q = footOf(each.box);
            const side = each.outer ? OUT[each.outer] : undefined;
            return { at: [(q.x[0] + q.x[1]) / 2, (q.y[0] + q.y[1]) / 2], text: each.label,
                ...(side ? { push: side.axis === 0 ? [0, -side.sign] : [-side.sign, 0] } : {}) };
        });
        const borders = BORDERS.filter(border => border.floor === floor).map(border => border.line);
        const named = rooms.map(room => ({ rects: areaOf(room),
            number: room.place.location, name: room.place.name ?? room.place.id }));
        /* the sheet's solid lines: no dashed one drawn over them */
        const stair = stairOf(floor, h, holes);
        const solid = drawer.solid(sections, furniture, h, [...stair.under.map(polygonOf), ...doors.map(door => door.leaf)]);
        return { extent: box, title: `${floor.name ?? floor.id} · cut ${cutOf(floor)} mm`,
            drawing: drawer.floorArea(floorRects) + planStair(stair, solid) + drawer.cut(sections)
                + drawer.seen(furniture, h)
                + (floor === TOP ? planUnderRoof(floor, holes, solid) : '')
                + drawer.doors(doors) + drawer.labels(labelled) + drawer.borders(borders, solid)
                + drawer.rooms(named) + planChains(floor, box) };
    });
    const cuts = FLOORS.map(floor => `${(floor.name ?? floor.id).toLowerCase()} ${cutOf(floor)} mm`);
    const note = `The cut over the floor: ${cuts.join(', ')}. ${settings.note ?? ''}`.trim();
    return { svg: sheets.length ? drawer.sheets(sheets) : '', note };
}
const FACINGS = ['E', 'W', 'N', 'S'];
/** what a solid's cut at a height meets, on the plan: each piece a rectangle where it is one */
function sectionsOf(each, h) {
    const box = boxOf(each.solid);
    if (!box || box.h[0] >= h || box.h[1] <= h)
        return [];
    const cut = solid.section(each.solid, { normal: [0, 0, 1], offset: h });
    return geometry.region.polygons(cut).map(polygon => ({ material: each.cap,
        polygon: asDrawn(polygon.map(point => uv(point[0], point[1]))) }));
}
/** a polygon as the plan draws it: a rectangle from its low corner, along u first */
function asDrawn(polygon) {
    const us = polygon.map(point => point[0]);
    const vs = polygon.map(point => point[1]);
    const rect = { x: [Math.min(...us), Math.max(...us)],
        y: [Math.min(...vs), Math.max(...vs)] };
    const on = (value, span) => Math.abs(value - span[0]) < 0.01 || Math.abs(value - span[1]) < 0.01;
    const square = polygon.length === 4
        && polygon.every(point => on(point[0], rect.x) && on(point[1], rect.y));
    return square ? polygonOf(rect) : polygon;
}
/* ================= THE FURNITURE SEEN FROM ABOVE ================= */
function furnitureOf(model, room) {
    const out = [];
    const tops = [];
    const seenOf = (box, glass = false) => ({ polygon: polygonOf(footOf(box)),
        bottom: box.h[0], top: box.h[1], ...(glass ? { glass } : {}) });
    /** the box round a carcass and its fronts, less what is past them or under them, and what
        stands in it drawn by its product (an appliance) */
    const carcassBox = (node) => {
        const boxes = [];
        const down = (each) => {
            if (NOT_CARCASS.includes(each.data.layer ?? ''))
                return;
            const box = model.box(each);
            if (each.data.parts.length && !each.data.product && box)
                boxes.push(box);
            model.children(each).forEach(down);
        };
        down(node);
        if (!boxes.length)
            return undefined;
        const span = (of) => [Math.min(...boxes.map(box => of(box)[0])), Math.max(...boxes.map(box => of(box)[1]))];
        return { x: span(box => box.x), y: span(box => box.y), h: span(box => box.h) };
    };
    const looksGlass = (part) => (part.form === 'solid' ? part.look === 'glass' : part.form !== 'coat'
        && part.material === 'glass');
    const walk = (node) => {
        const { data } = node;
        const layer = data.layer ?? '';
        const own = model.axes(node);
        if (data.wholeFromAbove) {
            const box = carcassBox(node);
            if (box)
                out.push(seenOf(box));
        }
        else if (TOPS.includes(layer) && !data.product) {
            for (const part of data.parts) {
                const placed = solidIn(part, own);
                const box = placed && boxOf(placed);
                if (box)
                    tops.push(seenOf(box));
            }
        }
        else if (BUILT.includes(layer) && !data.product) {
            for (const part of data.parts) {
                const placed = solidIn(part, own);
                const box = placed && boxOf(placed);
                if (box)
                    out.push(seenOf(box, looksGlass(part)));
            }
        }
        else if (APPLIANCES.includes(layer) && data.product) {
            const box = model.box(node);
            if (box)
                out.push(seenOf(box));
        }
        else if (DETAILED.includes(layer) && (data.product || data.parts.length)) {
            for (const part of data.parts) {
                const seen = footprint(part, own);
                if (seen)
                    out.push({ ...seen, ...(looksGlass(part) ? { glass: true } : {}) });
            }
        }
        /* what stands in it or on it: the carcasses under a worktop or in a casing, an appliance */
        model.children(node).forEach(walk);
    };
    walk(room);
    const [first] = tops;
    if (first) {
        out.push({ pieces: tops.map(top => top.polygon), polygon: first.polygon,
            bottom: Math.min(...tops.map(top => top.bottom)), top: Math.max(...tops.map(top => top.top)) });
    }
    return out;
}
/* ================= THE SCREEN ================= */
ui.part('plan', '<div id="plan2d" aria-label="2D plan" x-show="mode === \'2d\'" x-cloak'
    + ' x-data="planView"><p class="sheetnote" x-text="plan?.note || \'\'"></p>'
    + '<div id="sheet" x-html="plan?.svg || \'\'" :style="\'--zoom: \' + zoom"'
    + ' @wheel.prevent="wheel($event)" @pointerdown="down($event)" @pointermove="move($event)"'
    + ' @pointerup="up()" @pointercancel="up()"></div></div>');
function planView() {
    let drag;
    return {
        zoom: 1,
        wheel(event) {
            const sheet = event.currentTarget;
            if (!(sheet instanceof HTMLElement))
                return;
            const was = this.zoom;
            const now = Math.min(8, Math.max(1, was * (event.deltaY < 0 ? 1.15 : 1 / 1.15)));
            if (now === was)
                return;
            const box = sheet.getBoundingClientRect();
            const cx = event.clientX - box.left;
            const cy = event.clientY - box.top;
            const px = (sheet.scrollLeft + cx) / sheet.scrollWidth;
            const py = (sheet.scrollTop + cy) / sheet.scrollHeight;
            this.zoom = now;
            sheet.style.setProperty('--zoom', String(now)); // now, so the scroll below is right
            sheet.scrollLeft = px * sheet.scrollWidth - cx;
            sheet.scrollTop = py * sheet.scrollHeight - cy;
        },
        down(event) {
            const sheet = event.currentTarget;
            if (event.button !== 0 || !(sheet instanceof HTMLElement))
                return;
            drag = { x: event.clientX, y: event.clientY, left: sheet.scrollLeft, top: sheet.scrollTop };
            sheet.setPointerCapture(event.pointerId);
        },
        move(event) {
            const sheet = event.currentTarget;
            if (!drag || !(sheet instanceof HTMLElement))
                return;
            sheet.scrollLeft = drag.left - (event.clientX - drag.x);
            sheet.scrollTop = drag.top - (event.clientY - drag.y);
        },
        up() {
            drag = undefined;
        },
    };
}
ui.component('planView', planView);
/* ================= THE MODULE ================= */
export const views2d = { plan };
