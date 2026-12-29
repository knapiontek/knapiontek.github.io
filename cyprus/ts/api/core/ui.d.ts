// ts/api/core/ui.d.ts: the contract of core/ui: the screen of every page, on Alpine.js (from its
// CDN, the global Alpine): the state kept in the browser, the page's Alpine part (page) and the
// pieces of the screen its HTML puts together (<template x-part="…">), light or dark, the
// panel shown or hidden, the layers as a tree, the sun, a table's columns fitted, a file
// saved. Knows no project. Touches the browser only when called.
//
// A page is one Alpine part on its .app: page(name, spec). Its HTML puts the shared pieces
// where it wants them (<template x-part="dock"></template>) and writes what is its own into a
// piece that takes it (<template x-part="panel">…</template>). The pieces read the screen's
// fields (Screen); the page adds its own fields, getters and methods (its spec's), each with
// the screen and itself as this.
//
// Rules:
//   - a state kept in the browser: read once, checked (a stored state that is not of its type
//     is dropped for a fresh one), saved on every change; private mode: nothing kept.
//   - numbers written as the project writes them: en-GB, the digits asked.
//   - every operation has a caller: an operation the project does not call is not here.

/** a button of the bottom menu: its name, what it does, its label, its class, pressed */
export interface MenuItem {
  readonly name: string;
  go(event: Event): void;
  readonly label?: string;
  readonly cls?: string;
  readonly pressed?: boolean;
}
/** a layer: its name, or its name and the layers under it */
export type Layer = string | { readonly name: string; readonly layers: LayerTree };
/** layers by their keys */
export type LayerTree = { readonly [key: string]: Layer };
/** a layer as the panel lists it: its key, name, depth; a branch, open; on, partly (on with a
    layer under it off), off (a parent off) */
export interface LayerRow {
  readonly key: string;
  readonly name: string;
  readonly depth: number;
  readonly branch: boolean;
  readonly open: boolean;
  readonly on: boolean;
  readonly partly: boolean;
  readonly off: boolean;
}
/** a block of layers in the panel: its id, its name, the tab it is under, its tree */
export interface LayerBlock {
  readonly id: string;
  readonly name: string;
  readonly tab: string;
  readonly tree: LayerTree;
}
/** the sun: its direction (degrees from +x toward +y), its height (degrees), its brightness (a
    factor), its clouds (a share), night */
export interface Sun {
  az: number;
  el: number;
  k: number;
  clouds: number;
  night?: boolean;
}
/** the sun's piece: the plan's rectangles (mm) in the compass, those picked out, the sun
    (changed in place), what follows a change */
export interface SunSpec {
  readonly rects: readonly { readonly x: readonly [number, number];
    readonly y: readonly [number, number] }[];
  readonly mark?: readonly { readonly x: readonly [number, number];
    readonly y: readonly [number, number] }[];
  readonly sun: Sun;
  change(): void;
}
/** a state kept in the browser, and how to keep it */
export interface Kept<State> {
  readonly state: State;
  save(): void;
}
/** a page's state kept: its mode, its tab, its layers off (false), its branches open (true) */
export interface PageState {
  mode?: string;
  tab?: string;
  layers: { [key: string]: boolean };
  open: { [key: string]: boolean };
}
/** a place of the top menu: its name, on, what it does, its title */
export interface NavLink {
  readonly name: string;
  readonly on?: boolean;
  readonly title?: string;
  go(): void;
}
/** a group of places (a floor's rooms): its label, on, what it does, its places */
export interface NavGroup {
  readonly label: string;
  readonly on?: boolean;
  go(): void;
  readonly items: readonly NavLink[];
}
/** what the screen's pieces read: the page built, what it says loading, its title; its places;
    its modes and tabs, the one picked; the bottom menu; what floats (the sun, the help); the
    sun's piece; the layers' blocks; its state kept */
export interface Screen<State extends PageState> {
  ready: boolean;
  loading: string;
  title: string;
  subtitle: string;
  nav: { links: readonly NavLink[]; groups: readonly NavGroup[] };
  navOpen: number | undefined;
  readonly modes: readonly string[];
  modeNames: { readonly [mode: string]: string };
  tabNames: { readonly [tab: string]: string };
  float: 'sun' | 'help' | undefined;
  sun: SunSpec | undefined;
  layerBlocks: readonly LayerBlock[];
  readonly state: State;
  readonly mode: string | undefined;
  readonly tabs: readonly string[];
  readonly tab: string | undefined;
  readonly menu: readonly (readonly MenuItem[])[];
  modeOff(mode: string): boolean;
  tabOff(tab: string): boolean;
  pick(mode: string): void;
  pickTab(tab: string): void;
  toggle(float: 'sun' | 'help'): void;
  rows(block: LayerBlock): readonly LayerRow[];
  setLayer(key: string, on: boolean): void;
  openLayer(key: string): void;
}
/** a page: the key its state is kept by (none: not kept), a fresh state and its check; its
    modes, their names, the tabs of each, their names; what builds it (async); what follows a
    mode picked, the bottom menu of each mode, what follows a layer changed */
export interface PageSpec<State extends PageState> {
  readonly key?: string;
  fresh?(): State;
  valid?(value: unknown): value is State;
  readonly modes?: readonly string[];
  readonly modeNames?: { readonly [mode: string]: string };
  readonly tabs?: { readonly [mode: string]: readonly string[] };
  readonly tabNames?: { readonly [tab: string]: string };
  load(): Promise<void>;
  onMode?(mode: string): void;
  menus?(): { readonly [mode: string]: readonly (readonly MenuItem[])[] };
  onLayers?(): void;
}
/** a column's room (characters): fixed, or a share of what is left within its least and most */
export interface ColumnRoom {
  readonly fix?: number;
  readonly share?: number;
  readonly min?: number;
  readonly max?: number;
}

export interface Ui {
  /** a key in words: endPanel → end panel */
  words(key: string): string;
  /** a number as the project writes it, these digits after the point */
  fmt(value: number, digits: number): string;
  /** an Alpine part a piece may name (x-data="name(…)") */
  component(name: string, make: (...args: never[]) => object): void;
  /** the page's Alpine part, on its .app (x-data="name"): the screen's fields and the spec's own
      (its fields, getters and methods; this: the screen and the spec) */
  page<State extends PageState, Own extends PageSpec<State>>(name: string,
    spec: Own & ThisType<Screen<State> & Own>): void;
  /** the sun kept in the browser: one for every page */
  sunStore(start: Sun): Kept<Sun>;
  /** a table's columns fitted to the room it has (px); one that fills it as wide as the room,
      its last text column taking what is left */
  setColumns(table: HTMLTableElement, columns: readonly ColumnRoom[], room: number): void;
  /** a text saved as a file by the browser, its MIME type */
  download(text: string, type: string, file: string): void;
  /** a piece of the screen a file adds (<template x-part="name">) */
  part(name: string, html: string): void;
}
