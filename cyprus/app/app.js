// @ts-check
// app/app.js: joins index.html to the modules: the page's Alpine part. Two states: the house, or a room of it (the menu's places,
// from the model). The 3D view: the house (house/assembly.js) drawn by view3d.js, its layers and floors switched from the panel
// (app.json: the app's settings). The rest is still a sketch: the values in SKETCH stand in for what the modules will give.

import { download, page, sunStore } from '../core/ui.js';
import { openCatalog } from '../library/catalog.js';
import { assembleHouse } from '../house/assembly.js';
import { createView3d } from './view3d.js';
import { planOf } from './view2d.js';
import { bookOf } from './docs.js';
import './cabinet.js';
import './finish.js';
import { readFormat } from '../core/tools.js';
import { CABINETS } from '../room/cabinets.js';
import { houseSheets } from '../house/docs.js';
import { roomSheets } from '../room/docs.js';

/** @typedef {import('../core/ui.js').LayerTree} LayerTree */
/** @typedef {import('../core/ui.js').MenuItem} MenuItem */
/** @typedef {{ id: string, number: number, name: string, files: string[] }} Room  a room of the model: id and number as archon gives them; files: its own in room/ */
/** @typedef {{ id: string, name: string, rooms: Room[] }} Floor */

/* what the model does not give yet: the house's name, its outline for the sun's compass, the sun */
const SKETCH = {
  house: { name: 'Dom w papawerach 5 (G)', subtitle: 'archon.pl, as built', rects: [[0, 13200, 0, 9100]] },
  sun: { az: 225, el: 35, k: 1, clouds: 0.7, night: false }
};

const SUN = sunStore(SKETCH.sun);

/* what the page builds once (outside Alpine: three.js's objects stay plain) */
/** @type {ReturnType<typeof createView3d> | null} */
let PLOT = null;
/** @type {Awaited<ReturnType<typeof assembleHouse>>['hierarchy'] | null} */
let SITE = null;
/** @type {Record<string, string[]>} a layer's key, and the keys of the layers above it in the panel */
const ABOVE = {};
/** @type {import('../types.js').Catalog | null} */
let CATALOG = null;
/** @type {import('../room/assembly.js').RoomProblem[]} what is wrong in the rooms' cabinets files */
let PROBLEMS = [];
/** @type {import('../room/assembly.js').Laid[]} the rooms' tiles as the repo's files lay them, counted (the documents count them) */
let LAID = [];
/** @type {import('../room/assembly.js').Laid[]} the rooms' tiles as shown (Finish's drafts in place of the files) */
let SHOWN = [];
/** @type {import('./view2d.js').PlanSettings | null} app.json: view.plan */
let PLAN = null;
/** @type {{ set: (b: import('./docs.js').Book, title?: string, subtitle?: string) => void, restore: () => void, xlsx: (file: string) => Promise<void> } | null} the Documents screen, once it is up */
let SHEETS = null;
/** @type {import('./cabinet.js').Actions | null} the Cabinet screen's, once it is up */
let CABINET = null;
/** @type {Record<string, { cabinets?: any, scene?: any }>} a room's files shown in place of the repo's (Cabinet's Show in 3D, Finish), until the page is loaded again */
const DRAFTS = {};
/**
 * The house shown again, a room's drafts changed (a file: in place of the repo's; null: the repo's again); its problems, its tiles.
 * @param {string} id @param {{ cabinets?: any, scene?: any }} files @returns {Promise<string>} why not shown ('': shown)
 */
async function showDrafts(id, files) {
  if (!CATALOG || !PLOT) return 'The house is not read yet.';
  const next = { ...DRAFTS[id], ...files };
  for (const k of /** @type {('cabinets' | 'scene')[]} */ (['cabinets', 'scene'])) if (next[k] === null) delete next[k];
  try {
    const { hierarchy: site, problems, laid } = await assembleHouse(CATALOG, { ...DRAFTS, [id]: next });
    if (Object.keys(next).length) DRAFTS[id] = next; else delete DRAFTS[id];
    SITE = site; PROBLEMS = problems; SHOWN = laid;
    PLOT.show(site, /** @type {any} */ (site.node('house')), { keep: true });   // the camera where it is
    return '';
  } catch (e) { return 'Not shown: ' + (e instanceof Error ? e.message : String(e)); }
}

/**
 * The menu's places: each floor and its rooms, as the model has them (a floor's nodes with a floor area).
 * @param {{ node: (path: string) => any }} H @returns {Floor[]}
 */
export function placesOf(H) {
  return (H.node('house').children || []).filter((/** @type {any} */ n) => n.type === 'floor').map((/** @type {any} */ F) => ({
    id: F.id, name: F.name || F.id,
    rooms: (F.children || []).filter((/** @type {any} */ n) => n.area).map((/** @type {any} */ r) => ({ id: r.id, number: r.number, name: r.name || r.id, files: r.files || [] }))
  }));
}
/**
 * What covers a room seen from above: the floors over its floor (floors: the panel's, from the ground up); on its floor, the
 * layers whose every node lies over the room's top (its ceiling's slab, its ring beams).
 * @param {import('./view3d.js').Hierarchy} H @param {string} path  the room's @param {string[]} floors @returns {string[]}
 */
export function coversOf(H, path, floors) {
  const room = H.node(path);
  if (!room) return [];
  const floor = H.floor(room), top = H.box(room)[5], over = floors.slice(floors.indexOf(/** @type {string} */ (floor)) + 1);
  /** @type {Map<string, boolean>} a layer of the floor: wholly over the room */
  const layers = new Map();
  H.walk((/** @type {any} */ n) => {
    const l = H.layer(n);
    if (!l || !n.parts || H.floor(n) !== floor) return;
    layers.set(l, (layers.get(l) ?? true) && H.box(n)[4] >= top - 1);
  });
  return [...over, ...[...layers].filter(([, v]) => v).map(([k]) => k)];
}

page('sketch', {
  key: 'cyprus-sketch',
  fresh: () => ({ mode: '3d', tab: 'view', floor: null, room: null, layers: {}, open: {} }),
  valid: (/** @type {any} */ s) => typeof s.mode === 'string' && typeof s.layers === 'object' && typeof s.open === 'object',
  modes: ['3d', '2d', 'documents', 'cabinets'],
  modeNames: { '3d': '3D', '2d': '2D', documents: 'Documents', cabinets: 'Cabinet' },
  tabs: { '3d': ['view', 'finish'] },
  tabNames: { view: 'View', finish: 'Finish' },
  sun: { rects: SKETCH.house.rects, sun: SUN.state, change: () => { SUN.save(); PLOT?.sun(SUN.state); } },

  /* what the view shows: the house, or a room of it; the menu's places, once the model is read */
  places: /** @type {Floor[]} */ ([]),
  get floor() { return this.places.find((/** @type {Floor} */ f) => f.rooms.some(r => r.id === this.state.room)) || null; },
  get room() { return this.floor?.rooms.find((/** @type {Room} */ r) => r.id === this.state.room) || null; },
  get scope() { return this.room ? 'room' : 'house'; },
  /** @param {Room} r */
  roomName: r => `${r.number}. ${r.name}`,
  get title() { return this.room ? this.roomName(this.room) : SKETCH.house.name; },
  get subtitle() { return this.room ? `${this.floor?.name} · ${this.room.id}` : SKETCH.house.subtitle; },

  /* House, then each floor: its name opens its list of rooms; a room with files of its own marked • */
  get nav() {
    return {
      links: [{ name: 'House', on: this.scope === 'house', go: () => this.show(null) }],
      groups: this.places.map((/** @type {Floor} */ f) => ({
        label: f === this.floor && this.room ? `${f.name} · ${this.roomName(this.room)}` : f.name,
        on: f === this.floor, go: () => {},
        items: f.rooms.map(r => ({ name: (r.files.length ? '• ' : '') + this.roomName(r), title: r.id, on: r.id === this.state.room, go: () => this.show(r.id) }))
      }))
    };
  },
  /** @param {string | null} room */
  show(room) {
    this.state.room = room; this.state.floor = this.floor?.id ?? null;
    this.uncover();
    if (this.mode === '3d') this.aim(); else this.aimed = false;
    if (this.modeOff(this.mode)) this.state.mode = '3d';
    if (this.tabOff(this.state.tab)) this.state.tab = 'view';
    if (this.mode === 'documents') this.documents();
    if (this.mode === '2d') this.drawPlan();
  },
  /* the 3D view on a room: what covers it switched off in the panel (the floors over it; on its floor, the layers wholly over
     it: the slab), and left so (the panel switches them on again) */
  get focus() { return this.room && this.floor ? `house/${this.floor.id}/${this.room.id}` : undefined; },
  uncover() {
    if (SITE && this.focus) for (const k of coversOf(SITE, this.focus, Object.keys(this.layerBlocks.find((/** @type {any} */ b) => b.id === 'floors')?.tree || {}))) this.state.layers[k] = false;
    this.onLayers();
  },
  /* the camera on what is picked: the room from the front, over its walls; the house from the front */
  aimed: false,
  aim() { if (PLOT) { PLOT.view('front', this.focus); this.aimed = true; } },
  /* 2D: the house's plan (view2d.js), whatever is picked */
  plan: /** @type {{ svg: string, note: string } | null} */ (null),
  drawPlan() {
    if (!SITE || !CATALOG || !PLAN) return;
    this.plan = planOf(/** @type {any} */ (SITE), CATALOG, PLAN);
  },
  /* Documents: the book of what is shown (docs.js): the house, a room; its checks: the hierarchy's, the cabinets' files' */
  docs: /** @type {import('./docs.js').Docs | null} */ (null),
  async documents() {
    if (!SITE) return;
    const path = ['house', this.state.floor, this.state.room].filter(Boolean).join('/'), node = SITE.node(path) || SITE.node('house');
    const problems = PROBLEMS.filter(p => !this.state.room || p.room === this.state.room);
    const checks = [...SITE.checks({ layers: Object.keys(ABOVE), floors: this.places.map((/** @type {Floor} */ f) => f.id) }),
      { name: 'Cabinets: what is wrong in their files', about: 'A fault in a component of a cabinets file: built without it (skipped) or as it could be.', items: problems.map(p => `${p.room}: ${p.text}${p.skipped ? ' (skipped)' : ''}`) }];
    const files = /** @type {any} */ (node).files || [];
    /** @type {import('../core/sheet.js').Sheet[]} */
    let own = [];   // the house: its rooms, tiles, doors, notes; a furnished room: its estimate, cut list, assembly, notes
    if (this.scope === 'house' && CATALOG) own = houseSheets(/** @type {any} */ (node), CATALOG, /** @type {any} */ (SITE), LAID);
    else if (this.state.room && files.includes('docs') && CATALOG) {
      try { own = await roomSheets(/** @type {any} */ (node), CATALOG, LAID); }
      catch (e) { checks.push({ name: 'Documents: the room\'s files', about: 'Its cabinets\' and its docs\' files read and their sheets made.', items: [String(e)] }); }
    }
    if (path !== ['house', this.state.floor, this.state.room].filter(Boolean).join('/')) return;   // shown elsewhere meanwhile
    const book = bookOf(SITE, /** @type {any} */ (node), this.title, checks, own);
    if (SHEETS && this.docs) SHEETS.set(book, this.title, this.subtitle);
    else this.docs = { title: this.title, subtitle: this.subtitle, book, ready: (/** @type {NonNullable<typeof SHEETS>} */ s) => { SHEETS = s; } };
  },
  /* Cabinet: the picked room's cabinets file, as the repo has it; Show in 3D: the house again, the draft in place of the file */
  get cabinetHost() {
    const page = this;
    return /** @type {import('./cabinet.js').Host} */ ({
      catalog: () => CATALOG,
      ready: a => { CABINET = a; },
      async open() {
        const r = page.room;
        if (!r || !r.files.includes('cabinets')) return null;
        return { id: r.id, name: page.roomName(r), file: await readFormat(new URL(`../room/${r.id}.cabinets.json`, import.meta.url), 'cabinets', CABINETS, `room: ${r.id}.cabinets.json`) };
      },
      async show(id, file) {
        const said = await showDrafts(id, { cabinets: file });
        if (!said) page.onLayers();
        return said;
      }
    });
  },
  /* Finish: the picked room's scene and cabinets as the repo has them; a finish shown in their place */
  get finishHost() {
    const page = this;
    /** @param {string} id @param {string} role @param {string} format @param {number} version */
    const read = (id, role, format, version) => readFormat(new URL(`../room/${id}.${role}.json`, import.meta.url), format, version, `room: ${id}.${role}.json`);
    return /** @type {import('./finish.js').Host} */ ({
      catalog: () => CATALOG,
      async files(id) {
        const r = page.room;
        if (!r || r.id !== id || !r.files.includes('scene')) throw new Error('no scene');
        return { scene: await read(id, 'scene', 'scene', 1), ...(r.files.includes('cabinets') ? { cabinets: await read(id, 'cabinets', 'cabinets', CABINETS) } : {}) };
      },
      async show(id, files) {
        const said = await showDrafts(id, files ? { scene: files.scene, cabinets: files.cabinets ?? null } : { scene: null, cabinets: null });
        if (!said) page.onLayers();
        return said;
      },
      floor: id => SHOWN.find(l => l.room === id && l.where === 'floor') || null
    });
  },
  /* greyed where they do not apply: Cabinet, a room with its cabinets file only; Finish, a room only */
  /** @param {string} m */
  modeOff(m) { return m === 'cabinets' && !this.room?.files.includes('cabinets'); },
  /** @param {string} t */
  tabOff(t) { return t === 'finish' && this.scope === 'house'; },

  /** @returns {Record<string, MenuItem[][]>} the bottom menu by mode */
  menus() {
    const none = () => {};
    return {
      '3d': [[{ name: 'Walk', cls: 'walk', go: () => { if (PLOT) PLOT.walk(!PLOT.walking()); } }],
        [{ name: this.opened ? 'Close' : 'Open', pressed: this.opened, go: () => { this.opened = !this.opened; PLOT?.toggleAll(this.opened); } }], [{ name: 'Front', go: () => PLOT?.view('front', this.focus) }, { name: 'Garden', go: () => PLOT?.view('garden', this.focus) }, { name: 'Above', go: () => PLOT?.view('above', this.focus) }]],
      '2d': [[{ name: 'Save SVG', go: () => { if (this.plan) download(this.plan.svg, 'image/svg+xml', 'house.svg'); } }]],
      documents: [[{ name: 'Save XLSX', go: () => { SHEETS?.xlsx((this.state.room || 'house') + '.xlsx'); } }, { name: 'Restore data', go: () => SHEETS?.restore() }]],
      cabinets: [[{ name: 'Export', go: () => CABINET?.exportFile() }], [{ name: 'Show in 3D', go: () => CABINET?.showIn3d() }, { name: 'Back to the file', go: () => CABINET?.back() }]]
    };
  },
  /* the app's settings (app.json): the View's layers, a block of the panel at its top level, and the view; the house in 3D */
  async load() {
    /** @type {{ layers: Record<string, { name: string, layers: LayerTree }>, view: any }} */
    const { layers, view } = await (await fetch(new URL('app.json', import.meta.url))).json();
    this.layerBlocks = Object.entries(layers).map(([id, b]) => ({ id, name: b.name, tab: 'view', tree: b.layers }));
    (function above(/** @type {LayerTree} */ t, /** @type {string[]} */ up) {
      for (const [k, l] of Object.entries(t)) { ABOVE[k] = up; if (typeof l !== 'string') above(l.layers, [...up, k]); }
    })(Object.fromEntries(Object.values(layers).flatMap(b => Object.entries(b.layers))), []);
    const catalog = await openCatalog(), { hierarchy: site, problems, laid } = await assembleHouse(catalog);
    PROBLEMS = problems; CATALOG = catalog; LAID = laid; SHOWN = laid; PLAN = view.plan;
    const house = /** @type {any} */ (site.node('house'));
    SITE = site; this.places = placesOf(site);
    if (!this.room) { this.state.room = null; this.state.floor = null; }   // a place the model has not: the house
    const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('gl'));
    PLOT = createView3d({ catalog, canvas, light: view.light, edges: view.edges, walker: view.walk });
    /* a click (no drag: a drag turns the view) opens or closes the moving part under it: a door, a drawer, a front */
    let down = /** @type {{ x: number, y: number } | null} */ (null);
    canvas.addEventListener('pointerdown', e => { down = e.button === 0 ? { x: e.offsetX, y: e.offsetY } : null; });
    canvas.addEventListener('pointerup', e => {
      if (!down || e.button !== 0 || Math.hypot(e.offsetX - down.x, e.offsetY - down.y) > 4) return;
      const v = PLOT?.moverAt(e.offsetX, e.offsetY);
      if (v) PLOT?.toggle(v);
      down = null;
    });
    PLOT.show(site, house);
    PLOT.sun(SUN.state);
    this.uncover();
    if (this.mode === '3d') this.aim();
    if (this.mode === 'documents') this.documents();
    if (this.mode === '2d') this.drawPlan();
  },
  /** a layer or a floor is on when it and every layer above it in the panel are; none: on @param {string | undefined} k */
  on(k) { return !k || [...(ABOVE[k] || []), k].every(a => this.state.layers[a] !== false); },
  /* the panel switched a layer: what the view shows */
  onLayers() {
    if (!PLOT || !SITE) return;
    PLOT.visible(k => this.on(k));
    PLOT.edges(this.on('edges'));
  },
  /** @param {string} m */
  onMode(m) { if (m === '3d') { PLOT?.resize(); if (!this.aimed) this.aim(); } if (m === '2d') this.drawPlan(); if (m === 'documents') this.documents(); }
});
