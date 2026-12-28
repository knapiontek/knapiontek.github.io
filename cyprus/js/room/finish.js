// ts/src/room/finish.ts: room/finish, implemented. Its contract: api/room/finish.d.ts.
//
// In sections: the pieces; the metals and the boards; the files finished; the check; what Export
// gives; the module.
import { cabinets } from './cabinets.js';
import { rooms } from './assembly.js';
/* ================= THE PIECES ================= */
/** the least size there is */
const MM = 1;
/** a product of the library; none: it is not */
function productOf(catalog, key, options) {
    try {
        return catalog.product(key, options);
    }
    catch {
        return undefined;
    }
}
/** whether a product offers this value of an option */
const offers = (catalog, key, field, value) => productOf(catalog, key, { [field]: value }) !== undefined;
/* ================= THE METALS AND THE BOARDS ================= */
const metals = (catalog) => catalog.materialKeys().flatMap(key => {
    const material = catalog.material(key);
    return material.finish === 'metal' ? [{ key, name: material.name ?? key }] : [];
});
function standIns(catalog, board) {
    const own = productOf(catalog, board);
    if (own === undefined || own.group !== 'boards')
        return [board];
    const a = own.kind('board');
    return catalog.productKeys('boards').filter(key => {
        const other = catalog.product(key);
        const b = other.kind('board');
        /* the same thickness: under a millimetre apart */
        return other.unit === own.unit && b.lacquered === a.lacquered
            && (b.frameWidth === 0) === (a.frameWidth === 0) && b.depth === a.depth
            && Math.abs(b.thickness - a.thickness) < MM;
    });
}
/* ================= THE FILES FINISHED ================= */
/** a reference to a product in the metal and the decor asked (codes: a board's decor code to the
    one in its place): each option the product offers; else as it is */
function refOf(catalog, ref, metal, codes) {
    const options = { ...ref.options };
    if (metal !== undefined && offers(catalog, ref.product, 'metal', metal))
        options.metal = metal;
    const code = options.code === undefined ? undefined : codes.get(options.code);
    if (code !== undefined && offers(catalog, ref.product, 'code', code))
        options.code = code;
    return JSON.stringify(options) === JSON.stringify(ref.options ?? {}) ? ref
        : { ...ref, options };
}
/** a layout's tiles as chosen: a field not chosen the file's, a surface's start chosen the
    others the file's, a tile chosen its own size */
function tilingOf(tiling, choice) {
    const { size, ...rest } = tiling;
    const chosen = new Map(Object.entries(choice.starts ?? {}));
    const starts = [
        ...tiling.starts.map(start => {
            const from = chosen.get(start.surface);
            return from === undefined ? start : { surface: start.surface, from };
        }),
        ...[...chosen].filter(([surface]) => !tiling.starts.some(start => start.surface === surface))
            .map(([surface, from]) => ({ surface, from }))
    ];
    const base = choice.product === undefined || size === undefined ? tiling : rest;
    return { ...base,
        ...(choice.product === undefined ? {} : { product: choice.product }),
        ...(choice.pattern === undefined ? {} : { pattern: choice.pattern }),
        ...(choice.lengthAlong === undefined ? {} : { lengthAlong: choice.lengthAlong }),
        ...(choice.joint === undefined ? {} : { joint: choice.joint }),
        ...(choice.grout === undefined ? {} : { grout: choice.grout }),
        starts };
}
function sceneOf(scene, choice, catalog, metal, codes) {
    const ref = (each) => refOf(catalog, each, metal, codes);
    const tiles = scene.tiles;
    const laid = (tiling, chosen) => (tiling === undefined ? undefined
        : ref(chosen === undefined ? tiling : tilingOf(tiling, chosen)));
    const floor = laid(tiles?.floor, choice.floor);
    const walls = laid(tiles?.walls, choice.walls);
    return { ...scene,
        ...(metal === undefined ? {} : { metal }),
        ...(scene.fixtures === undefined ? {} : { fixtures: scene.fixtures.map(ref) }),
        ...(scene.lamps === undefined ? {} : { lamps: scene.lamps.map(ref) }),
        ...(tiles === undefined ? {} : { tiles: { ...(floor === undefined ? {} : { floor }),
                ...(walls === undefined ? {} : { walls }) } }) };
}
function cabinetsOf(file, catalog, metal, codes, swap) {
    const ref = (each) => refOf(catalog, each, metal, codes);
    const { settings } = file;
    const hardware = Object.fromEntries(Object.entries(settings.hardware).map(([role, each]) => [role, each === undefined ? each : ref(each)]));
    const appliances = Object.fromEntries(Object.entries(settings.appliances).map(([role, each]) => [role, each === undefined ? each : ref(each)]));
    const was = file.materials;
    const materials = Object.fromEntries(Object.entries(was).map(([use, board]) => [use, board === undefined ? board : swap.get(board) ?? board]));
    /* a worktop of a board that board thick, whole mm, as the file has it */
    const whole = (board) => (board === undefined ? 0
        : Math.round(productOf(catalog, board)?.kind('board').thickness ?? 0));
    const WORKTOPS = ['worktop', 'islandWorktop'];
    const components = file.components.map(component => {
        const use = component.type === 'worktop' ? WORKTOPS.find(each => materials[each] !== undefined
            && materials[each] !== was[each] && component.height === whole(was[each])) : undefined;
        return use === undefined ? component : { ...component, height: whole(materials[use]) };
    });
    return { ...file, materials, components,
        settings: { ...settings, hardware, appliances },
        groups: file.groups.map(group => (group.carcass?.runner === undefined ? group
            : { ...group, carcass: { ...group.carcass, runner: ref(group.carcass.runner) } })) };
}
function finish(files, choice, catalog) {
    const metal = choice.metal !== undefined
        && metals(catalog).some(each => each.key === choice.metal) ? choice.metal : undefined;
    const swap = new Map(Object.entries(choice.boards ?? {}).filter(([from, to]) => from !== to
        && standIns(catalog, from).includes(to)));
    const codes = new Map();
    for (const [from, to] of swap) {
        const a = productOf(catalog, from)?.code;
        const b = productOf(catalog, to)?.code;
        if (a !== undefined && b !== undefined)
            codes.set(a, b);
    }
    const scene = sceneOf(files.scene, choice, catalog, metal, codes);
    return files.cabinets === undefined ? { scene }
        : { scene, cabinets: cabinetsOf(files.cabinets, catalog, metal, codes, swap) };
}
/* ================= THE CHECK ================= */
/** every product the files name, as chosen (a key alone: as it is), by what names it */
function namedIn(files, catalog) {
    const named = new Map();
    const add = (ref) => {
        const product = productOf(catalog, ref.product, ref.options);
        const options = ref.options === undefined ? '' : ` ${JSON.stringify(ref.options)}`;
        if (product !== undefined)
            named.set(`${ref.product}${options}`, product);
    };
    const { scene, cabinets: design } = files;
    [...scene.fixtures ?? [], ...scene.lamps ?? [], ...scene.tiles?.floor ? [scene.tiles.floor] : [],
        ...scene.tiles?.walls ? [scene.tiles.walls] : []].forEach(add);
    if (design !== undefined) {
        [...Object.values(design.settings.hardware), ...Object.values(design.settings.appliances),
            ...design.groups.map(group => group.carcass?.runner)]
            .forEach(ref => ref !== undefined && add(ref));
        for (const board of Object.values(design.materials)) {
            if (board !== undefined)
                add({ product: board });
        }
    }
    return named;
}
function check(files, catalog) {
    const metal = files.scene.metal;
    const all = metals(catalog);
    const name = (key) => all.find(each => each.key === key)?.name ?? key ?? '';
    const wrong = [...namedIn(files, catalog)].filter(([, product]) => metal !== undefined
        && product.metal !== undefined && product.metal !== metal);
    return {
        name: 'Finish: the products in the room\'s metal',
        about: 'The room\'s metal (its scene\'s, or the one chosen in Finish) is one of the'
            + ' library\'s; a product sold in a colour of metal (a tap, a radiator, a handle) is in'
            + ' that one: a product with metals to choose is chosen in it; none: to choose.',
        items: [
            ...(metal === undefined || all.some(each => each.key === metal) ? []
                : [`the metal ${metal} is not a finish of the library`]),
            ...wrong.map(([key, product]) => `${product.name} (${key}): ${name(product.metal)}, the room ${name(metal)}`)
        ]
    };
}
/* ================= WHAT EXPORT GIVES ================= */
function exports(id, files, finished) {
    const out = [];
    const scene = rooms.stringify(finished.scene);
    if (scene !== rooms.stringify(files.scene))
        out.push({ file: `${id}.scene.json`, text: scene });
    if (files.cabinets !== undefined && finished.cabinets !== undefined) {
        const design = cabinets.stringify(finished.cabinets);
        if (design !== cabinets.stringify(files.cabinets)) {
            out.push({ file: `${id}.cabinets.json`, text: design });
        }
    }
    return out;
}
/* ================= THE MODULE ================= */
export const finishes = { metals, standIns, finish, check, exports };
