// ts/src/core/ui.ts: core/ui, implemented. Its contract: api/core/ui.d.ts.
//
// In sections: words and numbers; the state kept; the screen; light or dark, the panel, the
// pieces put in; the layers; the sun; column widths; the pieces; a file saved; the module.

import type * as Alpinejs from 'alpinejs';
import type {
  ColumnRoom, Kept, Layer, LayerBlock, LayerRow, LayerTree, MenuItem, PageSpec, PageState,
  Screen, Sun, SunSpec, Ui
} from '../../api/core/ui.js';

/** Alpine.js, from its CDN: the page's global */
declare const Alpine: Alpinejs.Alpine;

/* ================= WORDS AND NUMBERS ================= */

const words = (key: string): string => key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
const fmt = (value: number, digits: number): string => value.toLocaleString('en-GB',
  { minimumFractionDigits: digits, maximumFractionDigits: digits });

/* ================= THE STATE KEPT ================= */

/** a state kept in the browser: a stored state not of its type dropped for a fresh one */
function store<State>(key: string, fresh: () => State, valid: (value: unknown) => value is State):
  Kept<State> {
  let stored: unknown;
  try {
    stored = JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    stored = undefined;
  }
  const state = valid(stored) ? stored : fresh();
  const save = (): void => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* private mode: nothing kept */
    }
  };
  return { state, save };
}

/** a state kept and reactive: every change saved */
function kept<State>(key: string, fresh: () => State, valid: (value: unknown) => value is State):
  State {
  const { state, save } = store(key, fresh, valid);
  const reactive = Alpine.reactive(state);
  Alpine.effect(() => {
    JSON.stringify(reactive);
    save();
  });
  return reactive;
}

const isRecord = (value: unknown): value is { readonly [key: string]: unknown } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/* ================= THE SCREEN ================= */

/** the Alpine parts a piece names, by name; a file adds its own with component() */
const COMPONENTS = new Map<string, (...args: never[]) => object>();
function component(name: string, make: (...args: never[]) => object): void {
  COMPONENTS.set(name, make);
}

function page<State extends PageState, Own extends PageSpec<State>>(name: string,
  spec: Own & ThisType<Screen<State> & Own>): void {
  /* no page (a worker, a test): nothing to start */
  if (typeof document === 'undefined') return;
  start();
  document.addEventListener('alpine:init', () => {
    Alpine.data(name, () => screen(spec));
    for (const [each, make] of COMPONENTS) Alpine.data(each, make);
  });
}

/** the screen's fields, the spec's own joined to them (its getters stay getters) */
function screen<State extends PageState>(spec: PageSpec<State>): object {
  const own = Object.getOwnPropertyDescriptors(spec);
  for (const key of ['key', 'fresh', 'valid', 'modes', 'tabs']) delete own[key];
  const modes = spec.modes ?? [];
  const tabs = spec.tabs ?? {};
  const state: PageState = spec.key !== undefined && spec.fresh && spec.valid
    ? kept(spec.key, spec.fresh, spec.valid) : { layers: {}, open: {} };
  const part = {
    ready: false, loading: 'Loading…', title: '', subtitle: '',
    nav: { links: [], groups: [] }, navOpen: undefined, modes, modeNames: {}, tabNames: {},
    float: undefined, sun: undefined, layerBlocks: [], state,
    modeOff: (): boolean => false, tabOff: (): boolean => false,
    get mode(): string | undefined {
      return this.state.mode;
    },
    get tabs(): readonly string[] {
      return this.mode === undefined ? [] : tabs[this.mode] ?? [];
    },
    get tab(): string | undefined {
      const all = this.tabs;
      return this.state.tab !== undefined && all.includes(this.state.tab) ? this.state.tab : all[0];
    },
    get menu(): readonly (readonly MenuItem[])[] {
      const menus = this.ready && spec.menus ? spec.menus.call(this) : {};
      return (this.mode === undefined ? [] : menus[this.mode] ?? []).filter(group =>
        group.length > 0);
    },
    pick(mode: string): void {
      if (mode === this.mode || !modes.includes(mode) || this.modeOff(mode)) return;
      this.state.mode = mode;
      if (mode !== '3d' && this.float === 'sun') this.float = undefined;
      spec.onMode?.call(this, mode);
    },
    pickTab(tab: string): void {
      if (!this.tabOff(tab)) this.state.tab = tab;
    },
    toggle(float: 'sun' | 'help'): void {
      this.float = this.float === float ? undefined : float;
    },
    rows(block: LayerBlock): readonly LayerRow[] {
      return layerRows(block.tree, this.state.layers, this.state.open);
    },
    setLayer(key: string, on: boolean): void {
      this.state.layers[key] = on;
      spec.onLayers?.call(this);
    },
    openLayer(key: string): void {
      this.state.open[key] = !this.state.open[key];
    },
    async init(this: { $nextTick(): Promise<void>; loading: string; ready: boolean }):
      Promise<void> {
      /* the pieces are in */
      await this.$nextTick();
      try {
        await spec.load.call(this);
        this.loading = '';
        this.ready = true;
      } catch (error) {
        console.error(error);
        this.loading = `Error: ${error instanceof Error ? error.message : String(error)}`;
      }
    }
  } satisfies object & ThisType<Screen<State> & { float: 'sun' | 'help' | undefined }>;
  return Object.defineProperties(part, own);
}

/* ================= LIGHT OR DARK, THE PANEL, THE PIECES PUT IN ================= */

/* light or dark: the system's, until the viewer picks one with ◐; the panel shown or hidden with
   » and «: one choice for every page, applied before anything shows (nothing flashes) */
type Theme = { mode: 'light' | 'dark' | undefined };
type Panel = { open: boolean };
let THEME: Kept<Theme> | undefined;
let PANEL: Kept<Panel> | undefined;

function showScreen(): void {
  const root = document.documentElement;
  const mode = THEME?.state.mode;
  if (mode) root.dataset.theme = mode;
  else delete root.dataset.theme;
  root.toggleAttribute('data-panel-closed', !(PANEL?.state.open ?? true));
}

function start(): void {
  const theme = store<Theme>('cyprus-theme', () => ({ mode: undefined }), (value): value is Theme =>
    isRecord(value) && (value.mode === undefined || value.mode === 'light'
      || value.mode === 'dark'));
  const panel = store<Panel>('cyprus-panel', () => ({ open: true }), (value): value is Panel =>
    isRecord(value) && typeof value.open === 'boolean');
  THEME = theme;
  PANEL = panel;
  showScreen();
  document.addEventListener('alpine:init', () => {
    Alpine.store('screen', {
      open: panel.state.open,
      togglePanel(this: { open: boolean }): void {
        this.open = panel.state.open = !this.open;
        panel.save();
        showScreen();
      },
      toggleTheme(): void {
        const dark = theme.state.mode ? theme.state.mode === 'dark'
          : matchMedia('(prefers-color-scheme: dark)').matches;
        theme.state.mode = dark ? 'light' : 'dark';
        theme.save();
        showScreen();
      }
    });
    /* <template x-part="name">…</template>: the piece in its place, what the template holds put
       into its [data-slot] */
    Alpine.directive('part', (element, { expression }) => {
      if (!(element instanceof HTMLTemplateElement)) return;
      const made = document.createElement('template');
      made.innerHTML = PARTS.get(expression) ?? '';
      const slot = made.content.querySelector('[data-slot]');
      if (slot) {
        slot.removeAttribute('data-slot');
        slot.append(element.content.cloneNode(true));
      }
      const nodes = [...made.content.children];
      Alpine.mutateDom(() => {
        element.after(made.content);
        for (const node of nodes) if (node instanceof HTMLElement) Alpine.initTree(node);
      });
    });
  });
}

/* ================= THE LAYERS ================= */

/* in the panel a branch is closed until opened; a layer under a branch that is off is greyed;
   a branch on with a layer under it off shows a dash */
function layerRows(tree: LayerTree, on: { readonly [key: string]: boolean },
  open: { readonly [key: string]: boolean }): readonly LayerRow[] {
  const partly = (layer: Layer): boolean => typeof layer !== 'string'
    && Object.entries(layer.layers).some(([key, child]) => on[key] === false || partly(child));
  const rows = (branch: LayerTree, depth: number, off: boolean): readonly LayerRow[] =>
    Object.entries(branch).flatMap(([key, layer]) => {
      const isBranch = typeof layer !== 'string';
      const shown = on[key] !== false;
      const row: LayerRow = { key, name: isBranch ? layer.name : layer, depth, branch: isBranch,
        open: isBranch && open[key] === true, on: shown, partly: shown && partly(layer), off };
      return isBranch && row.open ? [row, ...rows(layer.layers, depth + 1, off || !shown)] : [row];
    });
  return rows(tree, 0, false);
}

/* ================= THE SUN =================
   ☀: a compass with the plan in the middle and the sun dragged round it; an arc beside it (its
   height); brightness; clouds; day or night. The page gives the sun's piece; the sun changed in
   place, change() after every move; mark: the rectangles picked out (the part shown). */

/* degrees, degrees, a factor, a share */
const SUN_RANGE = { azStep: 5, el: [8, 75], k: [0.3, 1.6, 0.05], clouds: [0, 1, 0.05] };
/* svg units: the compass's centre and radius; the arc's radius and top margin */
const SC = 80;
const SR = 64;
const SA = 120;
const STOP = 20;

const isSun = (value: unknown): value is Sun => isRecord(value)
  && [value.az, value.el, value.k, value.clouds].every(each => Number.isFinite(each));
const sunStore = (start: Sun): Kept<Sun> => store('cyprus-sun', () => ({ ...start }), isSun);

type SunKey = 'az' | 'el' | 'k' | 'clouds';
/** the sun's piece as Alpine runs it */
interface SunBox {
  readonly fmt: typeof fmt;
  readonly plan: string;
  az: number;
  el: number;
  k: number;
  clouds: number;
  night: boolean;
  readonly compass: readonly [number, number];
  readonly arc: readonly [number, number];
  set(key: SunKey | 'night', value: number | boolean): void;
  down(event: PointerEvent, what: 'az' | 'el'): void;
  move(event: PointerEvent): void;
  up(): void;
}
function sunBox({ rects, mark = [], sun, change }: SunSpec): SunBox {
  const raw = Alpine.raw(sun);
  const x1 = Math.min(...rects.map(q => q.x[0]));
  const x2 = Math.max(...rects.map(q => q.x[1]));
  const y1 = Math.min(...rects.map(q => q.y[0]));
  const y2 = Math.max(...rects.map(q => q.y[1]));
  const s = 0.62 * SR * 2 / Math.hypot(x2 - x1, y2 - y1);
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  /* the plan as a map: x to the right, y up the screen */
  const rect = (q: SunSpec['rects'][number]): string => `<rect x="${SC + (q.x[0] - cx) * s}"`
    + ` y="${SC - (q.y[1] - cy) * s}" width="${(q.x[1] - q.x[0]) * s}"`
    + ` height="${(q.y[1] - q.y[0]) * s}"/>`;
  let dragging: 'az' | 'el' | undefined;
  return {
    fmt, plan: `${rects.map(rect).join('')}<g class="mark">${mark.map(rect).join('')}</g>`,
    az: raw.az, el: raw.el, k: raw.k, clouds: raw.clouds, night: raw.night === true,
    /* az from +x toward +y */
    get compass(): readonly [number, number] {
      const a = this.az * Math.PI / 180;
      return [SC + SR * Math.cos(a), SC - SR * Math.sin(a)];
    },
    get arc(): readonly [number, number] {
      const e = this.el * Math.PI / 180;
      return [10 + SA * Math.cos(e), SA + STOP - SA * Math.sin(e)];
    },
    set(key: SunKey | 'night', value: number | boolean): void {
      if (key === 'night') {
        if (typeof value === 'boolean') this.night = raw.night = value;
      } else if (typeof value === 'number') {
        this[key] = raw[key] = value;
      }
      change();
    },
    /* a drag on an svg: the pointer in its own units */
    down(event: PointerEvent, what: 'az' | 'el'): void {
      if (event.currentTarget instanceof Element) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      dragging = what;
      this.move(event);
    },
    move(event: PointerEvent): void {
      const svg = event.currentTarget;
      if (dragging === undefined || !(svg instanceof SVGSVGElement)) return;
      const matrix = svg.getScreenCTM();
      if (matrix === null) return;
      const q = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      if (dragging === 'az') {
        const d = Math.atan2(SC - q.y, q.x - SC) * 180 / Math.PI;
        this.set('az', (Math.round(d / SUN_RANGE.azStep) * SUN_RANGE.azStep + 360) % 360);
      } else {
        const d = Math.atan2(SA + STOP - q.y, q.x - 10) * 180 / Math.PI;
        const [low = 8, high = 75] = SUN_RANGE.el;
        this.set('el', Math.min(high, Math.max(low, Math.round(d))));
      }
    },
    up(): void {
      dragging = undefined;
    }
  };
}

/* ================= COLUMN WIDTHS =================
   One per column, fix: n for numbers, codes and units (n characters, as wide as their longest
   value), or share: k, min, max for text (the room left, in proportion to k, from min to max
   characters; min 8). A fixed column is never narrower than the longest word of its header, and
   no column narrower than the fields and buttons in it. If the text columns reach their max,
   the table is narrower than its box; else it is as wide as its box, its last text column taking
   what is left; text columns that cannot get their min give up alike (in proportion, none under
   three characters); it scrolls only when even so the rest cannot fit. Fitted
   again by its caller whenever the box's width changes. */

let measure: CanvasRenderingContext2D | undefined;
function textWidth(text: string, font: string): number {
  measure ??= document.createElement('canvas').getContext('2d') ?? undefined;
  if (measure === undefined) return text.length * 8;
  if (measure.font !== font) measure.font = font;
  return measure.measureText(text).width;
}

function setColumns(table: HTMLTableElement, columns: readonly ColumnRoom[], room: number): void {
  if (columns.length === 0 || !(room > 0)) return;
  /* an item's cell */
  const cell = table.querySelector(
    'tbody td, tr:not(.title):not(.head):not(.cat):not(.sum):not(.grand) td') ?? table;
  const style = getComputedStyle(cell);
  const ch = parseFloat(style.fontSize) * 0.6;
  const pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 1;
  /* the header's longest word under each column */
  const headWord: number[] = columns.map(() => 0);
  const head = [...table.rows].find(row => row.cells.length > 1
    && (row.cells[0]?.tagName === 'TH' || /\bhead\b/.test(row.className)));
  if (head) {
    let at = 0;
    for (const each of head.cells) {
      if (each.colSpan === 1) {
        const hs = getComputedStyle(each);
        const up = hs.textTransform === 'uppercase';
        const spacing = parseFloat(hs.letterSpacing) || 0;
        const text = (each.textContent ?? '').trim();
        /* a header that does not wrap: whole */
        const all = (hs.whiteSpace === 'nowrap' ? [text] : text.split(/\s+/))
          .map(word => (up ? word.toUpperCase() : word));
        headWord[at] = Math.max(0, ...all.map(word => textWidth(word, hs.font)
          + spacing * word.length)) + parseFloat(hs.paddingLeft) + parseFloat(hs.paddingRight) + 2;
      }
      at += each.colSpan;
    }
  }
  /* the controls in each column: a column never narrower than they need */
  const controls: number[] = columns.map(() => 0);
  for (const row of table.rows) {
    let at = 0;
    for (const each of row.cells) {
      if (each.colSpan === 1) {
        const parts = [...each.querySelectorAll('input:not([type=hidden]), select, button')];
        if (parts.length) {
          /* side by side (a cell that does not wrap): the sum of their widths; else what each
             needs at least; a field counts with its min-width */
          const cs = getComputedStyle(each);
          const inLine = cs.whiteSpace === 'nowrap';
          const need = parts.reduce((sum, part) => {
            const ps = getComputedStyle(part);
            const margin = (parseFloat(ps.marginLeft) || 0) + (parseFloat(ps.marginRight) || 0);
            const width = part instanceof HTMLButtonElement ? part.offsetWidth
              : parseFloat(ps.minWidth) || 0;
            return inLine ? sum + width + margin
              : Math.max(sum, (parseFloat(ps.minWidth) || 0) + margin);
          }, 0);
          controls[at] = Math.max(controls[at] ?? 0, need + parseFloat(cs.paddingLeft)
            + parseFloat(cs.paddingRight) + 1);
        }
      }
      at += each.colSpan;
    }
  }
  const spec = columns.map(column => (column.fix || column.share ? { share: 1, ...column }
    : { share: 1 }));
  const widths = spec.map((column, i) => (column.fix
    ? Math.max(column.fix * ch + pad, headWord[i] ?? 0, controls[i] ?? 0) : 0));
  const texts = spec.flatMap((column, i) => (column.fix ? [] : [i]));
  let left = room - widths.reduce((a, b) => a + b, 0);
  let open = texts;
  /* the text columns share what is left; one at its min or max is held there, the rest share
     again */
  for (let pass = 0; pass < 4 && open.length; pass++) {
    const shares = open.reduce((sum, i) => sum + (spec[i]?.share ?? 1), 0);
    const next: number[] = [];
    for (const i of open) {
      const column: ColumnRoom = spec[i] ?? {};
      const low = Math.max((column.min ?? 8) * ch + pad, controls[i] ?? 0);
      const high = column.max ? column.max * ch + pad : Infinity;
      const width = Math.min(high, Math.max(low, left * (column.share ?? 1) / shares));
      widths[i] = width;
      if (width > low && width < high) next.push(i);
    }
    if (next.length === open.length) break;
    left -= open.filter(i => !next.includes(i)).reduce((sum, i) => sum + (widths[i] ?? 0), 0);
    open = next;
  }
  let group = table.querySelector(':scope > colgroup');
  if (!group) {
    group = document.createElement('colgroup');
    table.prepend(group);
  }
  /* a table that fills its room (or would be wider): as wide as it, its last text column taking
     what is left, under its min too (a scrollbar come, a pixel rounded: no slider) */
  /* text columns that cannot all get their min give up alike, each in proportion, none under
     three characters */
  const over = widths.reduce((a, b) => a + b, 0) - room;
  const textRoom = texts.reduce((sum, i) => sum + (widths[i] ?? 0), 0);
  if (over > 0 && textRoom > 0) {
    for (const i of texts) {
      const width = widths[i] ?? 0;
      widths[i] = Math.max(3 * ch + pad, width - (over * width) / textRoom);
    }
  }
  const total = widths.reduce((a, b) => a + Math.floor(b), 0);
  const flex = total >= room - 1 ? texts.at(-1) : undefined;
  group.innerHTML = widths.map((width, i) => (i === flex ? '<col>'
    : `<col style="width:${Math.floor(width)}px">`)).join('');
  table.style.tableLayout = 'fixed';
  table.style.width = flex === undefined ? `${total}px` : '100%';
}

/* ================= THE PIECES ================= */

const ROUND = 'class="round" aria-controls';
const PARTS = new Map<string, string>([
  ['nav', '<nav class="nav" id="nav" aria-label="Places"><template x-for="it in nav.links"><a'
    + ' href="#" :data-on="it.on && \'\'" @click.prevent="it.go()" x-text="it.name"></a>'
    + '</template><template x-for="(g, i) in nav.groups"><details :open="navOpen === i"'
    + ' :data-on="g.on && \'\'" @click.outside="navOpen === i && (navOpen = undefined)"><summary'
    + ' @click.prevent="g.go(); navOpen = navOpen === i ? undefined : i" x-text="g.label">'
    + '</summary><div class="navlist"><template x-for="it in g.items"><a href="#"'
    + ' :data-on="it.on && \'\'" :title="it.title || false"'
    + ' @click.prevent="it.go(); navOpen = undefined" x-text="it.name"></a></template></div>'
    + '</details></template></nav>'],
  ['view', '<canvas id="gl" aria-label="3D view" :hidden="mode !== \'3d\'"></canvas>'],
  ['loading', '<div id="loading" x-show="loading" x-text="loading"'
    + ' :class="loading.startsWith(\'Error\') && \'failed\'"></div>'],
  ['modes', '<div class="toggle modes" id="mode" role="group" aria-label="Mode"><template'
    + ' x-for="m in modes"><button :data-mode="m" :aria-pressed="String(mode === m)"'
    + ' :data-on="mode === m && \'\'" :disabled="modeOff(m)" @click="pick(m)"'
    + ' x-text="modeNames[m]"></button></template></div>'],
  ['dock', '<div class="dock" id="dock" aria-label="Bottom menu"><template'
    + ' x-for="(g, gi) in menu"><span class="group"><span class="sep" x-show="gi"></span>'
    + '<template x-for="it in g"><button :class="it.cls || false"'
    + ' :aria-label="it.label || false"'
    + ' :aria-pressed="it.pressed === undefined ? false : String(it.pressed)"'
    + ' @click="it.go($event)" x-text="it.name"></button></template></span></template></div>'],
  ['sun', '<div class="float sunfloat" id="sun" role="dialog" aria-label="Sun"'
    + ' x-show="float === \'sun\'" x-cloak><template x-if="sun"><div x-data="sunBox(sun)">'
    + '<template x-part="sunbox"></template></div></template></div>'],
  ['sunbox',
    `<div class="sunrow">\n    <svg class="compass" viewBox="0 0 ${2 * SC}`
    + ` ${2 * SC}" aria-label="Direction of the sun" @pointerdown="down($event,`
    + ` 'az')" @pointermove="move($event)" @pointerup="up()" @pointercancel="up()">`
    + `\n      <circle cx="${SC}" cy="${SC}" r="${SR}" class="ring"/><g class="plan"`
    + ` x-html="plan"></g>\n      <line class="ray" x1="${SC}" y1="${SC}"`
    + ` :x2="compass[0]" :y2="compass[1]"/><circle class="sundot" r="9" :cx="compass[0]"`
    + ` :cy="compass[1]"/></svg>\n    <svg class="arc" viewBox="0 0 ${SA + 20}`
    + ` ${SA + STOP + 10}" aria-label="Height of the sun" @pointerdown="down($event,`
    + ` 'el')" @pointermove="move($event)" @pointerup="up()" @pointercancel="up()">`
    + `\n      <path class="ring" d="M10 ${SA + STOP} A${SA} ${SA} 0 0 0 ${SA + 10}`
    + ` ${STOP}" fill="none"/>\n      <line class="ground" x1="10" y1="${SA + STOP}"`
    + ` x2="${SA + 14}" y2="${SA + STOP}"/><line class="ray" x1="10" y1="${SA + STOP}"`
    + ` :x2="arc[0]" :y2="arc[1]"/><circle class="sundot" r="9" :cx="arc[0]"`
    + ` :cy="arc[1]"/></svg></div>\n  <p class="sunread" x-text="'Direction`
    + ` ' + az + '° · height ' + el + '°'"></p>\n  <div class="rng"><label`
    + ` for="sunk">Brightness</label><span x-text="fmt(k, 2)"></span><input`
    + ` id="sunk" type="range" min="${SUN_RANGE.k[0]}" max="${SUN_RANGE.k[1]}"`
    + ` step="${SUN_RANGE.k[2]}" :value="k" @input="set('k', +$event.target.value)"></div>`
    + `\n  <div class="rng"><label for="sunc">Clouds</label><span x-text="Math.round(clouds`
    + ` * 100) + '%'"></span><input id="sunc" type="range" min="${SUN_RANGE.clouds[0]}"`
    + ` max="${SUN_RANGE.clouds[1]}" step="${SUN_RANGE.clouds[2]}" :value="clouds"`
    + ` @input="set('clouds', +$event.target.value)"></div>\n  <div class="toggle`
    + ` daynight" role="group" aria-label="Time of day"><button :data-on="!night`
    + ` && ''" :aria-pressed="String(!night)" @click="set('night', false)">Day</button><button`
    + ` :data-on="night && ''" :aria-pressed="String(night)" @click="set('night',`
    + ` true)">Night</button></div>`],
  ['help', '<div class="float" id="help" role="dialog" aria-label="Help"'
    + ' x-show="float === \'help\'" x-cloak data-slot></div>'],
  ['corner',
    `<div class="corner">\n    <button ${ROUND}="" id="themebtn" aria-label="Light`
    + ` / dark" title="Light / dark" @click="$store.screen.toggleTheme()"><svg`
    + ` viewBox="0 0 16 16" width="17" height="17" aria-hidden="true"><circle`
    + ` cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path`
    + ` d="M8 1.4a6.6 6.6 0 0 1 0 13.2z" fill="currentColor"/></svg></button>`
    + `\n    <button ${ROUND}="sun" id="sunbtn" aria-label="Sun" title="Sun"`
    + ` :aria-expanded="String(float === 'sun')" x-show="sun && mode === '3d'"`
    + ` @click="toggle('sun')">☀</button>\n    <button ${ROUND}="help" id="helpbtn"`
    + ` aria-label="Help" title="Help" :aria-expanded="String(float === 'help')"`
    + ` @click="toggle('help')">?</button></div>\n  <button class="panelbtn"`
    + ` @click="$store.screen.togglePanel()" x-text="$store.screen.open ?`
    + ` '»' : '«'" :title="$store.screen.open ? 'Hide the panel' : 'Show the`
    + ` panel'" :aria-label="$store.screen.open ? 'Hide the panel' : 'Show`
    + ` the panel'"></button>`],
  ['panel',
    `<aside id="panel" data-slot><h1 id="title" x-text="title"></h1><p class="sub"`
    + ` id="subtitle" x-text="subtitle"></p>\n    <div class="toggle" id="tabs"`
    + ` role="tablist" aria-label="Panel" x-show="tabs.length > 1" x-cloak><template`
    + ` x-for="t in tabs"><button role="tab" :data-tab-id="t" :aria-selected="String(t`
    + ` === tab)" :data-on="t === tab && ''" :disabled="tabOff(t)" @click="pickTab(t)"`
    + ` x-text="tabNames[t]"></button></template></div></aside>`],
  ['layers',
    `<template x-for="b in layerBlocks" :key="b.id"><section x-show="tab`
    + ` === b.tab && Object.keys(b.tree).length" x-cloak><h2 x-text="b.name"></h2><div`
    + ` class="layers" :id="b.id"><template x-for="l in rows(b)" :key="l.key"><div`
    + ` class="row" :data-off="l.off && ''" :style="'padding-left:' + l.depth`
    + ` * 22 + 'px'">\n    <input type="checkbox" :aria-label="l.name" :checked="l.on"`
    + ` :disabled="l.off" x-effect="$el.indeterminate = l.partly" @change="setLayer(l.key,`
    + ` $event.target.checked)">\n    <template x-if="l.branch"><button type="button"`
    + ` class="branch" :aria-expanded="String(l.open)" @click="openLayer(l.key)"><span`
    + ` class="arrow" x-text="l.open ? '▾' : '▸'"></span><span x-text="l.name"></span>`
    + `</button></template>`
    + `\n    <template x-if="!l.branch"><span x-text="l.name" @click="!l.off`
    + ` && setLayer(l.key, !l.on)" style="cursor:pointer"></span></template></div>`
    + `</template></div></section></template>`]
]);

const part = (name: string, html: string): void => {
  PARTS.set(name, html);
};

/* ================= A FILE SAVED ================= */

function download(text: string, type: string, file: string): void {
  const link = Object.assign(document.createElement('a'),
    { href: URL.createObjectURL(new Blob([text], { type })), download: file });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/* ================= THE MODULE ================= */

component('sunBox', sunBox);

export const ui: Ui = { words, fmt, component, page, sunStore, setColumns, download, part };
