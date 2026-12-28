// ts/src/core/hierarchy.ts: core/hierarchy, implemented. Its contract: api/core/hierarchy.d.ts.
//
// The tree is read once into nodes, each with its parent, children and axes in the root's axes
// kept beside it; every question after is a lookup.
import { geometry } from './geometry.js';
/** letters, digits, - and _ */
const ID = /^[A-Za-z0-9_-]+$/;
/** hierarchies.create */
function create(rootIn) {
    const PARENT = new Map();
    const CHILDREN = new Map();
    const AXES = new Map();
    const BY_PATH = new Map();
    const ORDER = [];
    /** a node read, under its parent at its path, and all under it */
    function read(given, parent, path) {
        const extent = given.extent ? { extent: given.extent } : {};
        const node = Object.freeze({
            id: given.id, path, offset: given.offset, turn: given.turn, data: given.data, ...extent
        });
        const own = { offset: given.offset, turn: given.turn };
        const axes = parent ? geometry.axes.compose(axesOf(parent), own) : own;
        PARENT.set(node, parent);
        AXES.set(node, axes);
        BY_PATH.set(path, node);
        ORDER.push(node);
        const ids = new Set();
        const children = (given.children ?? []).map(child => {
            const where = path || '(root)';
            const id = JSON.stringify(child.id);
            if (!ID.test(child.id))
                throw new Error(`hierarchy: ${where}: an id ${id}`);
            if (ids.has(child.id))
                throw new Error(`hierarchy: ${where}: two children ${child.id}`);
            ids.add(child.id);
            return read(child, node, path ? `${path}/${child.id}` : child.id);
        });
        CHILDREN.set(node, children);
        return node;
    }
    /** a node of this tree, or it throws */
    function known(node) {
        const named = node.path || node.id;
        if (!AXES.has(node))
            throw new Error(`hierarchy: ${named}: a node not of this tree`);
        return node;
    }
    function axesOf(node) {
        const axes = AXES.get(known(node));
        if (!axes)
            throw new Error(`hierarchy: ${node.path}: no axes`);
        return axes;
    }
    function chain(node) {
        const out = [];
        for (let above = known(node); above; above = PARENT.get(above)) {
            out.unshift(above);
        }
        return out;
    }
    function box(node) {
        const extent = known(node).extent;
        return extent ? geometry.axes.placeBox(axesOf(node), extent) : undefined;
    }
    function inherit(node, pick) {
        for (let above = known(node); above; above = PARENT.get(above)) {
            const value = pick(above.data);
            if (value !== undefined)
                return value;
        }
        return undefined;
    }
    if (!ID.test(rootIn.id))
        throw new Error(`hierarchy: the root's id ${JSON.stringify(rootIn.id)}`);
    const root = read(rootIn, undefined, '');
    return {
        root,
        find: path => BY_PATH.get(path),
        parent: node => PARENT.get(known(node)),
        children: node => CHILDREN.get(known(node)) ?? [],
        chain,
        axes: axesOf,
        box,
        inherit,
        nodes: () => ORDER
    };
}
/* ================= THE MODULE ================= */
export const hierarchy = { create };
