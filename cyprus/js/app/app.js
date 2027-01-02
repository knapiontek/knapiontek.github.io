// ts/src/app/app.ts: app/app, implemented. Its contract: api/app/app.d.ts.
//
// In sections: the app's file; what the page builds once; the page: what is shown (the house, a
// room), the 3D view, the 2D plan, Documents, Cabinet, Finish, the menus, what it reads.
import * as v from 'valibot';
import { hierarchy } from '../core/hierarchy.js';
import { json } from '../core/json.js';
import { ui } from '../core/ui.js';
import { houses } from '../house/assembly.js';
import { houseDocs } from '../house/docs.js';
import { houseShapes } from '../house/shapes.js';
import { catalogs } from '../library/catalog.js';
import { rooms } from '../room/assembly.js';
import { finishes } from '../room/finish.js';
import './cabinet.js';
import { appDocs } from './docs.js';
import './finish.js';
import { views2d } from './view2d.js';
import { views3d } from './view3d.js';
/* ================= THE APP'S FILE ================= */
const FORMAT = 'app';
const VERSION = 3;
const text = v.string();
const number = v.number();
const optional = (schema) => v.exactOptional(schema);
const LAYER_TREE = v.record(text, v.union([text,
    v.lazy(() => v.strictObject({ name: text, layers: LAYER_TREE }))]));
const LAYER_SET = v.strictObject({ name: text, layers: LAYER_TREE });
const SUN = v.strictObject({ az: number, el: number, k: number, clouds: number,
    night: optional(v.boolean()) });
const EDGES = v.strictObject({ color: text, opacity: number });
const LIGHT = v.strictObject({
    exposure: number,
    sun: v.strictObject({ intensity: number, color: optional(text), reach: optional(number) }),
    sky: v.strictObject({ intensity: number, color: text, groundColor: text,
        gradient: optional(v.array(v.tuple([number, text]))) }),
    fog: v.strictObject({ color: text, near: number, far: number }),
    clouds: v.strictObject({ sun: number, sky: number, blur: number })
});
const PLAN = v.strictObject({ cut: v.record(text, number),
    clearHeights: optional(v.array(number)), note: optional(text) });
const SIGHT = v.strictObject({ fov: v.tuple([number, number]), zoom: number,
    wheel: number });
const WALK = v.strictObject({ eye: number, low: number, step: number, head: number,
    reach: number, speed: number, turn: number });
const APP_FILE = v.strictObject({
    layers: v.record(text, LAYER_SET),
    view: v.strictObject({ sun: SUN, edges: EDGES, light: LIGHT, plan: PLAN, sight: SIGHT,
        walk: WALK })
});
const read = (url) => json.read(url, FORMAT, VERSION, `app: ${url.pathname.split('/').pop() ?? ''}`, APP_FILE);
/** every layer's key of a tree, and the keys above it */
function layersOf(tree, above = []) {
    return Object.entries(tree).flatMap(([key, layer]) => {
        const own = [key, above];
        return [own, ...(typeof layer === 'string' ? [] : layersOf(layer.layers, [...above, key]))];
    });
}
function check(file, model) {
    const floors = new Set(Object.keys(file.layers.floors?.layers ?? {}));
    const layers = new Set(Object.values(file.layers).flatMap(set => layersOf(set.layers))
        .map(([key]) => key).filter(key => !floors.has(key)));
    const items = [];
    for (const node of model.nodes()) {
        const at = node.path || `(${node.data.name})`;
        const { layer, floor } = node.data;
        if (layer !== undefined && !layers.has(layer))
            items.push(`${at}: layer ${layer}`);
        if (floor !== undefined && !floors.has(floor))
            items.push(`${at}: floor ${floor}`);
        for (const part of node.data.parts) {
            if (part.layer !== undefined && !layers.has(part.layer)) {
                items.push(`${at}: layer ${part.layer}`);
            }
            if (part.form === 'solid' && part.floor !== undefined && !floors.has(part.floor)) {
                items.push(`${at}: floor ${part.floor}`);
            }
        }
    }
    return { name: 'The app: every layer and floor is known', about: 'A node\'s layer, or its'
            + ' part\'s, is one of the layers of the app\'s file (its panel), its floor one of its floors.',
        items: [...new Set(items)] };
}
export const apps = { read, check };
/* ================= WHAT THE PAGE BUILDS ONCE (outside Alpine: three's objects stay plain) == */
const DATA = new URL('../../data/', import.meta.url);
let PLOT;
let FILE;
let CATALOG;
let MODEL_FILE;
/** the rooms' files as the repo has them; a room's shown in their place, until a reload */
let FILES = {};
const DRAFTS = new Map();
let HOUSE;
let SHAPES;
let MODEL;
let DOCS = {};
let SHEETS;
let CABINET;
/** a layer's key, and the keys of the layers above it in the panel */
const ABOVE = new Map();
/** the house assembled again of the repo's files and the drafts, its model in 3D */
function assemble() {
    if (!MODEL_FILE || !CATALOG || !SHAPES)
        return;
    const files = { ...FILES, ...Object.fromEntries(DRAFTS) };
    HOUSE = houses.assemble(MODEL_FILE, files, CATALOG);
    MODEL = hierarchy.create(houseShapes.model3d(HOUSE, SHAPES));
}
/** the house shown again, a room's files in place of the repo's (none: the repo's again): ''
    shown, or why not */
function showDrafts(id, files) {
    if (!CATALOG || !PLOT)
        return 'The house is not read yet.';
    const was = DRAFTS.get(id);
    if (files)
        DRAFTS.set(id, files);
    else
        DRAFTS.delete(id);
    try {
        assemble();
    }
    catch (error) {
        if (was)
            DRAFTS.set(id, was);
        else
            DRAFTS.delete(id);
        return `Not shown: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (MODEL)
        PLOT.show(MODEL, '', { keep: true, around: 'house' });
    return '';
}
/** a node of a tree by its id; none: not in it */
function treeNode(node, id) {
    if (node.id === id)
        return node;
    for (const child of node.children ?? []) {
        const found = treeNode(child, id);
        if (found)
            return found;
    }
    return undefined;
}
/** a room as assembled; none: no scene (an empty room) */
const roomOf = (id) => HOUSE?.rooms.find(each => each.id === id)?.room
    ?? { nodes: [], laid: [], issues: [] };
/** a room's ceiling's height, as its shell says */
function ceilingOf(id) {
    const find = (node) => {
        const { data } = node;
        if (data.kind === 'room' && node.id === id)
            return data.shell.ceilingHeight;
        for (const child of node.children ?? []) {
            const found = find(child);
            if (found !== undefined)
                return found;
        }
        return undefined;
    };
    return HOUSE ? find(HOUSE.tree) ?? 0 : 0;
}
const isRecord = (value) => typeof value === 'object' && value !== null;
const validState = (value) => isRecord(value)
    && typeof value.mode === 'string' && isRecord(value.layers) && isRecord(value.open);
ui.page('sketch', {
    key: 'cyprus-sketch',
    /* the joints off at first */
    fresh: () => ({ mode: '3d', tab: 'view', layers: { joints: false }, open: {} }),
    valid: validState,
    modes: ['3d', '2d', 'documents', 'cabinets'],
    modeNames: { '3d': '3D', '2d': '2D', documents: 'Documents', cabinets: 'Cabinet' },
    tabs: { '3d': ['view', 'finish'] },
    tabNames: { view: 'View', finish: 'Finish' },
    /** the sun's piece: the house's outline, once read */
    sun: undefined,
    house: { name: '' },
    /* what the view shows: the house, or a room of it; the menu's places, once the house is read */
    places: [],
    get floor() {
        return this.places.find((floor) => floor.rooms.some((room) => room.id === this.state.room));
    },
    get room() {
        return this.floor?.rooms.find((room) => room.id === this.state.room);
    },
    get scope() {
        return this.room ? 'room' : 'house';
    },
    roomName: room => `${room.number}. ${room.name ?? room.id}`,
    get title() {
        return this.room ? this.roomName(this.room) : this.house.name;
    },
    /* the house's: where it comes from */
    get subtitle() {
        return this.room ? `${this.floor?.name ?? ''} · ${this.room.id}` : 'archon.pl, as built';
    },
    /* House, then each floor: its name opens its list of rooms; a room with files of its own
       marked • */
    get nav() {
        return {
            links: [{ name: 'House', on: this.scope === 'house', go: () => this.show(undefined) }],
            groups: this.places.map((floor) => ({
                label: floor === this.floor && this.room ? `${floor.name} · ${this.roomName(this.room)}`
                    : floor.name,
                on: floor === this.floor, go: () => undefined,
                items: floor.rooms.map((room) => ({ name: (room.files.length ? '• ' : '')
                        + this.roomName(room), title: room.id, on: room.id === this.state.room,
                    go: () => this.show(room.id) }))
            }))
        };
    },
    show(room) {
        if (room === undefined)
            delete this.state.room;
        else
            this.state.room = room;
        const floor = this.floor?.id;
        if (floor === undefined)
            delete this.state.floor;
        else
            this.state.floor = floor;
        /* a room picked: only its furniture */
        PLOT?.room(this.focus);
        this.fillGroups();
        this.uncover();
        if (this.mode === '3d')
            this.aim();
        else
            this.aimed = false;
        if (this.modeOff(this.mode ?? '3d'))
            this.state.mode = '3d';
        if (this.tabOff(this.state.tab ?? 'view'))
            this.state.tab = 'view';
        if (this.mode === 'documents')
            this.documents();
        if (this.mode === '2d')
            this.drawPlan();
    },
    get focus() {
        return this.room && this.floor ? `house/${this.floor.id}/${this.room.id}` : undefined;
    },
    /* Groups (the app file's block, its layers none): the open room's groups of cabinets, by
       their paths; all on again when the room changes */
    fillGroups() {
        const model = MODEL;
        const block = this.layerBlocks.find(each => each.id === 'groups');
        if (!block || !model)
            return;
        for (const key of Object.keys(block.tree))
            delete this.state.layers[key];
        const room = this.focus ? model.find(this.focus) : undefined;
        const tree = Object.fromEntries((room ? model.children(room) : [])
            .filter(node => node.data.cabinets).map(node => [node.path, node.data.name]));
        const filled = { ...block, tree };
        this.layerBlocks = this.layerBlocks.map(each => (each === block ? filled : each));
    },
    /* the 3D view on a room: what covers it switched off in the panel (the floors over it; on its
       floor, the layers wholly over it), and left so */
    uncover() {
        const model = MODEL;
        if (model && this.focus) {
            const floors = Object.keys(this.layerBlocks.find(block => block.id === 'floors')?.tree
                ?? {});
            for (const key of views3d.coversOf(model, this.focus, floors))
                this.state.layers[key] = false;
        }
        this.onLayers();
    },
    /* the camera on what is picked: the room from the front, over its walls; the house */
    aimed: false,
    aim() {
        if (!PLOT)
            return;
        PLOT.view('front', this.focus);
        this.aimed = true;
    },
    opened: false,
    /* 2D: the house's plan, whatever is picked */
    plan: undefined,
    drawPlan() {
        if (!MODEL || !CATALOG || !FILE || !MODEL_FILE)
            return;
        this.plan = views2d.plan(MODEL_FILE, MODEL, CATALOG, FILE.view.plan);
    },
    /* Documents: the book of what is shown: the house, a room; its checks: the house's (the app
       file's layers, no solid in another), a room's (no solid in another, its finish) */
    docs: undefined,
    documents() {
        const house = HOUSE;
        const catalog = CATALOG;
        if (!house || !catalog || !MODEL || !FILE || !MODEL_FILE || !SHAPES)
            return;
        const room = this.room;
        const files = room ? DRAFTS.get(room.id) ?? FILES[room.id] : undefined;
        const roomDocs = room ? DOCS[room.id] : undefined;
        const tree = room ? treeNode(house.tree, room.id) : undefined;
        const book = room && tree
            ? appDocs.bookOf({ kind: 'room', id: room.id, name: this.title, room: roomOf(room.id), tree,
                location: houses.location(MODEL_FILE, room.id),
                ...(files?.cabinets ? { design: files.cabinets } : {}),
                ...(roomDocs ? { docs: roomDocs } : {}),
                checks: [rooms.check(roomOf(room.id)),
                    ...(files ? [finishes.check(files, catalog)] : [])] }, catalog)
            : appDocs.bookOf({ kind: 'house', model: MODEL_FILE,
                files: { ...FILES, ...Object.fromEntries(DRAFTS) }, house, docs: DOCS,
                checks: [apps.check(FILE, MODEL), houseShapes.check(house, SHAPES)] }, catalog);
        if (SHEETS && this.docs)
            SHEETS.set(book, this.title, this.subtitle);
        else {
            this.docs = { title: this.title, subtitle: this.subtitle, book,
                ready: screen => { SHEETS = screen; } };
        }
    },
    /* Cabinet: the picked room (the editor reads its file itself); Show in 3D: the house again,
       the draft in place of the file */
    get cabinetHost() {
        const room = () => this.room;
        const name = (place) => this.roomName(place);
        const layers = () => this.onLayers();
        return {
            catalog: () => CATALOG,
            ready: actions => { CABINET = actions; },
            open: () => {
                const place = room();
                return Promise.resolve(place && place.files.includes('cabinets')
                    ? { id: place.id, name: name(place), ceilingHeight: ceilingOf(place.id) } : undefined);
            },
            show: (id, file) => {
                const repo = DRAFTS.get(id) ?? FILES[id];
                if (!repo)
                    return Promise.resolve('The room has no scene.');
                const said = showDrafts(id, { ...repo, cabinets: file });
                if (!said)
                    layers();
                return Promise.resolve(said);
            }
        };
    },
    /* Finish: the panel reads the room's files itself; a finish shown in their place */
    get finishHost() {
        const layers = () => this.onLayers();
        return {
            catalog: () => CATALOG,
            laid: id => roomOf(id).laid,
            show: (id, files) => {
                const said = showDrafts(id, files);
                if (!said)
                    layers();
                return Promise.resolve(said);
            }
        };
    },
    /* greyed where they do not apply: Cabinet, a room with its cabinets file only; Finish, a
       room only */
    modeOff(mode) {
        return mode === 'cabinets' && !this.room?.files.includes('cabinets');
    },
    tabOff(tab) {
        return tab === 'finish' && this.scope === 'house';
    },
    /** the bottom menu by mode */
    menus() {
        return {
            '3d': [[{ name: 'Walk', cls: 'walk', go: () => { if (PLOT)
                            PLOT.walk(!PLOT.walking()); } }],
                [{ name: this.opened ? 'Close' : 'Open', pressed: this.opened, go: () => {
                            this.opened = !this.opened;
                            PLOT?.toggleAll(this.opened);
                        } }],
                [{ name: 'Front', go: () => PLOT?.view('front', this.focus) },
                    { name: 'Garden', go: () => PLOT?.view('garden', this.focus) },
                    { name: 'Above', go: () => PLOT?.view('above', this.focus) }]],
            '2d': [[{ name: 'Save SVG', go: () => {
                            if (this.plan)
                                ui.download(this.plan.svg, 'image/svg+xml', 'house.svg');
                        } }]],
            documents: [[{ name: 'Save XLSX', go: () => {
                            void SHEETS?.xlsx(`${this.state.room ?? 'house'}.xlsx`);
                        } }]],
            cabinets: [[{ name: 'Export', go: () => CABINET?.exportFile() }],
                [{ name: 'Show in 3D', go: () => { void CABINET?.showIn3d(); } },
                    { name: 'Back to the file', go: () => CABINET?.back() }]]
        };
    },
    /* the app's file: the View's layers, a block of the panel each; the house in 3D */
    async load() {
        const file = await read(new URL('app/app.json', DATA));
        FILE = file;
        this.layerBlocks = Object.entries(file.layers).map(([id, set]) => ({ id, name: set.name, tab: 'view', tree: set.layers }));
        for (const [key, above] of Object.values(file.layers).flatMap(set => layersOf(set.layers))) {
            ABOVE.set(key, above);
        }
        const catalog = await catalogs.open(new URL('library/', DATA));
        const model = await houses.read(new URL('house/model.json', DATA));
        CATALOG = catalog;
        MODEL_FILE = model;
        FILES = await houses.readRooms(model, new URL('room/', DATA));
        DOCS = await houseDocs.readDocs(model, new URL('room/', DATA));
        SHAPES = houseShapes.shapes(model);
        assemble();
        const sun = ui.sunStore(file.view.sun);
        this.house = { name: model.house.name ?? model.house.id };
        this.sun = { rects: [{ x: [0, model.house.size[0]], y: [0, model.house.size[1]] }],
            sun: sun.state, change: () => {
                sun.save();
                PLOT?.sun(sun.state);
            } };
        this.places = houses.places(model);
        /* a place the house has not: the house */
        if (!this.room) {
            delete this.state.room;
            delete this.state.floor;
        }
        const canvas = document.getElementById('gl');
        if (!(canvas instanceof HTMLCanvasElement) || !MODEL)
            return;
        const plot = views3d.create({ catalog, canvas, light: file.view.light,
            edges: file.view.edges, sight: file.view.sight, walk: file.view.walk });
        PLOT = plot;
        /* a click (no drag: a drag turns the view) opens or closes the moving part under it */
        let down;
        canvas.addEventListener('pointerdown', event => {
            down = event.button === 0 ? { x: event.offsetX, y: event.offsetY } : undefined;
        });
        canvas.addEventListener('pointerup', event => {
            if (!down || event.button !== 0
                || Math.hypot(event.offsetX - down.x, event.offsetY - down.y) > 4)
                return;
            const mover = plot.moverAt(event.offsetX, event.offsetY);
            if (mover)
                plot.toggle(mover);
            down = undefined;
        });
        /* the site (its lawn, terraces, paving) and its house, the cameras on the house */
        plot.show(MODEL, '', { around: 'house' });
        plot.sun(sun.state);
        plot.room(this.focus);
        this.fillGroups();
        this.uncover();
        if (this.mode === '3d')
            this.aim();
        if (this.mode === 'documents')
            this.documents();
        if (this.mode === '2d')
            this.drawPlan();
    },
    /** a layer or a floor is on when it and every layer above it in the panel are; none: on */
    on(key) {
        return !key || [...ABOVE.get(key) ?? [], key].every(each => this.state.layers[each] !== false);
    },
    /* the panel switched a layer: what the view shows */
    onLayers() {
        if (!PLOT)
            return;
        PLOT.visible(key => this.on(key));
        PLOT.edges(this.on('edges'), this.on('joints'));
    },
    onMode(mode) {
        if (mode === '3d') {
            PLOT?.resize();
            if (!this.aimed)
                this.aim();
        }
        if (mode === '2d')
            this.drawPlan();
        if (mode === 'documents')
            this.documents();
    }
});
