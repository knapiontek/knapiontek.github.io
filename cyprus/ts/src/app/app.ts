// ts/src/app/app.ts: app/app, implemented. Its contract: api/app/app.d.ts.
//
// In sections: the app's file; what the page builds once; the page: what is shown (the house, a
// room), the 3D view, the 2D plan, Documents, Cabinet, Finish, the menus, what it reads.

import * as v from 'valibot';
import type { AppFile, Apps, LayerSet, ViewSettings } from '../../api/app/app.js';
import type { CabinetActions, CabinetHost } from '../../api/app/cabinet.js';
import type { Docs, DocsScreen } from '../../api/app/docs.js';
import type { FinishHost } from '../../api/app/finish.js';
import type { Plan, PlanSettings } from '../../api/app/view2d.js';
import type { Edges, Light, Sight, View3d, Walk } from '../../api/app/view3d.js';
import type { Check, Hierarchy, TreeNode } from '../../api/core/hierarchy.js';
import type { Fields, Schema } from '../../api/core/json.js';
import type {
  Layer, LayerBlock, LayerTree, MenuItem, PageState, SunSpec, Sun
} from '../../api/core/ui.js';
import type { DocsById } from '../../api/house/docs.js';
import type {
  FloorPlaces, House, HouseNode, ModelFile, RoomFilesById, RoomPlace
} from '../../api/house/assembly.js';
import type { ShapesById } from '../../api/house/shapes.js';
import type { Catalog } from '../../api/library/catalog.js';
import type { Model3dNode } from '../../api/library/shapes.js';
import type { Room, RoomFiles, RoomNode } from '../../api/room/assembly.js';
import type { CabinetsFile } from '../../api/room/cabinets.js';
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
const optional = <T>(schema: Schema<T>) => v.exactOptional(schema);
const LAYER_TREE: Schema<LayerTree> = v.record(text, v.union([text,
  v.lazy((): Schema<Layer> => v.strictObject({ name: text, layers: LAYER_TREE }))]));
const LAYER_SET = v.strictObject({ name: text, layers: LAYER_TREE } satisfies Fields<LayerSet>);
const SUN = v.strictObject({ az: number, el: number, k: number, clouds: number,
  night: optional(v.boolean()) } satisfies Fields<Sun>);
const EDGES = v.strictObject({ color: text, opacity: number } satisfies Fields<Edges>);
const LIGHT = v.strictObject({
  exposure: number,
  sun: v.strictObject({ intensity: number, color: optional(text), reach: optional(number) }),
  sky: v.strictObject({ intensity: number, color: text, groundColor: text,
    gradient: optional(v.array(v.tuple([number, text]))) }),
  fog: v.strictObject({ color: text, near: number, far: number }),
  clouds: v.strictObject({ sun: number, sky: number, blur: number })
} satisfies Fields<Light>);
const PLAN = v.strictObject({ cut: v.record(text, number),
  clearHeights: optional(v.array(number)), note: optional(text) } satisfies Fields<PlanSettings>);
const SIGHT = v.strictObject({ fov: v.tuple([number, number]), zoom: number,
  wheel: number } satisfies Fields<Sight>);
const WALK = v.strictObject({ eye: number, low: number, step: number, head: number,
  reach: number, speed: number, turn: number } satisfies Fields<Walk>);
const APP_FILE = v.strictObject({
  layers: v.record(text, LAYER_SET),
  view: v.strictObject({ sun: SUN, edges: EDGES, light: LIGHT, plan: PLAN, sight: SIGHT,
    walk: WALK } satisfies Fields<ViewSettings>)
} satisfies Fields<AppFile>);

const read = (url: URL): Promise<AppFile> =>
  json.read(url, FORMAT, VERSION, `app: ${url.pathname.split('/').pop() ?? ''}`, APP_FILE);

/** every layer's key of a tree, and the keys above it */
function layersOf(tree: LayerTree, above: readonly string[] = []):
  readonly (readonly [string, readonly string[]])[] {
  return Object.entries(tree).flatMap(([key, layer]) => {
    const own: readonly [string, readonly string[]] = [key, above];
    return [own, ...(typeof layer === 'string' ? [] : layersOf(layer.layers, [...above, key]))];
  });
}

function check(file: AppFile, model: Hierarchy<Model3dNode>): Check {
  const floors = new Set(Object.keys(file.layers.floors?.layers ?? {}));
  const layers = new Set(Object.values(file.layers).flatMap(set => layersOf(set.layers))
    .map(([key]) => key).filter(key => !floors.has(key)));
  const items: string[] = [];
  for (const node of model.nodes()) {
    const at = node.path || `(${node.data.name})`;
    const { layer, floor } = node.data;
    if (layer !== undefined && !layers.has(layer)) items.push(`${at}: layer ${layer}`);
    if (floor !== undefined && !floors.has(floor)) items.push(`${at}: floor ${floor}`);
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

export const apps: Apps = { read, check };

/* ================= WHAT THE PAGE BUILDS ONCE (outside Alpine: three's objects stay plain) == */

const DATA = new URL('../../data/', import.meta.url);
let PLOT: View3d | undefined;
let FILE: AppFile | undefined;
let CATALOG: Catalog | undefined;
let MODEL_FILE: ModelFile | undefined;
/** the rooms' files as the repo has them; a room's shown in their place, until a reload */
let FILES: RoomFilesById = {};
const DRAFTS = new Map<string, RoomFiles>();
let HOUSE: House | undefined;
let SHAPES: ShapesById | undefined;
let MODEL: Hierarchy<Model3dNode> | undefined;
let DOCS: DocsById = {};
let SHEETS: DocsScreen | undefined;
let CABINET: CabinetActions | undefined;
/** a layer's key, and the keys of the layers above it in the panel */
const ABOVE = new Map<string, readonly string[]>();

/** the house assembled again of the repo's files and the drafts, its model in 3D */
function assemble(): void {
  if (!MODEL_FILE || !CATALOG || !SHAPES) return;
  const files: RoomFilesById = { ...FILES, ...Object.fromEntries(DRAFTS) };
  HOUSE = houses.assemble(MODEL_FILE, files, CATALOG);
  MODEL = hierarchy.create(houseShapes.model3d(HOUSE, SHAPES));
}
/** the house shown again, a room's files in place of the repo's (none: the repo's again): ''
    shown, or why not */
function showDrafts(id: string, files: RoomFiles | undefined): string {
  if (!CATALOG || !PLOT) return 'The house is not read yet.';
  const was = DRAFTS.get(id);
  if (files) DRAFTS.set(id, files);
  else DRAFTS.delete(id);
  try {
    assemble();
  } catch (error) {
    if (was) DRAFTS.set(id, was);
    else DRAFTS.delete(id);
    return `Not shown: ${error instanceof Error ? error.message : String(error)}`;
  }
  if (MODEL) PLOT.show(MODEL, '', { keep: true, around: 'house' });
  return '';
}
/** a node of a tree by its id; none: not in it */
function treeNode<Data>(node: TreeNode<Data>, id: string): TreeNode<Data> | undefined {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = treeNode(child, id);
    if (found) return found;
  }
  return undefined;
}
/** a room as assembled; none: no scene (an empty room) */
const roomOf = (id: string): Room => HOUSE?.rooms.find(each => each.id === id)?.room
  ?? { nodes: [], laid: [], issues: [] };
/** a room's ceiling's height, as its shell says */
function ceilingOf(id: string): number {
  const find = (node: TreeNode<HouseNode | RoomNode>): number | undefined => {
    const { data } = node;
    if (data.kind === 'room' && node.id === id) return data.shell.ceilingHeight;
    for (const child of node.children ?? []) {
      const found = find(child);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return HOUSE ? find(HOUSE.tree) ?? 0 : 0;
}

/* ================= THE PAGE ================= */

/** the page's state kept: its mode, its tab, its layers, its branches, the room shown */
interface SketchState extends PageState {
  room?: string;
  floor?: string;
}
const isRecord = (value: unknown): value is { readonly [key: string]: unknown } =>
  typeof value === 'object' && value !== null;
const validState = (value: unknown): value is SketchState => isRecord(value)
  && typeof value.mode === 'string' && isRecord(value.layers) && isRecord(value.open);

ui.page<SketchState, {
  readonly key: string;
  fresh(): SketchState;
  valid(value: unknown): value is SketchState;
  readonly modes: readonly string[];
  readonly modeNames: { readonly [mode: string]: string };
  readonly tabs: { readonly [mode: string]: readonly string[] };
  readonly tabNames: { readonly [tab: string]: string };
  sun: SunSpec | undefined;
  house: { name: string };
  places: readonly FloorPlaces[];
  readonly floor: FloorPlaces | undefined;
  readonly room: RoomPlace | undefined;
  readonly scope: 'house' | 'room';
  roomName(room: RoomPlace): string;
  readonly title: string;
  readonly subtitle: string;
  readonly nav: { links: readonly { name: string; on: boolean; go(): void }[];
    groups: readonly { label: string; on: boolean; go(): void;
      items: readonly { name: string; title: string; on: boolean; go(): void }[] }[] };
  show(room: string | undefined): void;
  readonly focus: string | undefined;
  fillGroups(): void;
  uncover(): void;
  aimed: boolean;
  aim(): void;
  opened: boolean;
  plan: Plan | undefined;
  drawPlan(): void;
  docs: Docs | undefined;
  documents(): void;
  readonly cabinetHost: CabinetHost;
  readonly finishHost: FinishHost;
  modeOff(mode: string): boolean;
  tabOff(tab: string): boolean;
  menus(): { readonly [mode: string]: readonly (readonly MenuItem[])[] };
  load(): Promise<void>;
  on(key: string | undefined): boolean;
  onLayers(): void;
  onMode(mode: string): void;
}>('sketch', {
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
    return this.places.find((floor: FloorPlaces) =>
      floor.rooms.some((room: RoomPlace) => room.id === this.state.room));
  },
  get room() {
    return this.floor?.rooms.find((room: RoomPlace) => room.id === this.state.room);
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
      groups: this.places.map((floor: FloorPlaces) => ({
        label: floor === this.floor && this.room ? `${floor.name} · ${this.roomName(this.room)}`
          : floor.name,
        on: floor === this.floor, go: () => undefined,
        items: floor.rooms.map((room: RoomPlace) => ({ name: (room.files.length ? '• ' : '')
          + this.roomName(room), title: room.id, on: room.id === this.state.room,
        go: () => this.show(room.id) }))
      }))
    };
  },
  show(room) {
    if (room === undefined) delete this.state.room;
    else this.state.room = room;
    const floor = this.floor?.id;
    if (floor === undefined) delete this.state.floor;
    else this.state.floor = floor;
    /* a room picked: only its furniture */
    PLOT?.room(this.focus);
    this.fillGroups();
    this.uncover();
    if (this.mode === '3d') this.aim();
    else this.aimed = false;
    if (this.modeOff(this.mode ?? '3d')) this.state.mode = '3d';
    if (this.tabOff(this.state.tab ?? 'view')) this.state.tab = 'view';
    if (this.mode === 'documents') this.documents();
    if (this.mode === '2d') this.drawPlan();
  },
  get focus() {
    return this.room && this.floor ? `house/${this.floor.id}/${this.room.id}` : undefined;
  },
  /* Groups (the app file's block, its layers none): the open room's groups of cabinets, by
     their paths; all on again when the room changes */
  fillGroups() {
    const model = MODEL;
    const block = this.layerBlocks.find(each => each.id === 'groups');
    if (!block || !model) return;
    for (const key of Object.keys(block.tree)) delete this.state.layers[key];
    const room = this.focus ? model.find(this.focus) : undefined;
    const tree: LayerTree = Object.fromEntries((room ? model.children(room) : [])
      .filter(node => node.data.cabinets).map(node => [node.path, node.data.name]));
    const filled: LayerBlock = { ...block, tree };
    this.layerBlocks = this.layerBlocks.map(each => (each === block ? filled : each));
  },
  /* the 3D view on a room: what covers it switched off in the panel (the floors over it; on its
     floor, the layers wholly over it), and left so */
  uncover() {
    const model = MODEL;
    if (model && this.focus) {
      const floors = Object.keys(this.layerBlocks.find(block => block.id === 'floors')?.tree
        ?? {});
      for (const key of views3d.coversOf(model, this.focus, floors)) this.state.layers[key] = false;
    }
    this.onLayers();
  },
  /* the camera on what is picked: the room from the front, over its walls; the house */
  aimed: false,
  aim() {
    if (!PLOT) return;
    PLOT.view('front', this.focus);
    this.aimed = true;
  },
  opened: false,
  /* 2D: the house's plan, whatever is picked */
  plan: undefined,
  drawPlan() {
    if (!MODEL || !CATALOG || !FILE || !MODEL_FILE) return;
    this.plan = views2d.plan(MODEL_FILE, MODEL, CATALOG, FILE.view.plan);
  },
  /* Documents: the book of what is shown: the house, a room; its checks: the house's (the app
     file's layers, no solid in another), a room's (no solid in another, its finish) */
  docs: undefined,
  documents() {
    const house = HOUSE;
    const catalog = CATALOG;
    if (!house || !catalog || !MODEL || !FILE || !MODEL_FILE || !SHAPES) return;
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
    if (SHEETS && this.docs) SHEETS.set(book, this.title, this.subtitle);
    else {
      this.docs = { title: this.title, subtitle: this.subtitle, book,
        ready: screen => { SHEETS = screen; } };
    }
  },
  /* Cabinet: the picked room (the editor reads its file itself); Show in 3D: the house again,
     the draft in place of the file */
  get cabinetHost(): CabinetHost {
    const room = (): RoomPlace | undefined => this.room;
    const name = (place: RoomPlace): string => this.roomName(place);
    const layers = (): void => this.onLayers();
    return {
      catalog: () => CATALOG,
      ready: actions => { CABINET = actions; },
      open: () => {
        const place = room();
        return Promise.resolve(place && place.files.includes('cabinets')
          ? { id: place.id, name: name(place), ceilingHeight: ceilingOf(place.id) } : undefined);
      },
      show: (id, file: CabinetsFile) => {
        const repo = DRAFTS.get(id) ?? FILES[id];
        if (!repo) return Promise.resolve('The room has no scene.');
        const said = showDrafts(id, { ...repo, cabinets: file });
        if (!said) layers();
        return Promise.resolve(said);
      }
    };
  },
  /* Finish: the panel reads the room's files itself; a finish shown in their place */
  get finishHost(): FinishHost {
    const layers = (): void => this.onLayers();
    return {
      catalog: () => CATALOG,
      laid: id => roomOf(id).laid,
      show: (id, files) => {
        const said = showDrafts(id, files);
        if (!said) layers();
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
      '3d': [[{ name: 'Walk', cls: 'walk', go: () => { if (PLOT) PLOT.walk(!PLOT.walking()); } }],
        [{ name: this.opened ? 'Close' : 'Open', pressed: this.opened, go: () => {
          this.opened = !this.opened;
          PLOT?.toggleAll(this.opened);
        } }],
        [{ name: 'Front', go: () => PLOT?.view('front', this.focus) },
          { name: 'Garden', go: () => PLOT?.view('garden', this.focus) },
          { name: 'Above', go: () => PLOT?.view('above', this.focus) }]],
      '2d': [[{ name: 'Save SVG', go: () => {
        if (this.plan) ui.download(this.plan.svg, 'image/svg+xml', 'house.svg');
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
    this.layerBlocks = Object.entries(file.layers).map(([id, set]) =>
      ({ id, name: set.name, tab: 'view', tree: set.layers }));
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
    if (!(canvas instanceof HTMLCanvasElement) || !MODEL) return;
    const plot = views3d.create({ catalog, canvas, light: file.view.light,
      edges: file.view.edges, sight: file.view.sight, walk: file.view.walk });
    PLOT = plot;
    /* a click (no drag: a drag turns the view) opens or closes the moving part under it */
    let down: { readonly x: number; readonly y: number } | undefined;
    canvas.addEventListener('pointerdown', event => {
      down = event.button === 0 ? { x: event.offsetX, y: event.offsetY } : undefined;
    });
    canvas.addEventListener('pointerup', event => {
      if (!down || event.button !== 0
        || Math.hypot(event.offsetX - down.x, event.offsetY - down.y) > 4) return;
      const mover = plot.moverAt(event.offsetX, event.offsetY);
      if (mover) plot.toggle(mover);
      down = undefined;
    });
    /* the site (its lawn, terraces, paving) and its house, the cameras on the house */
    plot.show(MODEL, '', { around: 'house' });
    plot.sun(sun.state);
    plot.room(this.focus);
    this.fillGroups();
    this.uncover();
    if (this.mode === '3d') this.aim();
    if (this.mode === 'documents') this.documents();
    if (this.mode === '2d') this.drawPlan();
  },
  /** a layer or a floor is on when it and every layer above it in the panel are; none: on */
  on(key) {
    return !key || [...ABOVE.get(key) ?? [], key].every(each => this.state.layers[each] !== false);
  },
  /* the panel switched a layer: what the view shows */
  onLayers() {
    if (!PLOT) return;
    PLOT.visible(key => this.on(key));
    PLOT.edges(this.on('edges'), this.on('joints'));
  },
  onMode(mode) {
    if (mode === '3d') {
      PLOT?.resize();
      if (!this.aimed) this.aim();
    }
    if (mode === '2d') this.drawPlan();
    if (mode === 'documents') this.documents();
  }
});
