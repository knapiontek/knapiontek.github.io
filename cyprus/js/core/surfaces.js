// ts/src/core/surfaces.ts: core/surfaces, implemented. Its contract: api/core/surfaces.d.ts.
//
// In sections: the pieces; a drawing's surfaces (its welded points, the faces of a cell, the
// visible pieces, the points on edges); the module.
import { geometry } from './geometry.js';
const { plane, region, solid, vector } = geometry;
/* ================= THE PIECES ================= */
/** the least size there is: two points nearer are one */
const MM = 1;
const X = [1, 0, 0];
/** a piece's points, none twice in a row */
const noRepeats = (points) => points.filter((point, i) => point !== points[(i + 1) % points.length]);
function edgesOf(items) {
    const edges = [];
    items.forEach((item, i) => {
        const next = items[(i + 1) % items.length];
        if (next !== undefined)
            edges.push([item, next]);
    });
    return edges;
}
/** a face's texture coordinates: along x and up its slope (facing along x: along y and up),
    from where the texture starts */
function uvOf(normal, start) {
    const [nx, ny, nz] = normal.map(Math.abs);
    const ends = nx !== undefined && ny !== undefined && nz !== undefined && nx >= ny && nx >= nz;
    /* up the slope: across the face, square to x; flat: towards +y */
    const across = ends ? X : vector.cross(normal, X);
    const up = ends ? X : across[2] < -1e-6 || (Math.abs(across[2]) <= 1e-6 && across[1] < 0)
        ? vector.scale(vector.unit(across), -1) : vector.unit(across);
    const raw = (point) => (ends ? [point[1], point[2]]
        : [point[0], vector.dot(point, up)]);
    if (start === undefined)
        return raw;
    const zero = raw(start);
    return point => {
        const [u, v] = raw(point);
        return [u - zero[0], v - zero[1]];
    };
}
/** a plane's key: its normal and offset, rounded */
const planeKey = (normal, offset) => `${normal.map(value => Math.round(value * 1e4)).join(',')}|${Math.round(offset * 1000)}`;
/* ================= A DRAWING'S SURFACES ================= */
function create() {
    /* the welded points, by the cells of a 1 mm grid */
    const welded = new Map();
    let count = 0;
    function weld(position) {
        const key = position.map(Math.round);
        for (const a of [-1, 0, 1]) {
            for (const b of [-1, 0, 1]) {
                for (const c of [-1, 0, 1]) {
                    const cell = welded.get(`${(key[0] ?? 0) + a},${(key[1] ?? 0) + b},${(key[2] ?? 0) + c}`);
                    const found = cell?.find(point => point.position.every((value, i) => Math.abs(value - (position[i] ?? 0)) < MM));
                    if (found !== undefined)
                        return found;
                }
            }
        }
        const made = Object.freeze({ id: count++, position });
        const at = key.join(',');
        welded.set(at, [...welded.get(at) ?? [], made]);
        return made;
    }
    /** the faces of a cell's solid */
    const facesOf = (cell) => solid.faces(cell.solid).map(face => {
        const at = plane.of(face);
        return { plane: at, piece: { points: noRepeats(face.points.map(weld)), normal: face.normal,
                uv: uvOf(face.normal, cell.uvAt), cell, group: cell.group,
                material: cell.materialOf ? cell.materialOf(face.normal, face.points)
                    : cell.material ?? '' } };
    });
    /* a face loses, by exact subtraction, what an opposite face of its own group covers in its
       plane; what another group covers is a contact piece: drawn, seen only while that group is
       hidden (it faces into that solid), in its bare material */
    function visible(faces) {
        const byPlane = new Map();
        for (const face of faces) {
            const key = planeKey(face.plane.normal, face.plane.offset);
            byPlane.set(key, [...byPlane.get(key) ?? [], face]);
        }
        const out = [];
        for (const { piece, plane: at } of faces) {
            if (piece.points.length < 3)
                continue;
            const opposite = byPlane.get(planeKey(vector.scale(at.normal, -1), -at.offset)) ?? [];
            if (opposite.length === 0) {
                out.push(piece);
                continue;
            }
            const toFace = (drawn) => ({ points: drawn.points.map(point => point.position),
                normal: drawn.normal });
            let left = plane.region(at, toFace(piece));
            const contacts = [];
            const own = (other) => (other.piece.group === piece.group ? 0 : 1);
            for (const other of [...opposite].sort((a, b) => own(a) - own(b))) {
                const theirs = plane.region(at, toFace(other.piece));
                const met = region.intersect(left, theirs);
                if (region.isEmpty(met))
                    continue;
                if (own(other))
                    contacts.push({ region: met, cover: other.piece.group });
                left = region.minus(left, theirs);
            }
            /* block → EPS → facade: a piece against another solid is the bare material */
            const keep = (shape, cover) => {
                for (const polygon of region.polygons(shape)) {
                    const points = noRepeats(polygon.map(q => weld(plane.unproject(at, q))));
                    if (points.length < 3)
                        continue;
                    out.push({ ...piece, points, ...(cover === undefined ? {} : { cover,
                            material: piece.cell.raw ?? piece.material }) });
                }
            };
            keep(left);
            for (const contact of contacts)
                keep(contact.region, contact.cover);
        }
        return out;
    }
    /* every welded point lying on an edge of a piece becomes a vertex of it */
    function conform(pieces) {
        const axisOf = (a, b) => {
            const d = vector.subtract(b, a).map(Math.abs);
            for (let k = 0; k < 3; k++) {
                if ((d[(k + 1) % 3] ?? 0) < MM && (d[(k + 2) % 3] ?? 0) < MM)
                    return k;
            }
            return 3;
        };
        /* a line's key: along an axis, its other two coordinates; any slope: its x only */
        const keyOf = (axis, p) => (axis === 3
            ? `3|${Math.round(p[0] * 1000)}`
            : `${axis}|${[0, 1, 2].filter(k => k !== axis).map(k => Math.round((p[k] ?? 0) * 1000))
                .join('|')}`);
        const lines = new Map();
        for (const piece of pieces) {
            for (const point of piece.points) {
                for (let axis = 0; axis < 4; axis++) {
                    const key = keyOf(axis, point.position);
                    const set = lines.get(key) ?? new Set();
                    set.add(point);
                    lines.set(key, set);
                }
            }
        }
        return pieces.map(piece => {
            const out = [];
            for (const [a, b] of edgesOf(piece.points)) {
                out.push(a);
                const d = vector.subtract(b.position, a.position);
                const length2 = vector.dot(d, d);
                if (length2 < MM * MM)
                    continue;
                const on = [];
                for (const point of lines.get(keyOf(axisOf(a.position, b.position), a.position)) ?? []) {
                    if (point === a || point === b)
                        continue;
                    const t = vector.dot(vector.subtract(point.position, a.position), d) / length2;
                    if (t <= 0 || t >= 1)
                        continue;
                    const off = vector.subtract(vector.add(a.position, vector.scale(d, t)), point.position);
                    if (vector.dot(off, off) < MM * MM)
                        on.push([t, point]);
                }
                for (const [, point] of on.sort((p, q) => p[0] - q[0])) {
                    if (out[out.length - 1] !== point)
                        out.push(point);
                }
            }
            return { ...piece, points: noRepeats(out) };
        });
    }
    return {
        weld,
        pieces: cells => conform(visible(cells.flatMap(facesOf))),
        conform
    };
}
/* ================= THE MODULE ================= */
export const surfaces = { create };
