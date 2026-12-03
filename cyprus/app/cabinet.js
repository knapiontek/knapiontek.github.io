// @ts-check
// app/cabinet.js: the Cabinet mode: the picked room's cabinets file in tables (Materials, read only; Groups, Columns,
// Components, Notes), its fronts drawn: tables → the file → the cabinets (room/cabinets.js) → the drawing. The checks of the
// data are the cabinets'; the tables only check that a number cell holds a number. The file is read from the repo; Export
// downloads it, as the files are written, to be put in room/ with git; Show in 3D shows it in place of the room's file until
// the page is loaded again; Back to the file reads the repo's again. A room's tables stay as left while the page is open.

import { VOCABULARY, cabinetsOf, parseTags, placeLabel } from '../room/cabinets.js';
import { component, download, part, setColumns } from '../core/ui.js';

/** @typedef {import('../types.js').Catalog} Catalog */
/** @typedef {Record<string, any>} Row  a table's row: its id, its cells as typed (text) */
/** @typedef {{ groups: Row[], columns: Row[], components: Row[], notes: Row[] }} Rows */
/** @typedef {{ groups: string[], columns: string[], components: string[] }} Flags  a row: '' sound, 'empty' or 'invalid' */
/** @typedef {{ file: any, flags: Flags, warnings: string[], svg: string }} Design */
/** @typedef {{ id: string, name: string, file: any }} Opened  the room's file, as the repo has it */
/** @typedef {{ exportFile: () => void, showIn3d: () => Promise<void>, back: () => void }} Actions  what the page's menu does here */
/** @typedef {{ open: () => Promise<Opened | null>, show: (id: string, file: any) => Promise<string>, catalog: () => Catalog | null, ready: (actions: Actions) => void }} Host  open: the picked room's file; show: '' shown, or why not; ready: the menu's actions, once */

const { types: TYPES, tags: TAGS, fronts: FRONTS, sides: SIDES, hingeSides: HINGE_SIDES } = VOCABULARY;
const TAG_NAMES = Object.keys(TAGS);
/** a key in words: endPanel → end panel @param {string} k */
export const words = k => k.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

/* ================= rows and the file ================= */

const blank = (/** @type {any[]} */ ...v) => v.every(x => String(x ?? '').trim() === '');
const number = (/** @type {any} */ v) => { const s = String(v ?? '').trim(); return s === '' ? NaN : Number(s); };   // an empty cell is not 0
const text = (/** @type {any} */ v) => (v === undefined || v === null ? '' : String(v));
let nextId = 1;
/** @type {Record<string, (x?: any, y?: any) => Row>} a table's row, from the file's entry */
const ROW = {
  groups: (g = {}) => ({ id: nextId++, group: text(g.group), name: text(g.name), offset: text(g.carcass?.offset), depth: text(g.carcass?.depth) }),
  columns: (group = '', width = '') => ({ id: nextId++, group: text(group), width: text(width) }),
  components: (c = {}) => {
    const gaps = c.gaps || {};
    return { id: nextId++, group: text(c.group), column: text(c.column), span: text(c.span), type: text(c.type), tags: parseTags(c.tags).tags.concat(parseTags(c.tags).unknown).join(' '),
      carcass: text(c.carcass), height: text(c.height), handle: text(c.handle), hinge: text(c.hinge),
      gapLeft: text(gaps.left), gapRight: text(gaps.right), gapTop: text(gaps.top), gapBottom: text(gaps.bottom), note: text(c.note) };
  },
  notes: (n = {}) => ({ id: nextId++, name: text(n.name), description: text(n.description), details: text(n.details) })
};
/** @type {Record<string, (r: Row) => boolean>} an empty row: left out of the file */
export const EMPTY = {
  groups: r => blank(r.group, r.name, r.offset, r.depth), columns: r => blank(r.group, r.width),
  components: r => blank(r.group, r.column, r.span, r.type, r.height), notes: r => blank(r.name, r.description, r.details)
};

/**
 * A cabinets file as the tables' rows.
 * @param {any} file @returns {Rows}
 */
export function rowsOf(file) {
  return {
    groups: (file.groups || []).map((/** @type {any} */ g) => ROW.groups(g)),
    columns: (file.groups || []).flatMap((/** @type {any} */ g) => (g.columns || []).map((/** @type {number} */ w) => ROW.columns(g.group, w))),
    components: (file.components || []).map((/** @type {any} */ c) => ROW.components(c)),
    notes: (file.notes || []).map((/** @type {any} */ n) => ROW.notes(n))
  };
}

/** a component row as the file's entry, its fields in the files' order, empty ones left out; gaps on a front only @param {Row} r */
function componentOf(r) {
  /** @type {Record<string, any>} */
  const c = { group: number(r.group), column: number(r.column), span: number(r.span), type: r.type };
  const tags = parseTags(r.tags), all = [...tags.tags, ...tags.unknown];
  if (all.length) c.tags = all;
  if (r.carcass.trim()) c.carcass = r.carcass.trim();
  c.height = number(r.height);
  if (r.handle) c.handle = r.handle;
  if (r.hinge) c.hinge = r.hinge;
  const gaps = [r.gapLeft, r.gapRight, r.gapTop, r.gapBottom];
  if (FRONTS.includes(r.type) && !blank(...gaps)) c.gaps = { left: number(gaps[0]), right: number(gaps[1]), top: number(gaps[2]), bottom: number(gaps[3]) };
  if (r.note.trim()) c.note = r.note.trim();
  return c;
}

/**
 * The tables as a cabinets file: the base's format, version, materials and settings kept; a row that cannot be read is left
 * out and flagged (empty, invalid), what is wrong said.
 * @param {any} base  the file as read @param {Rows} rows
 * @returns {{ file: any, flags: Flags, warnings: string[], rowOf: number[] }}  rowOf: a component of the file, its row
 */
export function fileOf(base, rows) {
  /** @type {Flags} */ const flags = { groups: [], columns: [], components: [] };
  /** @type {string[]} */ const warnings = [];
  const whole = (/** @type {number} */ n, /** @type {number} */ min) => Number.isInteger(n) && n >= min;
  /** @type {any[]} */ const groups = [];
  rows.groups.forEach((r, i) => {
    flags.groups[i] = '';
    if (EMPTY.groups(r)) { flags.groups[i] = 'empty'; return; }
    const group = number(r.group), offset = blank(r.offset) ? null : number(r.offset), depth = blank(r.depth) ? null : number(r.depth);
    if (!whole(group, 1) || (offset !== null && !Number.isInteger(offset)) || (depth !== null && !whole(depth, 1)) || groups.some(g => g.group === group)) {
      flags.groups[i] = 'invalid'; warnings.push(`Groups, row ${i + 1}: the group a whole number ≥ 1 (each once); the offset empty or whole mm, the depth empty or whole mm ≥ 1.`); return;
    }
    const carcass = { ...(depth !== null ? { depth } : {}), ...(offset !== null ? { offset } : {}) };
    groups.push({ group, name: r.name.trim(), ...(Object.keys(carcass).length ? { carcass } : {}), columns: [] });
  });
  rows.columns.forEach((r, i) => {
    flags.columns[i] = '';
    if (EMPTY.columns(r)) { flags.columns[i] = 'empty'; return; }
    const group = number(r.group), width = number(r.width), g = groups.find(x => x.group === group);
    if (!g || !whole(width, 0)) { flags.columns[i] = 'invalid'; warnings.push(`Columns, row ${i + 1}: a group of the table Groups, the width whole mm ≥ 0.`); return; }
    g.columns.push(width);
  });
  /** @type {any[]} */ const components = [];
  /** @type {number[]} */ const rowOf = [];
  rows.components.forEach((r, i) => {
    flags.components[i] = '';
    if (EMPTY.components(r)) { flags.components[i] = 'empty'; return; }
    const places = [r.group, r.column, r.span].map(number), gaps = [r.gapLeft, r.gapRight, r.gapTop, r.gapBottom];
    if (!places.every(n => whole(n, 1)) || !whole(number(r.height), 0) || !(blank(...gaps) || gaps.every(g => whole(number(g), 0)))) {
      flags.components[i] = 'invalid'; warnings.push(`Components, row ${i + 1}: group, column and span whole numbers ≥ 1, the height whole mm, the gaps empty or all four whole mm.`); return;
    }
    components.push(componentOf(r)); rowOf.push(i);
  });
  const notes = rows.notes.filter(n => !EMPTY.notes(n)).map(n => ({ name: n.name, description: n.description, details: n.details }));
  const file = { format: base.format, version: base.version, materials: base.materials, settings: base.settings, groups, components, ...(notes.length || base.notes ? { notes } : {}) };
  return { file, flags, warnings, rowOf };
}

/**
 * The tables → the file → the cabinets → the drawing, and what is wrong: the tables', the cabinets' (a component the
 * cabinets skip: its row flagged).
 * @param {any} base @param {Rows} rows @param {Catalog} catalog @returns {Design}
 */
export function designOf(base, rows, catalog) {
  const t = fileOf(base, rows);
  let warnings = t.warnings.slice(), svg = '';
  try {
    const built = cabinetsOf(t.file, catalog);
    for (const p of built.problems) if (p.skipped && p.index !== null) t.flags.components[t.rowOf[p.index]] = 'invalid';
    warnings = warnings.concat(built.problems.map(p => p.text));
    svg = elevationOf(built, t.file, catalog);
  } catch (e) { warnings.push(e instanceof Error ? e.message : String(e)); }
  return { file: t.file, flags: t.flags, warnings, svg };
}

/* ================= the drawing: the groups side by side, each part in its material's colour ================= */

const DRAW = { groupGap: 100, margin: 40, line: '#5f6a66', empty: '#e3e6e4', handle: '#c4c9cf',
  appliance: { glass: '#1c1f24', panel: '#0d0f12', edge: '#000000', window: '#2b313a', knob: '#a1a7b0', bar: '#c4c9cf', display: '#06080a', text: '#7dd3fc' },
  handleSize: { thickness: 16, edgeOffset: 20, minSpan: 30, maxSpan: 80, maxSpanVertical: 120, endClearance: 80 } };
/** @typedef {{ x: number, width: number, height: number, color: string, rail: number, handle: string }} Shown */
const esc = (/** @type {string} */ t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const box = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ fill) => `<rect fill="${fill}" stroke="${DRAW.line}" stroke-width="2" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
/** a front: its outline, a shaker front's panel in from every edge by its rail @param {Shown} s @param {number} y */
function front(s, y) {
  const r = s.rail, outer = box(s.x, y, s.width, s.height, s.color);
  return !r || s.width <= r * 2 || s.height <= r * 2 ? outer : outer + box(s.x + r, y + r, s.width - r * 2, s.height - r * 2, s.color);
}
/** @param {Shown} s @param {number} y */
function handle(s, y) {
  const { thickness: t, edgeOffset: e, minSpan, maxSpan, maxSpanVertical, endClearance } = DRAW.handleSize;
  const along = Math.min(maxSpan, Math.max(minSpan, s.width - endClearance)), up = Math.min(maxSpanVertical, Math.max(minSpan, s.height - endClearance));
  /** @type {Record<string, number[]>} */
  const at = { top: [s.x + (s.width - along) / 2, y + e, along, t], bottom: [s.x + (s.width - along) / 2, y + s.height - e - t, along, t],
    left: [s.x + e, y + (s.height - up) / 2, t, up], right: [s.x + s.width - e - t, y + (s.height - up) / 2, t, up] };
  const b = at[s.handle];
  return b ? `<rect fill="${DRAW.handle}" stroke="${DRAW.line}" stroke-width="1.5" x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="3"/>` : '';
}
const K = DRAW.appliance;
/** an oven: black glass, a control strip with a display and two knobs, a bar handle, a tinted door @param {Shown} s @param {number} y */
function oven(s, y) {
  const { x, width: w, height: h } = s, p = Math.min(95, h * 0.17), kr = Math.min(17, p * 0.25), hy = y + p + 28;
  return `<rect fill="${K.glass}" stroke="${K.edge}" stroke-width="2" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/><rect fill="${K.panel}" x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${p - 8}" rx="2"/>`
    + `<circle cx="${x + w * 0.16}" cy="${y + p / 2}" r="${kr}" fill="${K.knob}" stroke="${K.edge}" stroke-width="1.5"/><circle cx="${x + w * 0.84}" cy="${y + p / 2}" r="${kr}" fill="${K.knob}" stroke="${K.edge}" stroke-width="1.5"/>`
    + `<rect fill="${K.display}" x="${x + w / 2 - 70}" y="${y + p / 2 - 14}" width="140" height="28" rx="3"/><text x="${x + w / 2}" y="${y + p / 2 + 7}" fill="${K.text}" font-family="monospace" font-size="20" text-anchor="middle">12:00</text>`
    + `<rect fill="${K.bar}" stroke="${K.edge}" stroke-width="1" x="${x + w * 0.1}" y="${hy}" width="${w * 0.8}" height="16" rx="8"/><rect fill="${K.window}" stroke="${K.edge}" stroke-width="1" x="${x + 70}" y="${hy + 50}" width="${w - 140}" height="${Math.max(0, y + h - hy - 100)}" rx="10"/>`;
}
/** a microwave: black glass, a window on the left, a control column on the right @param {Shown} s @param {number} y */
function microwave(s, y) {
  const { x, width: w, height: h } = s, pw = Math.min(150, w * 0.25), px = x + w - pw;
  return `<rect fill="${K.glass}" stroke="${K.edge}" stroke-width="2" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/><rect fill="${K.window}" stroke="${K.edge}" stroke-width="1" x="${x + 40}" y="${y + 45}" width="${Math.max(0, w - pw - 80)}" height="${Math.max(0, h - 90)}" rx="8"/>`
    + `<line x1="${px}" y1="${y + 10}" x2="${px}" y2="${y + h - 10}" stroke="${K.edge}" stroke-width="1.5"/><rect fill="${K.display}" x="${px + 18}" y="${y + 40}" width="${pw - 36}" height="34" rx="3"/>`
    + `<text x="${px + pw / 2}" y="${y + 64}" fill="${K.text}" font-family="monospace" font-size="20" text-anchor="middle">0:30</text>`
    + [0, 1, 2].map(i => `<circle cx="${px + pw / 2}" cy="${y + 120 + i * 55}" r="12" fill="none" stroke="${K.knob}" stroke-width="2"/>`).join('')
    + `<rect fill="none" stroke="${K.knob}" stroke-width="2" x="${px + pw / 2 - 28}" y="${y + h - 60}" width="56" height="26" rx="4"/>`;
}
/** @type {Record<string, (s: Shown, y: number) => string>} */
const SHAPE = { cabinet: (s, y) => front(s, y) + handle(s, y), drawer: (s, y) => front(s, y) + handle(s, y), oven, microwave };

/**
 * The fronts of built cabinets, the groups side by side: each part in its material's colour (an open module its carcass's),
 * a front with its rail and handle, an oven and a microwave as they look; each part's facts in its data-* (describe).
 * @param {import('../room/cabinets.js').Cabinets} built @param {any} file @param {Catalog} catalog @returns {string}  an SVG; '' nothing to draw
 */
export function elevationOf(built, file, catalog) {
  const groups = built.layout.filter(g => g.length > 0), at = new Map();
  let x = 0;
  for (const g of groups) { at.set(g, x); x += g.length + DRAW.groupGap; }
  const height = Math.max(0, ...groups.flatMap(g => g.items.map(i => i.h1)));
  if (!groups.length || height <= 0) return '';
  /** @param {string} use */
  const product = use => { try { return file.materials?.[use] ? /** @type {any} */ (catalog.product(file.materials[use])) : null; } catch { return null; } };
  const rail = product('cabinet')?.frameWidth || 0, m = DRAW.margin;
  const items = groups.flatMap(g => g.items.map(i => {
    const width = i.x1 - i.x0, h = i.h1 - i.h0, f = built.fronts.find(q => q.item === i);
    const own = i.tags.includes('open') ? product('carcass') : product(i.type);
    const s = { x: i.x0 + at.get(g), width, height: h, handle: i.handle, rail, color: own?.color || DRAW.empty };
    const data = { g: i.group, c: i.column, s: i.span, type: i.type, tags: i.tags.join(' '), k: i.carcass, w: width, h, fw: f ? f.width : '', fh: f ? f.height : '',
      gaps: f && i.gaps ? [i.gaps.left, i.gaps.right, i.gaps.top, i.gaps.bottom].join(':') : '', note: i.note };
    return `<g class="item" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ')}>${(SHAPE[i.type] || ((s, y) => box(s.x, y, s.width, s.height, s.color)))(s, height - i.h1)}</g>`;
  })).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${x - DRAW.groupGap + 2 * m} ${height + 2 * m}" role="img" aria-label="The fronts">${items}</svg>`;
}

/**
 * A part of the drawing in words: place · carcass · type and tags · its module · its front · its gaps left:right:top:bottom · note.
 * @param {Record<string, string | undefined>} d  its data-*
 */
export function describe(d) {
  const parts = [placeLabel(Number(d.g), Number(d.c), Number(d.s)), d.k, [d.type || '', ...(d.tags ? d.tags.split(' ') : [])].map(words).join(', '), `${d.w} × ${d.h}`];
  if (d.fw) parts.push(`front ${d.fw} × ${d.fh}`);
  if (d.gaps) parts.push(`gaps ${d.gaps}`);
  parts.push(d.note);
  return parts.filter(Boolean).join(' · ');
}

/* ================= the file as text, as the files are written ================= */

/** a value on one line: ", " and ": " between @param {any} v @returns {string} */
const line = v => Array.isArray(v) ? `[${v.map(line).join(', ')}]`
  : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${line(x)}`).join(', ')}}` : JSON.stringify(v);
/**
 * A cabinets file as its text: a field a line; settings, groups, components and notes an entry a line.
 * @param {any} file @returns {string}
 */
export function cabinetsText(file) {
  const out = Object.entries(file).map(([k, v]) => {
    if (k === 'settings') return ` "settings": {\n${Object.entries(v).map(([s, x]) => `  ${JSON.stringify(s)}: ${line(x)}`).join(',\n')}\n }`;
    if (Array.isArray(v) && ['groups', 'components', 'notes'].includes(k)) return ` ${JSON.stringify(k)}: [\n${v.map(x => '  ' + line(x)).join(',\n')}\n ]`;
    return ` ${JSON.stringify(k)}: ${line(v)}`;
  });
  return `{\n${out.join(',\n')}\n}\n`;
}

/**
 * The materials of a file for its table: each use's product, its size, colour, lacquer; the thickest first.
 * @param {any} file @param {Catalog} catalog
 * @returns {{ use: string, key: string, name: string, size: string, color: string, lacquered: boolean }[]}
 */
export function materialsOf(file, catalog) {
  return Object.entries(file.materials || {}).map(([use, key]) => {
    let p = /** @type {any} */ ({});
    try { p = catalog.product(String(key)); } catch { /* not in the library: the cabinets say so */ }
    return { use, key: String(key), name: p.name || String(key), size: [p.length, p.width ?? p.depth, p.thickness].map(v => v ?? '?').join(' × '), color: p.color || '', lacquered: !!p.lacquered, thickness: p.thickness || 0 };
  }).sort((a, b) => b.thickness - a.thickness).map(({ thickness, ...m }) => m);
}

/* ================= the screen ================= */

/* the tables' columns: fix (characters), share (of the room left; min, max characters) */
const COLS = {
  materials: [{ share: 3, min: 18, max: 44 }, { fix: 17 }, { fix: 6 }, { fix: 7 }, { share: 2, min: 11 }],
  groups: [{ fix: 5 }, { share: 1, min: 9 }, { fix: 6 }, { fix: 5 }, { fix: 2 }],
  columns: [{ fix: 5 }, { fix: 6 }, { fix: 3 }],
  components: [{ fix: 5 }, { fix: 4 }, { fix: 4 }, { share: 2, min: 9 }, { share: 2, min: 8 }, { fix: 7 }, { fix: 6 }, { fix: 7 }, { fix: 7 }, { fix: 5 }, { fix: 5 }, { fix: 5 }, { fix: 5 }, { share: 3, min: 7 }, { fix: 3 }],
  notes: [{ share: 1, min: 10, max: 22 }, { share: 2 }, { share: 3 }, { fix: 3 }]
};
const del = (/** @type {string} */ list) => `<button type="button" class="del" title="Delete the row" aria-label="Delete the row" @click="${list}.splice(i, 1)"></button>`;
const add = (/** @type {string} */ list) => `<button type="button" class="add" title="Insert a row below (a copy of this one)" @click="insert('${list}', i)">+</button>`;
const num = (/** @type {string} */ field, /** @type {number | null} */ min = 0, placeholder = '') => `<td class="n"><input type="number"${min === null ? '' : ` min="${min}"`} step="1"${placeholder ? ` placeholder="${placeholder}"` : ''} x-model="r.${field}"></td>`;
const pick = (/** @type {string} */ mode, /** @type {string} */ label, /** @type {string} */ title) => `<button type="button" class="pick" title="${title}" @click="openPicker(r, $event, '${mode}')" x-text="${label}"></button>`;
part('cabinet', `<div id="design" aria-label="Cabinet" x-show="mode === 'cabinets'" x-cloak x-data="cabinetDesign(cabinetHost)" x-effect="mode === 'cabinets' && room && edit(room.id)">
  <p class="status" :class="{ error: status.error }" x-show="status.text" x-text="status.text"></p>
  <div class="cols">
    <div><div class="sheetwrap"><table class="sheet edit" x-ref="materials"><tr class="title"><td colspan="5">Materials</td></tr>
      <tr class="head"><td>Name</td><td title="As bought: length × width × thickness (mm); ? where the library does not give it">Size</td><td>Colour</td><td title="Lacquered (satin)">Lacquer</td><td title="Where it is used: the file's materials">Used for</td></tr>
      <template x-for="m in materials" :key="m.use"><tr><td x-text="m.name" :title="m.key"></td><td class="n" x-text="m.size"></td>
        <td class="c"><i class="swatch" :style="'background:' + m.color" :title="m.color"></i></td><td class="c" x-text="m.lacquered ? '✓' : ''"></td><td x-text="words(m.use)"></td></tr></template>
    </table></div></div>
    <div>
      <div class="sheetwrap"><table class="sheet edit" x-ref="groups"><tr class="title"><td colspan="5">Groups</td></tr>
        <tr class="head"><td>Group</td><td>Name</td><td title="The carcasses' backs from the wall (empty: settings.carcass.offset); an island: from its worktop's back">Offset</td><td title="The carcasses' depth in this group (empty: settings.carcass.depth)">Depth</td><td></td></tr>
        <template x-for="(r, i) in groups" :key="r.id"><tr data-row :class="design.flags.groups[i]">
          ${num('group', 1)}<td><input type="text" spellcheck="false" x-model="r.name"></td>${num('offset', null, '—')}${num('depth', 1, '—')}<td class="actions">${del('groups')}</td></tr></template>
      </table></div>
      <div class="sheetwrap tall" @scroll="picker.row = null"><table class="sheet edit" x-ref="columns"><tr class="title"><td colspan="3">Columns</td></tr>
        <tr class="head"><td>Group</td><td>Width</td><td></td></tr>
        <template x-for="(r, i) in columns" :key="r.id"><tr data-row :class="design.flags.columns[i]">${num('group', 1)}${num('width')}<td class="actions">${add('columns')}${del('columns')}</td></tr></template>
      </table></div>
    </div>
    <div class="wide"><div class="sheetwrap tall" @scroll="picker.row = null"><table class="sheet edit" x-ref="components"><tr class="title"><td colspan="15">Components</td></tr>
      <tr class="head"><td>Group</td><td>Col.</td><td>Span</td><td title="What it is: it decides what is built">Type</td><td title="More about it; the list depends on the type">Tags</td><td title="The carcass's name: the components with the same name make one carcass (empty: none)">Carcass</td><td>Height</td><td title="Where the handle sits on the front">Handle</td><td title="The door's hinges' side">Hinges</td><td title="The front's gap on the left (mm)">Gap L</td><td title="On the right">Gap R</td><td title="At the top">Gap T</td><td title="At the bottom">Gap B</td><td>Note</td><td></td></tr>
      <template x-for="(r, i) in components" :key="r.id"><tr data-row :class="design.flags.components[i]">
        ${num('group', 1)}${num('column', 1)}${num('span', 1)}
        <td>${pick('type', "r.type ? words(r.type) : '—'", 'Pick the type')}</td>
        <td><template x-if="tagsOf(r.type).length || r.tags">${pick('tags', "r.tags ? r.tags.split(' ').map(words).join(', ') : ''", 'Add or remove tags')}</template></td>
        <td><input type="text" spellcheck="false" placeholder="—" x-model="r.carcass"></td>${num('height')}
        <td><template x-if="isFront(r)">${pick('handle', "r.handle || ''", 'Where the handle sits')}</template></td>
        <td><template x-if="isFront(r)">${pick('hinge', "r.hinge || ''", "The hinges' side")}</template></td>
        ${num('gapLeft')}${num('gapRight')}${num('gapTop')}${num('gapBottom')}<td><input type="text" x-model="r.note"></td>
        <td class="actions">${add('components')}${del('components')}</td></tr></template>
    </table></div></div>
  </div>
  <div class="sheetwrap drawing" x-ref="drawing" @mousemove="hover($event)" @mouseleave="tip.show = false"><div class="title">Drawing</div>
    <div x-html="design.svg || '<p class=&quot;note&quot;>Nothing to draw yet: groups, columns and components in the tables above.</p>'"></div>
    <div id="tip" x-show="tip.show" x-cloak :style="'left:' + tip.x + 'px; top:' + tip.y + 'px'" x-text="tip.text"></div></div>
  <div class="sheetwrap"><table class="sheet edit" x-ref="notes"><tr class="title"><td colspan="4">Notes</td></tr>
    <tr class="head"><td>Name</td><td>Description</td><td>Details</td><td></td></tr>
    <template x-for="(r, i) in notes" :key="r.id"><tr data-row :class="EMPTY.notes(r) ? 'empty' : ''">
      <td><textarea rows="1" x-model="r.name"></textarea></td><td><textarea rows="1" x-model="r.description"></textarea></td><td><textarea rows="1" x-model="r.details"></textarea></td>
      <td class="actions">${add('notes')}${del('notes')}</td></tr></template>
  </table></div>
  <div class="issues" x-show="design.warnings.length" x-cloak><b x-text="design.warnings.length + (design.warnings.length === 1 ? ' problem' : ' problems') + ' in the data'"></b>
    <ul><template x-for="(w, k) in design.warnings" :key="k"><li x-text="w"></li></template></ul></div>
  <div class="picker" :class="{ one: picker.mode !== 'type' }" x-show="picker.row" x-cloak :style="'left:' + picker.x + 'px; top:' + picker.y + 'px'"
       @click.outside="if (!$event.target.closest('.pick')) picker.row = null" @keydown.escape.window="picker.row = null">
    <div class="title" x-text="picker.mode"></div>
    <template x-for="o in pickerOptions" :key="o.key"><label><input :type="o.many ? 'checkbox' : 'radio'" name="pick" :checked="o.on" @change="o.pick()"> <span x-text="o.name"></span></label></template>
  </div>
</div>`);

/** @type {Map<string, any>} a room's file as its tables left it, while the page is open */
const DRAFTS = new Map();
/** @type {Record<string, string[]>} a picker's sides: none, then the sides */
const PICK_SIDES = { handle: ['', ...SIDES], hinge: ['', ...HINGE_SIDES] };

component('cabinetDesign', (/** @type {Host} */ host) => ({
  words, EMPTY,
  /** @type {Opened | null} */ opened: null,
  /** @type {any} */ base: null,
  /** @type {ReturnType<typeof materialsOf>} */ materials: [],
  /** @type {Row[]} */ groups: [], /** @type {Row[]} */ columns: [], /** @type {Row[]} */ components: [], /** @type {Row[]} */ notes: [],
  /** @type {Design} */ design: { file: null, flags: { groups: [], columns: [], components: [] }, warnings: [], svg: '' },
  picker: { row: /** @type {Row | null} */ (null), mode: 'type', x: 0, y: 0 },
  tip: { show: false, x: 0, y: 0, text: '' },
  status: { text: '', error: false },
  watching: false, fitted: false, timer: 0,
  /** the room's file into the tables (its draft, if left one), once the watchers and the drawing @this {any} @param {string} id */
  async edit(id) {
    if (this.opened?.id === id || this.loading === id) return;
    this.loading = id;
    const R = await host.open();
    this.loading = '';
    if (!R || R.id !== id) return;
    if (this.opened && this.design.file) DRAFTS.set(this.opened.id, this.design.file);
    this.opened = R;
    this.setFile(DRAFTS.get(id) || R.file);
    this.say(DRAFTS.has(id) ? 'The tables as you left them; Back to the file reads the repo\'s.' : '');
    if (!this.watching) {
      this.watching = true;
      host.ready({ exportFile: () => this.exportFile(), showIn3d: () => this.showIn3d(), back: () => this.back() });
      for (const k of ['groups', 'columns', 'components', 'notes']) this.$watch(k, () => this.keepEmpty(k));
      this.$watch(() => [this.groups, this.columns, this.components, this.notes].map(l => JSON.stringify(l)).join(), () => this.redraw());
    }
    this.redraw();
    if (!this.fitted) this.$nextTick(() => { this.fitted = true; for (const [k, cols] of Object.entries(COLS)) { const t = this.$refs[k]; if (t) setColumns(t, cols, t.parentElement.clientWidth); } });
  },
  loading: '',
  /** @this {any} */
  redraw() { const catalog = host.catalog(); if (this.base && catalog) this.design = designOf(this.base, { groups: this.groups, columns: this.columns, components: this.components, notes: this.notes }, catalog); },
  /** @this {any} @param {any} f */
  setFile(f) {
    this.base = f;
    const catalog = host.catalog();
    this.materials = catalog ? materialsOf(f, catalog) : [];
    Object.assign(this, rowsOf(f));
    for (const k of ['groups', 'columns', 'components', 'notes']) this.keepEmpty(k);
  },
  /** an empty row last, one only @this {any} @param {string} k */
  keepEmpty(k) {
    const list = this[k], empty = EMPTY[k];
    if (!list.length || !empty(list[list.length - 1])) list.push(ROW[k]());
    while (list.length > 1 && empty(list[list.length - 1]) && empty(list[list.length - 2])) list.pop();
  },
  /** a new row below: a copy (a component without its note), an empty note @this {any} @param {string} k @param {number} i */
  insert(k, i) {
    const r = this[k][i];
    this[k].splice(i + 1, 0, k === 'notes' ? ROW.notes() : { ...r, id: nextId++, ...(k === 'components' ? { note: '' } : {}) });
  },
  /** @param {Row} r */
  isFront: r => FRONTS.includes(r.type),
  /** @param {string} type */
  tagsOf: type => TAG_NAMES.filter(t => TAGS[t].includes(type)),
  /** the tags in the vocabulary's order, so the file stays stable; unknown ones at the end @param {Row} r @param {string[]} tags */
  writeTags(r, tags) { r.tags = [...TAG_NAMES.filter(t => tags.includes(t)), ...parseTags(r.tags).unknown].join(' '); },
  /** a new type keeps the tags it takes; a handle, hinges and gaps are a front's @this {any} @param {Row} r @param {string} type */
  setType(r, type) {
    r.type = type;
    this.writeTags(r, parseTags(r.tags).tags.filter(t => TAGS[t].includes(type)));
    if (!FRONTS.includes(type)) Object.assign(r, { handle: '', hinge: '', gapLeft: '', gapRight: '', gapTop: '', gapBottom: '' });
  },
  get pickerOptions() {
    const self = /** @type {any} */ (this), { row: r, mode } = self.picker;
    if (!r) return [];
    if (mode === 'type') return TYPES.map(t => ({ key: t, name: words(t), on: r.type === t, pick: () => { self.setType(r, t); self.picker.row = null; } }));
    if (mode === 'tags') {
      const on = parseTags(r.tags).tags;
      return self.tagsOf(r.type).map((/** @type {string} */ t) => ({ key: t, name: words(t), many: true, on: on.includes(t), pick: () => self.writeTags(r, on.includes(t) ? on.filter(x => x !== t) : [...on, t]) }));
    }
    return PICK_SIDES[mode].map(s => ({ key: s || 'none', name: s || 'none', on: (r[mode] || '') === s, pick: () => { r[mode] = s; self.picker.row = null; } }));
  },
  /** the picker below its cell, or above it when there is no room @this {any} @param {Row} row @param {MouseEvent} event @param {string} mode */
  openPicker(row, event, mode) {
    if (this.picker.row === row && this.picker.mode === mode) { this.picker.row = null; return; }
    const b = /** @type {HTMLElement} */ (event.currentTarget).getBoundingClientRect(), h = { type: 220, tags: 40 + 30 * this.tagsOf(row.type).length, handle: 190, hinge: 120 }[/** @type {'type'} */ (mode)];
    this.picker = { row, mode, x: Math.min(b.left, innerWidth - 260), y: b.bottom + h < innerHeight ? b.bottom + 2 : Math.max(4, b.top - h - 2) };
  },
  /** @this {any} @param {MouseEvent} e */
  hover(e) {
    const g = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('.item'));
    if (!g) { this.tip.show = false; return; }
    const r = this.$refs.drawing.getBoundingClientRect();
    this.tip = { show: true, x: e.clientX - r.left + 15, y: e.clientY - r.top - 35, text: describe({ ...g.dataset }) };
  },
  /** @this {any} @param {string} text @param {boolean} [error] */
  say(text, error = false) {
    clearTimeout(this.timer);
    this.status = { text, error };
    if (text && !error) this.timer = setTimeout(() => { this.status = { text: '', error: false }; }, 5000);
  },
  /** @this {any} */
  exportFile() {
    if (!this.opened || !this.design.file) { this.say('Nothing to export.', true); return; }
    const name = this.opened.id + '.cabinets.json', n = this.design.warnings.length;
    download(cabinetsText(this.design.file), 'application/json', name);
    this.say(`Downloaded ${name}${n ? ` with ${n} ${n === 1 ? 'problem' : 'problems'} in the data` : ''}: put it in room/ with git.`, n > 0);
  },
  /** @this {any} */
  async showIn3d() {
    if (!this.opened || !this.design.file) return;
    const why = await host.show(this.opened.id, this.design.file), n = this.design.warnings.length;
    if (why) this.say(why, true);
    else this.say(`Shown in 3D until the page is loaded again${n ? ` (${n} ${n === 1 ? 'problem' : 'problems'} in the data)` : ''}; Export downloads the file.`, n > 0);
  },
  /** @this {any} */
  back() { if (!this.opened) return; DRAFTS.delete(this.opened.id); this.setFile(this.opened.file); this.say('The file as the repo has it.'); }
}));
