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
 * @typedef {{ catalog: () => Catalog | null, laid: (id: string) => import('../types.js').Laid[], show: (id: string, files: Files | null) => Promise<string> }} Host  laid: the room's tiles as laid now (each surface: its point, its cuts); show: the room's files in place of the repo's (null: the repo's)
 */

/**
 * The panel's rows of a room: its metal, each board of its cabinets (the uses it has) with its stand-ins, its floor's tiles and its
 * walls': the layout's fields, and each surface (as laid: its name, its point, the smallest piece at each edge).
 * @param {Files} files  the repo's @param {Choice} choice @param {Catalog} catalog @param {import('../types.js').Laid[]} laid  the room's, as shown
 */
export function panelOf(files, choice, catalog, laid) {
  const done = finishOf(files, choice, catalog), uses = /** @type {Record<string, string[]>} */ ({});
  for (const [use, k] of Object.entries(files.cabinets?.materials || {})) (uses[/** @type {string} */ (k)] ||= []).push(words(use));
  const name = (/** @type {string} */ k) => { const p = /** @type {any} */ (catalog.product(k)); return p.code ? `${p.code} ${p.decor}` : p.name; };
  const boards = Object.entries(uses).map(([from, u]) => ({ from, value: choice.boards?.[from] || from, uses: u.join(', ').replace(/^./, c => c.toUpperCase()),
    options: standIns(catalog, from).map(k => ({ k, name: name(k) })) })).filter(b => b.options.length > 1);
  const products = catalog.products('tiles').map(k => ({ k, name: /** @type {any} */ (catalog.product(k)).name }));
  /* each layout of tiles: its fields (the joint: the scene's, or the product's), its surfaces as laid */
  const tiles = /** @type {const} */ ([['floor', 'Floor tiles'], ['walls', 'Wall tiles']]).flatMap(([k, name]) => {
    const t = done.scene.tiles?.[k], own = t && /** @type {any} */ (catalog.product(t.product)).joint;
    return t ? [{ k, name, ...t, joint: t.joint ?? own, surfaces: laid.find(l => l.where === k)?.surfaces || [], products, patterns: PATTERNS, dirs: ['x', 'y'] }] : [];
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
    <div class="row"><label>Joint (mm)<input type="number" step="0.5" min="0.5" :value="t.joint" @change="set('joint', t.k, $event.target.value)"></label>
      <label>Grout<input type="color" :value="t.grout" @change="set('grout', t.k, $event.target.value)"></label></div>
    <template x-for="s in t.surfaces" :key="s.id"><div class="surface"><div class="note" x-text="s.name + ' · cuts x ' + s.cuts.x0 + ' / ' + s.cuts.x1 + ', y ' + s.cuts.y0 + ' / ' + s.cuts.y1"></div>
      <div class="row"><label>x (mm)<input type="number" step="1" :value="s.offset[0]" @change="set('x', t.k + ':' + s.id, $event.target.value)"></label>
        <label>y (mm)<input type="number" step="1" :value="s.offset[1]" @change="set('y', t.k + ':' + s.id, $event.target.value)"></label></div></div></template>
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
    this.rows = this.files && C ? panelOf(this.files, CHOICES.get(this.id) || {}, C, host.laid(this.id)) : null;
    if (this.rows && this.rows.metal === null && !this.rows.tiles.length) this.rows = null;
  },
  /** @this {any} a change: field metal; board (from: the file's board); a layout's tiles (from: floor or walls): product, pattern, dir, joint, grout; a surface's point (from: floor:id or walls:id): x, y @param {string} field @param {string | null} from @param {string} value */
  async set(field, from, value) {
    if (!this.files) return;
    const c = /** @type {Choice} */ (JSON.parse(JSON.stringify(CHOICES.get(this.id) || {})));
    if (field === 'metal') { if (value === this.files.scene.metal) delete c.metal; else c.metal = value; }
    else if (field === 'board' && from) { const b = c.boards || (c.boards = {}); if (value === from) delete b[from]; else b[from] = value; if (!Object.keys(b).length) delete c.boards; }
    else if (from) {
      const [k, id] = /** @type {['floor' | 'walls', string | undefined]} */ (from.split(':')), f = /** @type {any} */ (this.files.scene.tiles?.[k]);
      if (!f) return;
      const tl = /** @type {any} */ (c[k] || (c[k] = {}));
      if (id) {   /* a surface's point: x or y */
        const p = [...(tl.offset?.[id] || f.offset[id])]; p[field === 'x' ? 0 : 1] = Math.round(+value);
        tl.offset = { ...tl.offset, [id]: p };
        if (JSON.stringify(p) === JSON.stringify(f.offset[id])) delete tl.offset[id];
        if (!Object.keys(tl.offset).length) delete tl.offset;
      } else tl[field] = field === 'joint' ? +value : value;
      for (const a of Object.keys(tl)) if (a !== 'offset' && JSON.stringify(tl[a]) === JSON.stringify(f[a])) delete tl[a];
      if (!Object.keys(tl).length) delete c[k];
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
