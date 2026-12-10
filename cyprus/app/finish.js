// @ts-check
// app/finish.js: the panel's Finish: a room's finish as the viewer chooses it (room/finish.js), shown in the 3D view at once in
// place of its files; nothing kept in the browser (a reload shows the repo's files). Export downloads the files changed, as the
// repo writes them (room/finish.js: Finish's one way into room/), to put in room/ with git. The room's files read here (room/finish.js:
// readFiles). The page gives a host: the catalog, a room shown, its floor laid.

import { component, download, part, words } from '../core/ui.js';
import { PATTERNS, exportsOf, finishChecks, finishOf, metalsOf, readFiles, standIns } from '../room/finish.js';

/** @typedef {import('../types.js').Catalog} Catalog */
/** @typedef {import('../types.js').Choice} Choice */
/** @typedef {import('../types.js').Files} Files */
/**
 * @typedef {{ catalog: () => Catalog | null, show: (id: string, files: Files | null) => Promise<string> }} Host  show: the room's files in place of the repo's (null: the repo's)
 */

/**
 * The panel's rows of a room: its metal, each board of its cabinets (the uses it has) with its stand-ins, its floor's tiles and its walls'.
 * @param {Files} files  the repo's @param {Choice} choice @param {Catalog} catalog
 */
export function panelOf(files, choice, catalog) {
  const done = finishOf(files, choice, catalog), uses = /** @type {Record<string, string[]>} */ ({});
  for (const [use, k] of Object.entries(files.cabinets?.materials || {})) (uses[/** @type {string} */ (k)] ||= []).push(words(use));
  const name = (/** @type {string} */ k) => { const p = /** @type {any} */ (catalog.product(k)); return p.code ? `${p.code} ${p.decor}` : p.name; };
  const boards = Object.entries(uses).map(([from, u]) => ({ from, value: choice.boards?.[from] || from, uses: u.join(', ').replace(/^./, c => c.toUpperCase()),
    options: standIns(catalog, from).map(k => ({ k, name: name(k) })) })).filter(b => b.options.length > 1);
  const products = catalog.products('tiles').map(k => ({ k, name: /** @type {any} */ (catalog.product(k)).name }));
  /* each layout of tiles: its origin's fields (the floor x, y; the walls x, y, h: a wall along x takes x and h, along y y and h) */
  const tiles = /** @type {const} */ ([['floor', 'Floor tiles', ['x', 'y']], ['walls', 'Wall tiles', ['x', 'y', 'h']]]).flatMap(([k, name, origin]) => {
    const t = done.scene.tiles?.[k];
    return t ? [{ k, name, ...t, origin: origin.map((/** @type {string} */ a, /** @type {number} */ i) => ({ a, v: t.offset[i] })), products, patterns: PATTERNS, dirs: ['x', 'y'] }] : [];
  });
  return {
    metal: done.scene.metal ?? null, metals: metalsOf(catalog), boards, tiles,
    checks: finishChecks(done, catalog).filter(c => c.items.length)
  };
}

part('finish', `<div x-data="finishPanel(finishHost)" x-effect="tab === 'finish' && room && open(room.id)">
  <section x-show="tab === 'finish' && !rows" x-cloak><p class="note" x-text="note || 'Nothing to finish in this room.'"></p></section>
  <template x-if="rows && rows.metal !== null"><section x-show="tab === 'finish'" x-cloak><h2>Furniture and fittings</h2><div class="lay">
    <label>Metal<select @change="set('metal', null, $event.target.value)"><template x-for="m in rows.metals" :key="m.k"><option :value="m.k" :selected="m.k === rows.metal" x-text="m.name"></option></template></select></label>
    <template x-for="b in rows.boards" :key="b.from"><label><span x-text="b.uses"></span><select @change="set('board', b.from, $event.target.value)"><template x-for="o in b.options" :key="o.k"><option :value="o.k" :selected="o.k === b.value" x-text="o.name"></option></template></select></label></template>
  </div></section></template>
  <template x-for="t in rows?.tiles || []" :key="t.k"><section x-show="tab === 'finish'" x-cloak><h2 x-text="t.name"></h2><div class="lay">
    <label>Tile<select @change="set('product', t.k, $event.target.value)"><template x-for="p in t.products" :key="p.k"><option :value="p.k" :selected="p.k === t.product" x-text="p.name"></option></template></select></label>
    <div class="row"><label>Pattern<select @change="set('pattern', t.k, $event.target.value)"><template x-for="p in t.patterns" :key="p"><option :value="p" :selected="p === t.pattern" x-text="p"></option></template></select></label>
      <label>Direction<select @change="set('dir', t.k, $event.target.value)"><template x-for="d in t.dirs" :key="d"><option :value="d" :selected="d === t.dir" x-text="d"></option></template></select></label></div>
    <div class="row"><template x-for="o in t.origin" :key="o.a"><label><span x-text="'Origin ' + o.a + ' (mm)'"></span><input type="number" step="1" :value="o.v" @change="set(o.a, t.k, $event.target.value)"></label></template></div>
    <div class="row"><label>Grout<input type="color" :value="t.grout" @change="set('grout', t.k, $event.target.value)"></label></div>
  </div></section></template>
  <section x-show="tab === 'finish' && rows" x-cloak>
    <p class="note" x-show="note" x-text="note"></p>
    <ul class="note" x-show="rows?.checks.length"><template x-for="c in rows?.checks || []" :key="c.name"><template x-for="t in c.items" :key="t"><li x-text="t"></li></template></template></ul>
    <div class="btns" x-show="changed"><button class="btn" @click="exportFiles()">Export</button><button class="btn ghost" @click="reset()">Back to the files</button></div>
  </section>
</div>`);

/** @type {Map<string, Choice>} a room's finish while the page is open (none kept in the browser) */
const CHOICES = new Map();

component('finishPanel', (/** @type {Host} */ host) => ({
  /** @type {string} */ id: '',
  /** @type {Files | null} */ files: null,
  /** @type {ReturnType<typeof panelOf> | null} */ rows: null,
  note: '',
  changed: false,
  /** @this {any} the room's files from the repo, its finish as left @param {string} id */
  async open(id) {
    if (this.id === id) return;
    this.id = id; this.rows = null; this.files = null; this.note = ''; this.changed = CHOICES.has(id);
    try { this.files = await readFiles(id); } catch { this.files = null; }
    if (this.id !== id) return;
    this.draw();
  },
  /** @this {any} */
  draw() {
    const C = host.catalog();
    this.rows = this.files && C ? panelOf(this.files, CHOICES.get(this.id) || {}, C) : null;
    if (this.rows && this.rows.metal === null && !this.rows.tiles.length) this.rows = null;
  },
  /** @this {any} a change: field metal; board (from: the file's board); a layout's tiles (from: floor or walls): product, pattern, dir, x, y, h (its origin), grout @param {string} field @param {string | null} from @param {string} value */
  async set(field, from, value) {
    if (!this.files) return;
    const c = /** @type {Choice} */ (JSON.parse(JSON.stringify(CHOICES.get(this.id) || {})));
    if (field === 'metal') { if (value === this.files.scene.metal) delete c.metal; else c.metal = value; }
    else if (field === 'board' && from) { const b = c.boards || (c.boards = {}); if (value === from) delete b[from]; else b[from] = value; if (!Object.keys(b).length) delete c.boards; }
    else if (from === 'floor' || from === 'walls') {
      const f = /** @type {any} */ (this.files.scene.tiles?.[from]);
      if (!f) return;
      const tl = /** @type {any} */ (c[from] || (c[from] = {})), now = { ...f, ...tl }, at = ['x', 'y', 'h'].indexOf(field);
      if (at >= 0) tl.offset = now.offset.map((/** @type {number} */ v, /** @type {number} */ i) => (i === at ? Math.round(+value) : v));
      else tl[field] = value;
      for (const k of Object.keys(tl)) if (JSON.stringify(tl[k]) === JSON.stringify(f[k])) delete tl[k];
      if (!Object.keys(tl).length) delete c[from];
    }
    await this.apply(c);
  },
  /** the choice shown (none: the repo's files) @this {any} @param {Choice} c */
  async apply(c) {
    const C = host.catalog();
    if (!this.files || !C) return;
    const empty = !Object.keys(c).length, said = await host.show(this.id, empty ? null : finishOf(this.files, c, C));
    if (said) { this.note = said; return; }
    if (empty) CHOICES.delete(this.id); else CHOICES.set(this.id, c);
    this.changed = !empty;
    this.note = '';
    this.draw();
  },
  /** @this {any} */
  async reset() { await this.apply({}); },
  /** @this {any} */
  exportFiles() {
    const C = host.catalog();
    if (!this.files || !C) return;
    const out = exportsOf(this.id, this.files, finishOf(this.files, CHOICES.get(this.id) || {}, C));
    for (const e of out) download(e.text, 'application/json', e.file);
    this.note = out.length ? 'Downloaded: ' + out.map(e => e.file).join(', ') + ' (put in room/ with git).' : 'Nothing changed.';
  }
}));
