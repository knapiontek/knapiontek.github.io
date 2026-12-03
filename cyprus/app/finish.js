// @ts-check
// app/finish.js: the panel's Finish: a room's finish as the viewer chooses it (room/finish.js), shown in the 3D view at once in
// place of its files; nothing kept in the browser (a reload shows the repo's files). Export downloads the files changed, as the
// repo writes them, to put in room/ with git. The page gives a host: the catalog, the repo's files, a room shown, its floor laid.

import { component, download, part } from '../core/ui.js';
import { finishChecks, finishOf, metalsOf, standIns } from '../room/finish.js';
import { fitOrigin } from '../room/tiles.js';
import { PATTERNS } from '../room/assembly.js';
import { cabinetsText, words } from './cabinet.js';

/** @typedef {import('../types.js').Catalog} Catalog */
/** @typedef {import('../room/finish.js').Choice} Choice */
/** @typedef {import('../room/finish.js').Files} Files */
/**
 * @typedef {{ catalog: () => Catalog | null, files: (id: string) => Promise<Files>, show: (id: string, files: Files | null) => Promise<string>,
 *   floor: (id: string) => import('../room/assembly.js').Laid | null }} Host  files: the repo's; show: the room's files in place of the repo's (null: the repo's); floor: its floor's tiles as laid now
 */

/** a value on one line: ", " and ": " between @param {any} v @returns {string} */
const line = v => Array.isArray(v) ? `[${v.map(line).join(', ')}]`
  : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${line(x)}`).join(', ')}}` : JSON.stringify(v);

/**
 * A scene file as its text: a field a line; tiles, cabinets, fixtures and lamps an entry a line, builtIns an item a line.
 * @param {any} scene @returns {string}
 */
export function sceneText(scene) {
  const out = Object.entries(scene).map(([k, v]) => {
    if (Array.isArray(v)) return ` ${JSON.stringify(k)}: [\n${v.map(x => '  ' + line(x)).join(',\n')}\n ]`;
    if (v && typeof v === 'object' && Object.values(v).every(x => x && typeof x === 'object' && !Array.isArray(x)))
      return ` ${JSON.stringify(k)}: {\n${Object.entries(v).map(([s, x]) => `  ${JSON.stringify(s)}: ${line(x)}`).join(',\n')}\n }`;
    return ` ${JSON.stringify(k)}: ${line(v)}`;
  });
  return `{\n${out.join(',\n')}\n}\n`;
}

/**
 * What Export downloads: each file of the room the finish changes, as its text, by its name in room/.
 * @param {string} id @param {Files} files  the repo's @param {Files} finished @returns {{ file: string, text: string }[]}
 */
export function exportsOf(id, files, finished) {
  const out = [];
  if (sceneText(finished.scene) !== sceneText(files.scene)) out.push({ file: `${id}.scene.json`, text: sceneText(finished.scene) });
  if (files.cabinets && cabinetsText(finished.cabinets) !== cabinetsText(files.cabinets)) out.push({ file: `${id}.cabinets.json`, text: cabinetsText(finished.cabinets) });
  return out;
}

/**
 * The panel's rows of a room: its metal, each board of its cabinets (the uses it has) with its stand-ins, its floor's tiles.
 * @param {Files} files  the repo's @param {Choice} choice @param {Catalog} catalog
 */
export function panelOf(files, choice, catalog) {
  const done = finishOf(files, choice, catalog), uses = /** @type {Record<string, string[]>} */ ({});
  for (const [use, k] of Object.entries(files.cabinets?.materials || {})) (uses[/** @type {string} */ (k)] ||= []).push(words(use));
  const name = (/** @type {string} */ k) => { const p = /** @type {any} */ (catalog.product(k)); return p.code ? `${p.code} ${p.decor}` : p.name; };
  const boards = Object.entries(uses).map(([from, u]) => ({ from, value: choice.boards?.[from] || from, uses: u.join(', ').replace(/^./, c => c.toUpperCase()),
    options: standIns(catalog, from).map(k => ({ k, name: name(k) })) })).filter(b => b.options.length > 1);
  const floor = done.scene.tiles?.floor;
  return {
    metal: done.scene.metal ?? null, metals: metalsOf(catalog), boards,
    floor: floor ? { ...floor, products: catalog.products('tiles').map(k => ({ k, name: /** @type {any} */ (catalog.product(k)).name })), patterns: PATTERNS, dirs: ['x', 'y'] } : null,
    checks: finishChecks(done, catalog).filter(c => c.items.length)
  };
}

part('finish', `<div x-data="finishPanel(finishHost)" x-effect="tab === 'finish' && room && open(room.id)">
  <section x-show="tab === 'finish' && !rows" x-cloak><p class="note" x-text="note || 'Nothing to finish in this room.'"></p></section>
  <template x-if="rows && rows.metal !== null"><section x-show="tab === 'finish'" x-cloak><h2>Furniture and fittings</h2><div class="lay">
    <label>Metal<select @change="set('metal', null, $event.target.value)"><template x-for="m in rows.metals" :key="m.k"><option :value="m.k" :selected="m.k === rows.metal" x-text="m.name"></option></template></select></label>
    <template x-for="b in rows.boards" :key="b.from"><label><span x-text="b.uses"></span><select @change="set('board', b.from, $event.target.value)"><template x-for="o in b.options" :key="o.k"><option :value="o.k" :selected="o.k === b.value" x-text="o.name"></option></template></select></label></template>
  </div></section></template>
  <template x-if="rows && rows.floor"><section x-show="tab === 'finish'" x-cloak><h2>Floor tiles</h2><div class="lay">
    <label>Tile<select @change="set('product', null, $event.target.value)"><template x-for="p in rows.floor.products" :key="p.k"><option :value="p.k" :selected="p.k === rows.floor.product" x-text="p.name"></option></template></select></label>
    <div class="row"><label>Pattern<select @change="set('pattern', null, $event.target.value)"><template x-for="p in rows.floor.patterns" :key="p"><option :value="p" :selected="p === rows.floor.pattern" x-text="p"></option></template></select></label>
      <label>Direction<select @change="set('dir', null, $event.target.value)"><template x-for="d in rows.floor.dirs" :key="d"><option :value="d" :selected="d === rows.floor.dir" x-text="d"></option></template></select></label></div>
    <div class="row"><label>Origin x (mm)<input type="number" step="1" :value="rows.floor.offset[0]" @change="set('x', null, $event.target.value)"></label>
      <label>Origin y (mm)<input type="number" step="1" :value="rows.floor.offset[1]" @change="set('y', null, $event.target.value)"></label></div>
    <div class="row"><label>Grout<input type="color" :value="rows.floor.grout" @change="set('grout', null, $event.target.value)"></label>
      <label>&nbsp;<button class="btn ghost" @click="fit()">Fit the origin</button></label></div>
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
    try { this.files = await host.files(id); } catch { this.files = null; }
    if (this.id !== id) return;
    this.draw();
  },
  /** @this {any} */
  draw() {
    const C = host.catalog();
    this.rows = this.files && C ? panelOf(this.files, CHOICES.get(this.id) || {}, C) : null;
    if (this.rows && this.rows.metal === null && !this.rows.floor) this.rows = null;
  },
  /** @this {any} a change: field metal, board (from: the file's board), the floor's product, pattern, dir, x, y, grout @param {string} field @param {string | null} from @param {string} value */
  async set(field, from, value) {
    if (!this.files) return;
    const c = /** @type {Choice} */ (JSON.parse(JSON.stringify(CHOICES.get(this.id) || {}))), f = this.files.scene.tiles?.floor;
    if (field === 'metal') { if (value === this.files.scene.metal) delete c.metal; else c.metal = value; }
    else if (field === 'board' && from) { const b = c.boards || (c.boards = {}); if (value === from) delete b[from]; else b[from] = value; if (!Object.keys(b).length) delete c.boards; }
    else if (f) {
      const fl = c.floor || (c.floor = {}), now = { ...f, ...fl };
      if (field === 'x' || field === 'y') fl.offset = field === 'x' ? [Math.round(+value), now.offset[1]] : [now.offset[0], Math.round(+value)];
      else /** @type {any} */ (fl)[field] = value;
      for (const k of /** @type {(keyof typeof fl)[]} */ (Object.keys(fl))) if (JSON.stringify(fl[k]) === JSON.stringify(/** @type {any} */ (f)[k])) delete fl[k];
      if (!Object.keys(fl).length) delete c.floor;
    }
    await this.apply(c);
  },
  /* the floor's origin with the fewest small cuts, over the floor as laid now */
  /** @this {any} */
  async fit() {
    const L = host.floor(this.id);
    if (!L || !this.files) return;
    const c = /** @type {Choice} */ (JSON.parse(JSON.stringify(CHOICES.get(this.id) || {}))), t = L.tiles;
    c.floor = { ...c.floor, offset: fitOrigin(L.surfaces, L.tile, { dir: t.dir, pattern: t.pattern }) };
    if (JSON.stringify(c.floor.offset) === JSON.stringify(this.files.scene.tiles.floor.offset)) delete c.floor.offset;
    if (!Object.keys(c.floor).length) delete c.floor;
    await this.apply(c);
    this.note = 'The origin fitted: ' + (finishOf(this.files, c, /** @type {Catalog} */ (host.catalog())).scene.tiles.floor.offset.join(', ')) + '.';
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
