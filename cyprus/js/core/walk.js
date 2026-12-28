// ts/src/core/walk.ts: core/walk, implemented. Its contract: api/core/walk.d.ts.
//
// In sections: the map; where one stands; what is in the way; the module.
import { geometry } from './geometry.js';
const { region, solid } = geometry;
/* ================= THE MAP ================= */
/** a square of the map: 1 m */
const CELL = 1000;
const FILED = new WeakMap();
const cellsOf = (x, y) => {
    const keys = [];
    for (let i = Math.floor(x[0] / CELL); i <= Math.floor(x[1] / CELL); i++) {
        for (let j = Math.floor(y[0] / CELL); j <= Math.floor(y[1] / CELL); j++)
            keys.push(`${i}:${j}`);
    }
    return keys;
};
function map(solids) {
    const grid = new Map();
    for (const each of solids) {
        const box = solid.bounds(each.solid);
        if (box === undefined)
            continue;
        for (const key of cellsOf(box.x, box.y)) {
            grid.set(key, [...grid.get(key) ?? [], { solid: each, box }]);
        }
    }
    const made = Object.freeze({ kind: 'walkMap' });
    FILED.set(made, grid);
    return made;
}
/** the solids filed round a point, within r, each once; those of a moving part open left out */
function near(walkMap, [x, y], r, open) {
    const grid = FILED.get(walkMap);
    if (grid === undefined)
        throw new Error('walk: a map not made by the walk');
    const found = new Set();
    for (const key of cellsOf([x - r, x + r], [y - r, y + r])) {
        for (const each of grid.get(key) ?? []) {
            const { mover } = each.solid;
            if (mover === undefined || !open.has(mover))
                found.add(each);
        }
    }
    return [...found];
}
/* ================= WHERE ONE STANDS ================= */
function groundAt(walkMap, walker, point, feet, open) {
    let best;
    for (const each of near(walkMap, point, 0, open)) {
        for (const [, top] of solid.columnAt(each.solid.solid, point[0], point[1])) {
            if (top <= feet + walker.step && (best === undefined || top > best))
                best = top;
        }
    }
    return best;
}
/* ================= WHAT IS IN THE WAY ================= */
function blockedAt(walkMap, walker, point, feet, head, open) {
    const r = walker.reach;
    const reach = region.ofRect({ x: [point[0] - r, point[0] + r], y: [point[1] - r, point[1] + r] });
    const heights = [feet + walker.step + 1, (feet + walker.step + head) / 2, head];
    return near(walkMap, point, r, open).some(({ solid: each, box }) => box.x[0] <= point[0] + r
        && box.x[1] >= point[0] - r && box.y[0] <= point[1] + r && box.y[1] >= point[1] - r
        && heights.some(h => h >= box.h[0] && h <= box.h[1] && !region.isEmpty(region.intersect(solid.section(each.solid, { normal: [0, 0, 1], offset: h }), reach))));
}
/* ================= THE MODULE ================= */
export const walks = { map, groundAt, blockedAt };
