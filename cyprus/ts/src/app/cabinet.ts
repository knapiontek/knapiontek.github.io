// ts/src/app/cabinet.ts: app/cabinet, implemented. Its contract: api/app/cabinet.d.ts.
//
// In sections: the rows and the file; the drawing of the fronts; the screen.

import type {
  CabinetActions, CabinetHost, CabinetTables, ColumnRow, ComponentRow, Design, Drawn, Flag, Flags,
  GroupRow, MaterialRow, NoteRow, Rows, Tabled
} from '../../api/app/cabinet.js';
import type { Catalog, Product } from '../../api/library/catalog.js';
import type {
  Cabinets, CabinetsFile, ComponentEntry, GroupEntry, Issue, Placement, Tag
} from '../../api/room/cabinets.js';
import type { AlpineComponent } from 'alpinejs';
import { cabinets } from '../room/cabinets.js';
import { ui } from '../core/ui.js';

const { types: TYPES, tags: TAGS, fronts: FRONTS } = cabinets.vocabulary;
const HANDLE_SIDES: readonly string[] = cabinets.vocabulary.handleSides;
const HINGE_SIDES: readonly string[] = cabinets.vocabulary.hingeSides;
const isTag = (word: string): word is Tag => word in TAGS;
const TAG_NAMES: readonly Tag[] = Object.keys(TAGS).filter(isTag);
const isFront = (type: string): boolean => FRONTS.some(front => front === type);

/* ================= THE ROWS AND THE FILE ================= */

const blank = (...cells: readonly string[]): boolean => cells.every(cell => cell.trim() === '');
/** a cell's number; an empty cell is no 0 */
const number = (cell: string): number => (cell.trim() === '' ? NaN : Number(cell.trim()));
const text = (value: string | number | undefined): string =>
  (value === undefined ? '' : String(value));
let nextId = 1;
/** the tags in a row's cell (words, by spaces or commas), known and not */
function tagsOfCell(cell: string): { readonly known: readonly Tag[];
  readonly unknown: readonly string[] } {
  const words = cell.split(/[\s,]+/).filter(Boolean);
  return { known: words.filter(isTag), unknown: words.filter(word => !isTag(word)) };
}
/** each table's row, from the file's entry */
const ROW = {
  groups: (group?: GroupEntry): GroupRow => ({ id: nextId++, group: text(group?.group),
    name: text(group?.name), offset: text(group?.carcass?.backFromWall),
    depth: text(group?.carcass?.depth),
    ...(group?.carcass?.runner ? { runner: group.carcass.runner } : {}) }),
  columns: (group = '', width = ''): ColumnRow => ({ id: nextId++, group, width }),
  components: (component?: ComponentEntry): ComponentRow => {
    const gaps = component?.gaps ?? {};
    const tags = tagsOfCell((component?.tags ?? []).join(' '));
    return { id: nextId++, group: text(component?.group), column: text(component?.column),
      span: text(component?.span), type: text(component?.type),
      tags: [...tags.known, ...tags.unknown].join(' '), carcass: text(component?.carcass),
      height: text(component?.height), handle: text(component?.handle),
      hinge: text(component?.hinge), gapLeft: text(gaps.left), gapRight: text(gaps.right),
      gapTop: text(gaps.top), gapBottom: text(gaps.bottom), note: text(component?.note) };
  },
  notes: (note?: { readonly name: string; readonly description: string;
    readonly details: string }): NoteRow => ({ id: nextId++, name: text(note?.name),
    description: text(note?.description), details: text(note?.details) })
};
/** an empty row: left out of the file */
const EMPTY: CabinetTables['empty'] = {
  groups: row => blank(row.group, row.name, row.offset, row.depth),
  columns: row => blank(row.group, row.width),
  components: row => blank(row.group, row.column, row.span, row.type, row.height),
  notes: row => blank(row.name, row.description, row.details)
};

function rowsOf(file: CabinetsFile): Rows {
  return {
    groups: file.groups.map(group => ROW.groups(group)),
    columns: file.groups.flatMap(group => group.columns.map(width =>
      ROW.columns(String(group.group), String(width)))),
    components: file.components.map(component => ROW.components(component)),
    notes: (file.notes ?? []).map(note => ROW.notes(note))
  };
}

/** a component row as the file's entry, its fields in the files' order, empty ones left out;
    gaps on a front only */
function componentOf(row: ComponentRow): ComponentEntry {
  const tags = tagsOfCell(row.tags);
  const all = [...tags.known, ...tags.unknown];
  const gaps = [row.gapLeft, row.gapRight, row.gapTop, row.gapBottom];
  return {
    group: number(row.group), column: number(row.column), span: number(row.span), type: row.type,
    ...(all.length ? { tags: all } : {}),
    ...(row.carcass.trim() ? { carcass: row.carcass.trim() } : {}),
    height: number(row.height),
    ...(row.handle ? { handle: row.handle } : {}),
    ...(row.hinge ? { hinge: row.hinge } : {}),
    ...(isFront(row.type) && !blank(...gaps) ? { gaps: { left: number(row.gapLeft),
      right: number(row.gapRight), top: number(row.gapTop), bottom: number(row.gapBottom) } }
      : {}),
    ...(row.note.trim() ? { note: row.note.trim() } : {})
  };
}

function fileOf(base: CabinetsFile, rows: Rows): Tabled {
  const flags: { groups: Flag[]; columns: Flag[]; components: Flag[] } =
    { groups: [], columns: [], components: [] };
  const issues: Issue[] = [];
  const whole = (value: number, least: number): boolean =>
    Number.isInteger(value) && value >= least;
  const groups: { group: number; name: string; carcass?: NonNullable<GroupEntry['carcass']>;
    columns: number[] }[] = [];
  rows.groups.forEach((row, i) => {
    flags.groups[i] = '';
    if (EMPTY.groups(row)) {
      flags.groups[i] = 'empty';
      return;
    }
    const group = number(row.group);
    const offset = blank(row.offset) ? undefined : number(row.offset);
    const depth = blank(row.depth) ? undefined : number(row.depth);
    if (!whole(group, 1) || (offset !== undefined && !Number.isInteger(offset))
      || (depth !== undefined && !whole(depth, 1)) || groups.some(each => each.group === group)) {
      flags.groups[i] = 'invalid';
      issues.push({ where: 'Groups', skipped: true, text: 'The group a whole number'
        + ' ≥ 1 (each once); the offset empty or whole mm, the depth empty or whole mm ≥ 1.' });
      return;
    }
    const carcass = { ...(depth === undefined ? {} : { depth }),
      ...(offset === undefined ? {} : { backFromWall: offset }),
      ...(row.runner ? { runner: row.runner } : {}) };
    groups.push({ group, name: row.name.trim(),
      ...(Object.keys(carcass).length ? { carcass } : {}), columns: [] });
  });
  rows.columns.forEach((row, i) => {
    flags.columns[i] = '';
    if (EMPTY.columns(row)) {
      flags.columns[i] = 'empty';
      return;
    }
    const width = number(row.width);
    const group = groups.find(each => each.group === number(row.group));
    if (!group || !whole(width, 0)) {
      flags.columns[i] = 'invalid';
      issues.push({ where: 'Columns', skipped: true,
        text: 'A group of the table Groups, the width whole mm ≥ 0.' });
      return;
    }
    group.columns.push(width);
  });
  const components: ComponentEntry[] = [];
  const rowOf: number[] = [];
  rows.components.forEach((row, i) => {
    flags.components[i] = '';
    if (EMPTY.components(row)) {
      flags.components[i] = 'empty';
      return;
    }
    const places = [row.group, row.column, row.span].map(number);
    const gaps = [row.gapLeft, row.gapRight, row.gapTop, row.gapBottom];
    if (!places.every(place => whole(place, 1)) || !whole(number(row.height), 0)
      || !(blank(...gaps) || gaps.every(gap => whole(number(gap), 0)))) {
      flags.components[i] = 'invalid';
      issues.push({ where: 'Components', skipped: true, text: 'Group, column and span'
        + ' whole numbers ≥ 1, the height whole mm, the gaps empty or all four whole mm.' });
      return;
    }
    components.push(componentOf(row));
    rowOf.push(i);
  });
  const notes = rows.notes.filter(note => !EMPTY.notes(note))
    .map(note => ({ name: note.name, description: note.description, details: note.details }));
  const file: CabinetsFile = { materials: base.materials, settings: base.settings, groups,
    components, ...(notes.length || base.notes ? { notes } : {}) };
  return { file, flags, issues, rowOf };
}

/** two heights nearer than this, and not one, are off a line */
const OFF_LINE = 5;

/** a component's edge at a height: its place, its type, which edge */
interface Edge {
  readonly where: string;
  readonly type: string;
  readonly edge: string;
}

/** the heights off a line: the components' bottoms and tops in all the groups, by height; two
    heights apart by more than 0 and less than OFF_LINE: an issue for each edge of the side with
    fewer (a tie: the higher), the line it is off and the edges on that line listed */
function linesOf(built: Cabinets): readonly Issue[] {
  const at = new Map<number, Edge[]>();
  for (const group of built.layout.groups) {
    for (const placed of group.components) {
      const where = cabinets.placeLabel(placed.group, placed.column, placed.span);
      const [bottom, top] = placed.h;
      const edges: readonly (readonly [number, string])[] = [[bottom, 'bottom'], [top, 'top']];
      for (const [height, edge] of edges) {
        at.set(height, [...at.get(height) ?? [],
          { where, type: ui.words(placed.type), edge }]);
      }
    }
  }
  const heights = [...at.keys()].sort((a, b) => a - b);
  return heights.flatMap((low, i) => heights.slice(i + 1)
    .filter(high => high - low < OFF_LINE)
    .flatMap(high => {
      const lows = at.get(low) ?? [];
      const highs = at.get(high) ?? [];
      const [off, line, offAt, lineAt] = lows.length < highs.length
        ? [lows, highs, low, high] : [highs, lows, high, low];
      const listed = line.map(each => `\n– ${each.where} ${each.type} ${each.edge}`).join('');
      return off.map((edge): Issue => ({
        where: edge.where, skipped: false,
        text: `The ${edge.type}'s ${edge.edge} at ${offAt}: ${Math.abs(offAt - lineAt)} mm off`
          + ` the line at ${lineAt} of:${listed}`
      }));
    }));
}


function designOf(base: CabinetsFile, rows: Rows, catalog: Catalog, ceilingHeight: number):
  Design {
  const tabled = fileOf(base, rows);
  const flags: Flags = { groups: [...tabled.flags.groups], columns: [...tabled.flags.columns],
    components: [...tabled.flags.components] };
  let issues = [...tabled.issues];
  let svg = '';
  try {
    const built = cabinets.assemble(tabled.file, catalog, ceilingHeight);
    for (const issue of built.issues) {
      const row = issue.index === undefined ? undefined : tabled.rowOf[issue.index];
      if (issue.skipped && row !== undefined) flags.components[row] = 'invalid';
    }
    issues = [...issues, ...built.issues, ...linesOf(built)];
    svg = elevationOf(built, tabled.file, catalog);
  } catch (error) {
    issues.push({ text: error instanceof Error ? error.message : String(error), skipped: true });
  }
  return { file: tabled.file, flags, issues, svg };
}

/* ================= THE DRAWING: the groups side by side, each part in its colour ======== */

const DRAW = {
  groupGap: 100, margin: 40, line: '#5f6a66', empty: '#e3e6e4', handle: '#c4c9cf',
  appliance: { glass: '#1c1f24', panel: '#0d0f12', edge: '#000000', window: '#2b313a',
    knob: '#a1a7b0', bar: '#c4c9cf', display: '#06080a', text: '#7dd3fc' },
  handleSize: { thickness: 16, edgeOffset: 20, minSpan: 30, maxSpan: 80, maxSpanVertical: 120,
    endClearance: 80 }
};
/** a part as drawn: its x, its size, its colour, a shaker front's rail, its handle's side */
interface Shown {
  readonly x: number;
  readonly width: number;
  readonly height: number;
  readonly color: string;
  readonly rail: number;
  readonly handle: string;
}
const escaped = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const box = (x: number, y: number, width: number, height: number, fill: string): string =>
  `<rect fill="${fill}" stroke="${DRAW.line}" stroke-width="2" x="${x}" y="${y}" width="${width}"`
  + ` height="${height}"/>`;
/** a front: its outline, a shaker front's panel in from every edge by its rail */
function front(shown: Shown, y: number): string {
  const rail = shown.rail;
  const outer = box(shown.x, y, shown.width, shown.height, shown.color);
  return !rail || shown.width <= rail * 2 || shown.height <= rail * 2 ? outer
    : outer + box(shown.x + rail, y + rail, shown.width - rail * 2, shown.height - rail * 2,
      shown.color);
}
function handle(shown: Shown, y: number): string {
  const { thickness: t, edgeOffset: e, minSpan, maxSpan, maxSpanVertical, endClearance } =
    DRAW.handleSize;
  const along = Math.min(maxSpan, Math.max(minSpan, shown.width - endClearance));
  const up = Math.min(maxSpanVertical, Math.max(minSpan, shown.height - endClearance));
  const at: { readonly [side: string]: readonly [number, number, number, number] } = {
    top: [shown.x + (shown.width - along) / 2, y + e, along, t],
    bottom: [shown.x + (shown.width - along) / 2, y + shown.height - e - t, along, t],
    left: [shown.x + e, y + (shown.height - up) / 2, t, up],
    right: [shown.x + shown.width - e - t, y + (shown.height - up) / 2, t, up]
  };
  const b = at[shown.handle];
  return b ? `<rect fill="${DRAW.handle}" stroke="${DRAW.line}" stroke-width="1.5" x="${b[0]}"`
    + ` y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="3"/>` : '';
}
const K = DRAW.appliance;
/** an oven: black glass, a control strip with a display and two knobs, a bar handle, a tinted
    door */
function oven(shown: Shown, y: number): string {
  const { x, width: w, height: h } = shown;
  const p = Math.min(95, h * 0.17);
  const kr = Math.min(17, p * 0.25);
  const hy = y + p + 28;
  return `<rect fill="${K.glass}" stroke="${K.edge}" stroke-width="2" x="${x}" y="${y}"`
    + ` width="${w}" height="${h}" rx="4"/><rect fill="${K.panel}" x="${x + 4}" y="${y + 4}"`
    + ` width="${w - 8}" height="${p - 8}" rx="2"/>`
    + `<circle cx="${x + w * 0.16}" cy="${y + p / 2}" r="${kr}" fill="${K.knob}"`
    + ` stroke="${K.edge}" stroke-width="1.5"/><circle cx="${x + w * 0.84}" cy="${y + p / 2}"`
    + ` r="${kr}" fill="${K.knob}" stroke="${K.edge}" stroke-width="1.5"/>`
    + `<rect fill="${K.display}" x="${x + w / 2 - 70}" y="${y + p / 2 - 14}" width="140"`
    + ` height="28" rx="3"/><text x="${x + w / 2}" y="${y + p / 2 + 7}" fill="${K.text}"`
    + ' font-family="monospace" font-size="20" text-anchor="middle">12:00</text>'
    + `<rect fill="${K.bar}" stroke="${K.edge}" stroke-width="1" x="${x + w * 0.1}" y="${hy}"`
    + ` width="${w * 0.8}" height="16" rx="8"/><rect fill="${K.window}" stroke="${K.edge}"`
    + ` stroke-width="1" x="${x + 70}" y="${hy + 50}" width="${w - 140}"`
    + ` height="${Math.max(0, y + h - hy - 100)}" rx="10"/>`;
}
/** a microwave: black glass, a window on the left, a control column on the right */
function microwave(shown: Shown, y: number): string {
  const { x, width: w, height: h } = shown;
  const pw = Math.min(150, w * 0.25);
  const px = x + w - pw;
  return `<rect fill="${K.glass}" stroke="${K.edge}" stroke-width="2" x="${x}" y="${y}"`
    + ` width="${w}" height="${h}" rx="4"/><rect fill="${K.window}" stroke="${K.edge}"`
    + ` stroke-width="1" x="${x + 40}" y="${y + 45}" width="${Math.max(0, w - pw - 80)}"`
    + ` height="${Math.max(0, h - 90)}" rx="8"/>`
    + `<line x1="${px}" y1="${y + 10}" x2="${px}" y2="${y + h - 10}" stroke="${K.edge}"`
    + ` stroke-width="1.5"/><rect fill="${K.display}" x="${px + 18}" y="${y + 40}"`
    + ` width="${pw - 36}" height="34" rx="3"/>`
    + `<text x="${px + pw / 2}" y="${y + 64}" fill="${K.text}" font-family="monospace"`
    + ' font-size="20" text-anchor="middle">0:30</text>'
    + [0, 1, 2].map(i => `<circle cx="${px + pw / 2}" cy="${y + 120 + i * 55}" r="12"`
      + ` fill="none" stroke="${K.knob}" stroke-width="2"/>`).join('')
    + `<rect fill="none" stroke="${K.knob}" stroke-width="2" x="${px + pw / 2 - 28}"`
    + ` y="${y + h - 60}" width="56" height="26" rx="4"/>`;
}
/** how a component of a type is drawn: a front and its handle, an oven, a microwave, a box */
function drawnAs(type: string): (shown: Shown, y: number) => string {
  if (type === 'cabinet' || type === 'drawer') {
    return (shown, y) => front(shown, y) + handle(shown, y);
  }
  if (type === 'oven') return oven;
  if (type === 'microwave') return microwave;
  return (shown, y) => box(shown.x, y, shown.width, shown.height, shown.color);
}
/** a product's colour, as a drawing shows it: its look's (none: none) */
const colourOf = (product: Product | undefined): string | undefined => {
  const look = product?.look;
  return look && look.finish !== 'tile' ? look.color : undefined;
};

function elevationOf(built: Cabinets, file: CabinetsFile, catalog: Catalog): string {
  const lengthOf = (columns: readonly (readonly [number, number])[]): number =>
    Math.max(0, ...columns.map(column => column[1]));
  const groups = built.layout.groups.filter(group => lengthOf(group.columns) > 0);
  const startOf = new Map<number, number>();
  let x = 0;
  for (const group of groups) {
    startOf.set(group.group, x);
    x += lengthOf(group.columns) + DRAW.groupGap;
  }
  const height = Math.max(0, ...groups.flatMap(group => group.components.map(item => item.h[1])));
  if (!groups.length || height <= 0) return '';
  const product = (use: string): Product | undefined => {
    const key = Object.entries(file.materials).find(([each]) => each === use)?.[1];
    try {
      return key === undefined ? undefined : catalog.product(key);
    } catch {
      return undefined;
    }
  };
  const cabinetBoard = product('cabinet');
  let rail = 0;
  try {
    rail = cabinetBoard?.kind('board').frameWidth ?? 0;
  } catch {
    rail = 0;
  }
  const m = DRAW.margin;
  const items = groups.flatMap(group => group.components.map((item: Placement) => {
    const width = item.x[1] - item.x[0];
    const high = item.h[1] - item.h[0];
    const made = built.making.fronts.find(each => each.component === item);
    const own = item.tags.includes('open') ? product('carcass') : product(item.type);
    const shown: Shown = { x: item.x[0] + (startOf.get(group.group) ?? 0), width,
      height: high, handle: item.handle ?? '', rail, color: colourOf(own) ?? DRAW.empty };
    const gaps = made && item.gaps ? [item.gaps.left, item.gaps.right, item.gaps.top,
      item.gaps.bottom].join(':') : '';
    const data: readonly (readonly [string, string | number])[] = [['g', item.group],
      ['c', item.column], ['s', item.span], ['type', item.type], ['tags', item.tags.join(' ')],
      ['k', item.carcass ?? ''], ['w', width], ['h', high],
      ['fw', made ? made.x[1] - made.x[0] : ''], ['fh', made ? made.h[1] - made.h[0] : ''],
      ['gaps', gaps], ['note', item.note ?? '']];
    return `<g class="item" ${data.map(([key, value]) =>
      `data-${key}="${escaped(String(value))}"`).join(' ')}>`
      + `${drawnAs(item.type)(shown, height - item.h[1])}</g>`;
  })).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m}`
    + ` ${x - DRAW.groupGap + 2 * m} ${height + 2 * m}" role="img" aria-label="The fronts">`
    + `${items}</svg>`;
}

function describe(drawn: Drawn): string {
  const parts = [cabinets.placeLabel(Number(drawn.g), Number(drawn.c), Number(drawn.s)),
    drawn.k, [drawn.type ?? '', ...(drawn.tags ? drawn.tags.split(' ') : [])].map(ui.words)
      .join(', '), `${drawn.w ?? ''} × ${drawn.h ?? ''}`];
  if (drawn.fw) parts.push(`front ${drawn.fw} × ${drawn.fh ?? ''}`);
  if (drawn.gaps) parts.push(`gaps ${drawn.gaps}`);
  parts.push(drawn.note);
  return parts.filter(Boolean).join(' · ');
}

function materialsOf(file: CabinetsFile, catalog: Catalog): readonly MaterialRow[] {
  return cabinets.vocabulary.uses.flatMap(use => {
    const key = file.materials[use];
    if (key === undefined) return [];
    let product: Product | undefined;
    let thickness = 0;
    let size = '? × ? × ?';
    let lacquered = false;
    try {
      product = catalog.product(key);
      const board = product.kind('board');
      thickness = board.thickness;
      lacquered = board.lacquered;
      size = [board.length, board.depth, board.thickness].map(value => value ?? '?').join(' × ');
    } catch {
      /* not a board of the library: the cabinets say so */
    }
    return [{ use, key, name: product?.name ?? key, size, color: colourOf(product) ?? '',
      lacquered, thickness }];
  }).sort((a, b) => b.thickness - a.thickness)
    .map(({ use, key, name, size, color, lacquered }) =>
      ({ use, key, name, size, color, lacquered }));
}

/* ================= THE SCREEN ================= */

/** the tables' columns: fixed (characters), a share of the room left (least, most) */
const COLUMNS: { readonly [table: string]: readonly { readonly fix?: number;
  readonly share?: number; readonly min?: number; readonly max?: number }[] } = {
  materials: [{ share: 3, min: 18, max: 44 }, { fix: 17 }, { fix: 6 }, { fix: 7 },
    { share: 2, min: 11 }],
  groups: [{ fix: 5 }, { share: 1, min: 9 }, { fix: 6 }, { fix: 5 }, { fix: 2 }],
  columns: [{ fix: 5 }, { fix: 6 }, { fix: 3 }],
  components: [{ fix: 5 }, { fix: 4 }, { fix: 4 }, { share: 2, min: 8 }, { share: 2, min: 8 },
    { fix: 7 }, { fix: 6 }, { fix: 7 }, { fix: 7 }, { fix: 5 }, { fix: 5 }, { fix: 5 },
    { fix: 5 }, { share: 3, min: 4 }, { fix: 3 }],
  notes: [{ share: 1, min: 10, max: 22 }, { share: 2 }, { share: 3 }, { fix: 3 }],
  issues: [{ fix: 10 }, { share: 1 }]
};
const del = (list: string): string => '<button type="button" class="del" title="Delete the row"'
  + ` aria-label="Delete the row" @click="${list}.splice(i, 1)"></button>`;
const add = (list: string): string => '<button type="button" class="add"'
  + ` title="Insert a row below (a copy of this one)" @click="insert('${list}', i)">+</button>`;
/** a component's row moved: before (↑) or after (↓) its neighbour */
const up = '<button type="button" class="move" title="Move the row up" aria-label="Move the row'
  + ' up" :disabled="i === 0" @click="move(i, -1)">↑</button>';
const down = '<button type="button" class="move" title="Move the row down" aria-label="Move the'
  + ' row down" :disabled="i === components.length - 1" @click="move(i, 1)">↓</button>';
const num = (field: string, least: number | undefined = 0, placeholder = ''): string =>
  `<td class="n"><input type="number"${least === undefined ? '' : ` min="${least}"`} step="1"`
  + `${placeholder ? ` placeholder="${placeholder}"` : ''} x-model="r.${field}"></td>`;
const pick = (mode: string, label: string, title: string): string =>
  `<button type="button" class="pick" title="${title}" @click="openPicker(r, $event, '${mode}')"`
  + ` x-text="${label}"></button>`;

ui.part('cabinet', '<div id="design" aria-label="Cabinet" x-show="mode === \'cabinets\'" x-cloak'
  + ' x-data="cabinetDesign(cabinetHost)" x-effect="mode === \'cabinets\' && room'
  + ' && edit(room.id)">\n'
  + '  <p class="status" :class="{ error: status.error }" x-show="status.text"'
  + ' x-text="status.text"></p>\n'
  + '  <div class="cols">\n'
  + '    <div><div class="sheetwrap"><table class="sheet edit" x-ref="materials">'
  + '<tr class="title"><td colspan="5">Materials</td></tr>\n'
  + '      <tr class="head"><td>Name</td><td title="As bought: length × width × thickness (mm);'
  + ' ? where the library does not give it">Size</td><td>Colour</td>'
  + '<td title="Lacquered (satin)">Lacquer</td><td title="Where it is used: the file\'s'
  + ' materials">Used for</td></tr>\n'
  + '      <template x-for="m in materials" :key="m.use"><tr><td x-text="m.name"'
  + ' :title="m.key"></td><td class="n" x-text="m.size"></td>\n'
  + '        <td class="c"><i class="swatch" :style="\'background:\' + m.color"'
  + ' :title="m.color"></i></td><td class="c" x-text="m.lacquered ? \'✓\' : \'\'"></td>'
  + '<td x-text="words(m.use)"></td></tr></template>\n'
  + '    </table></div></div>\n'
  + '    <div>\n'
  + '      <div class="sheetwrap"><table class="sheet edit" x-ref="groups"><tr class="title">'
  + '<td colspan="5">Groups</td></tr>\n'
  + '        <tr class="head"><td>Group</td><td>Name</td><td title="The carcasses\' backs from'
  + ' the wall (empty: settings.carcass.backFromWall); an island: from its worktop\'s back">'
  + 'Offset</td><td title="The carcasses\' depth in this group (empty: settings.carcass.depth)">'
  + 'Depth</td><td></td></tr>\n'
  + '        <template x-for="(r, i) in groups" :key="r.id"><tr data-row'
  + ' :class="design.flags.groups[i]">\n'
  + `          ${num('group', 1)}<td><input type="text" spellcheck="false" x-model="r.name">`
  + `</td>${num('offset', undefined, '—')}${num('depth', 1, '—')}<td class="actions">`
  + `${del('groups')}</td></tr></template>\n`
  + '      </table></div>\n'
  + '      <div class="sheetwrap tall" @scroll="picker.row = undefined"><table class="sheet edit"'
  + ' x-ref="columns"><tr class="title"><td colspan="3">Columns</td></tr>\n'
  + '        <tr class="head"><td>Group</td><td>Width</td><td></td></tr>\n'
  + '        <template x-for="(r, i) in columns" :key="r.id"><tr data-row'
  + ` :class="design.flags.columns[i]">${num('group', 1)}${num('width')}<td class="actions">`
  + `${add('columns')}${del('columns')}</td></tr></template>\n`
  + '      </table></div>\n'
  + '    </div>\n'
  + '    <div class="wide"><div class="sheetwrap tall" @scroll="picker.row = undefined">'
  + '<table class="sheet edit" x-ref="components"><tr class="title"><td colspan="15">'
  + 'Components</td></tr>\n'
  + '      <tr class="head"><td>Group</td><td>Col.</td><td>Span</td><td title="What it is: it'
  + ' decides what is built">Type</td><td title="More about it; the list depends on the type">'
  + 'Tags</td><td title="The carcass\'s name: the components with the same name make one'
  + ' carcass (empty: none)">Carcass</td>'
  + '<td>Height</td><td title="Where the handle sits on the front">Handle</td><td title="The'
  + ' door\'s hinges\' side">Hinges</td><td title="The front\'s gap on the left (mm)">Gap L</td>'
  + '<td title="On the right">Gap R</td><td title="At the top">Gap T</td><td title="At the'
  + ' bottom">Gap B</td>'
  + '<td>Note</td><td></td></tr>\n'
  + '      <template x-for="(r, i) in components" :key="r.id"><tr data-row'
  + ' :class="design.flags.components[i]">\n'
  + `        ${num('group', 1)}${num('column', 1)}${num('span', 1)}\n`
  + `        <td>${pick('type', "r.type ? words(r.type) : '—'", 'Pick the type')}</td>\n`
  + '        <td><template x-if="tagsOf(r.type).length || r.tags">'
  + `${pick('tags', "r.tags ? r.tags.split(' ').map(words).join(', ') : ''", 'Add or remove tags')}`
  + '</template></td>\n'
  + '        <td><input type="text" spellcheck="false" placeholder="—" x-model="r.carcass"></td>'
  + `${num('height')}\n`
  + `        <td><template x-if="isFront(r)">${pick('handle', "r.handle || ''",
    'Where the handle sits')}</template></td>\n`
  + `        <td><template x-if="isFront(r)">${pick('hinge', "r.hinge || ''",
    'The hinges\' side')}</template></td>\n`
  + `        ${num('gapLeft')}${num('gapRight')}${num('gapTop')}${num('gapBottom')}`
  + '<td><input type="text" x-model="r.note"></td>\n'
  + `        <td class="actions">${up}${down}${add('components')}`
  + `${del('components')}</td>`
  + '</tr></template>\n'
  + '    </table></div></div>\n'
  + '  </div>\n'
  + '  <div class="sheetwrap"><table class="sheet edit" x-ref="issues"><tr class="title">'
  + '<td colspan="2">Issues</td></tr>\n'
  + '    <tr class="head"><td>Where</td><td>Issue</td></tr>\n'
  + '    <template x-for="(m, k) in design.issues" :key="k"><tr>'
  + '<td x-text="m.where || \'\'"></td><td x-text="m.text"></td>'
  + '</tr></template>\n'
  + '    <tr class="empty" x-show="!design.issues.length"><td></td><td>No issues.</td></tr>\n'
  + '  </table></div>\n'
  + '  <div class="sheetwrap drawing" x-ref="drawing" @mousemove="hover($event)"'
  + ' @mouseleave="tip.show = false"><div class="title">Drawing</div>\n'
  + '    <div x-html="design.svg || \'<p class=&quot;note&quot;>Nothing to draw yet: groups,'
  + ' columns and components in the tables above.</p>\'"></div>\n'
  + '    <div id="tip" x-show="tip.show" x-cloak :style="\'left:\' + tip.x + \'px; top:\''
  + ' + tip.y + \'px\'" x-text="tip.text"></div></div>\n'
  + '  <div class="sheetwrap"><table class="sheet edit" x-ref="notes"><tr class="title">'
  + '<td colspan="4">Notes</td></tr>\n'
  + '    <tr class="head"><td>Name</td><td>Description</td><td>Details</td><td></td></tr>\n'
  + '    <template x-for="(r, i) in notes" :key="r.id"><tr data-row'
  + ' :class="empty.notes(r) ? \'empty\' : \'\'">\n'
  + '      <td><textarea rows="1" x-model="r.name"></textarea></td><td><textarea rows="1"'
  + ' x-model="r.description"></textarea></td><td><textarea rows="1" x-model="r.details">'
  + '</textarea></td>\n'
  + `      <td class="actions">${add('notes')}${del('notes')}</td></tr></template>\n`
  + '  </table></div>\n'
  + '  <div class="picker" :class="{ one: picker.mode !== \'type\' }" x-show="picker.row"'
  + ' x-cloak :style="\'left:\' + picker.x + \'px; top:\' + picker.y + \'px\'"\n'
  + '       @click.outside="if (!$event.target.closest(\'.pick\')) picker.row = undefined"'
  + ' @keydown.escape.window="picker.row = undefined">\n'
  + '    <div class="title" x-text="picker.mode"></div>\n'
  + '    <template x-for="o in pickerOptions" :key="o.key"><label><input'
  + ' :type="o.many ? \'checkbox\' : \'radio\'" name="pick" :checked="o.on" @change="o.pick()">'
  + ' <span x-text="o.name"></span></label></template>\n'
  + '  </div>\n'
  + '</div>');

/** a room's file as its tables left it, while the page is open */
const DRAFTS = new Map<string, CabinetsFile>();
/** a picker's choices: none, then the sides */
const PICK_SIDES: { readonly [mode: string]: readonly string[] } =
  { handle: ['', ...HANDLE_SIDES], hinge: ['', ...HINGE_SIDES] };
/** a choice of the picker: its key, its name, one of many, picked, what picking does */
interface PickerOption {
  readonly key: string;
  readonly name: string;
  readonly many?: true;
  readonly on: boolean;
  pick(): void;
}
/** the picker's place, its row, what it picks */
interface Picker {
  row: ComponentRow | undefined;
  mode: string;
  x: number;
  y: number;
}
const TABLES: readonly (keyof Rows)[] = ['groups', 'columns', 'components', 'notes'];

/** the Cabinet mode's part: the room opened, its file and tables, the drawing, the picker */
function cabinetDesign(host: CabinetHost): AlpineComponent<{
  words: (key: string) => string;
  empty: CabinetTables['empty'];
  opened: { readonly id: string; readonly name: string; readonly ceilingHeight: number;
    readonly file: CabinetsFile } | undefined;
  base: CabinetsFile | undefined;
  materials: readonly MaterialRow[];
  groups: GroupRow[];
  columns: ColumnRow[];
  components: ComponentRow[];
  notes: NoteRow[];
  design: Design;
  picker: Picker;
  tip: { show: boolean; x: number; y: number; text: string };
  status: { text: string; error: boolean };
  watching: boolean;
  fitted: boolean;
  timer: number;
  loading: string;
  edit(id: string): Promise<void>;
  redraw(): void;
  setFile(file: CabinetsFile): void;
  keepEmpty(table: keyof Rows): void;
  insert(table: keyof Rows, i: number): void;
  move(i: number, step: -1 | 1): void;
  isFront(row: ComponentRow): boolean;
  tagsOf(type: string): readonly Tag[];
  writeTags(row: ComponentRow, tags: readonly string[]): void;
  setType(row: ComponentRow, type: string): void;
  readonly pickerOptions: readonly PickerOption[];
  openPicker(row: ComponentRow, event: MouseEvent, mode: string): void;
  hover(event: MouseEvent): void;
  say(text: string, error?: boolean): void;
  exportFile(): void;
  showIn3d(): Promise<void>;
  back(): void;
}> {
  return {
    words: ui.words,
    empty: EMPTY,
    opened: undefined,
    base: undefined,
    materials: [],
    groups: [],
    columns: [],
    components: [],
    notes: [],
    design: { file: undefined, flags: { groups: [], columns: [], components: [] }, issues: [],
      svg: '' },
    picker: { row: undefined, mode: 'type', x: 0, y: 0 },
    tip: { show: false, x: 0, y: 0, text: '' },
    status: { text: '', error: false },
    watching: false,
    fitted: false,
    timer: 0,
    loading: '',
    /** the room's file into the tables (its draft, if left one); once the watchers */
    async edit(id) {
      if (this.opened?.id === id || this.loading === id) return;
      this.loading = id;
      const room = await host.open();
      if (!room || room.id !== id) {
        this.loading = '';
        return;
      }
      let file: CabinetsFile;
      try {
        file = await cabinets.read(new URL(`../../data/room/${id}.cabinets.json`, import.meta.url));
      } catch (error) {
        this.loading = '';
        this.say(String(error), true);
        return;
      }
      this.loading = '';
      if (this.opened && this.design.file) DRAFTS.set(this.opened.id, this.design.file);
      this.opened = { ...room, file };
      this.setFile(DRAFTS.get(id) ?? file);
      this.say(DRAFTS.has(id) ? 'The tables as you left them; Back to the file reads the'
        + ' repo\'s.' : '');
      if (!this.watching) {
        this.watching = true;
        const actions: CabinetActions = { exportFile: () => this.exportFile(),
          showIn3d: () => this.showIn3d(), back: () => this.back() };
        host.ready(actions);
        /* Alpine watches a table deep: any cell changed */
        for (const table of TABLES) {
          this.$watch(table, () => {
            this.keepEmpty(table);
            this.redraw();
          });
        }
      }
      this.redraw();
      /* each table fitted to its box, again whenever the box's width changes (as Documents') */
      if (!this.fitted) {
        void this.$nextTick(() => {
          this.fitted = true;
          for (const [name, columns] of Object.entries(COLUMNS)) {
            const table = this.$refs[name];
            const box = table?.parentElement;
            if (!(table instanceof HTMLTableElement) || !box) continue;
            const fit = (): void => ui.setColumns(table, columns, box.clientWidth);
            new ResizeObserver(() => requestAnimationFrame(fit)).observe(box);
            void document.fonts.ready.then(fit);
          }
        });
      }
    },
    redraw() {
      const catalog = host.catalog();
      if (this.base && catalog && this.opened) {
        this.design = designOf(this.base, { groups: this.groups, columns: this.columns,
          components: this.components, notes: this.notes }, catalog, this.opened.ceilingHeight);
      }
    },
    setFile(file) {
      this.base = file;
      const catalog = host.catalog();
      this.materials = catalog ? materialsOf(file, catalog) : [];
      const rows = rowsOf(file);
      this.groups = rows.groups;
      this.columns = rows.columns;
      this.components = rows.components;
      this.notes = rows.notes;
      for (const table of TABLES) this.keepEmpty(table);
    },
    /** an empty row last, one only */
    keepEmpty(table) {
      const keep = <Row>(list: Row[], empty: (row: Row) => boolean, make: () => Row): void => {
        const last = list[list.length - 1];
        if (!last || !empty(last)) list.push(make());
        for (let end = list[list.length - 1], before = list[list.length - 2];
          end && before && empty(end) && empty(before);
          end = list[list.length - 1], before = list[list.length - 2]) list.pop();
      };
      if (table === 'groups') keep(this.groups, EMPTY.groups, () => ROW.groups());
      if (table === 'columns') keep(this.columns, EMPTY.columns, () => ROW.columns());
      if (table === 'components') keep(this.components, EMPTY.components, () => ROW.components());
      if (table === 'notes') keep(this.notes, EMPTY.notes, () => ROW.notes());
    },
    /** a component's row swapped with the one before (−1) or after (1) it */
    move(i, step) {
      const row = this.components[i];
      const other = this.components[i + step];
      if (row === undefined || other === undefined) return;
      const pair = step < 0 ? [row, other] : [other, row];
      this.components.splice(Math.min(i, i + step), 2, ...pair);
    },
    /** a new row below: a copy (a component without its note), an empty note */
    insert(table, i) {
      if (table === 'notes') {
        this.notes.splice(i + 1, 0, ROW.notes());
        return;
      }
      if (table === 'groups') {
        const row = this.groups[i];
        if (row) this.groups.splice(i + 1, 0, { ...row, id: nextId++ });
      }
      if (table === 'columns') {
        const row = this.columns[i];
        if (row) this.columns.splice(i + 1, 0, { ...row, id: nextId++ });
      }
      if (table === 'components') {
        const row = this.components[i];
        if (row) this.components.splice(i + 1, 0, { ...row, id: nextId++, note: '' });
      }
    },
    isFront: row => isFront(row.type),
    tagsOf: type => TAG_NAMES.filter(tag => TAGS[tag].some(each => each === type)),
    /** the tags in the vocabulary's order, so the file stays stable; unknown ones at the end */
    writeTags(row, tags) {
      row.tags = [...TAG_NAMES.filter(tag => tags.includes(tag)),
        ...tagsOfCell(row.tags).unknown].join(' ');
    },
    /** a new type keeps the tags it takes; a handle, hinges and gaps are a front's */
    setType(row, type) {
      row.type = type;
      this.writeTags(row, tagsOfCell(row.tags).known.filter(tag =>
        TAGS[tag].some(each => each === type)));
      if (!isFront(type)) {
        Object.assign(row, { handle: '', hinge: '', gapLeft: '', gapRight: '', gapTop: '',
          gapBottom: '' });
      }
    },
    get pickerOptions(): readonly PickerOption[] {
      const { row, mode } = this.picker;
      if (!row) return [];
      if (mode === 'type') {
        return TYPES.map(type => ({ key: type, name: ui.words(type), on: row.type === type,
          pick: () => {
            this.setType(row, type);
            this.picker.row = undefined;
          } }));
      }
      if (mode === 'tags') {
        const on = tagsOfCell(row.tags).known;
        return this.tagsOf(row.type).map(tag => ({ key: tag, name: ui.words(tag), many: true,
          on: on.includes(tag), pick: () => this.writeTags(row, on.includes(tag)
            ? on.filter(each => each !== tag) : [...on, tag]) }));
      }
      return (PICK_SIDES[mode] ?? []).map(side => ({ key: side || 'none', name: side || 'none',
        on: (mode === 'handle' ? row.handle : row.hinge) === side, pick: () => {
          if (mode === 'handle') row.handle = side;
          else row.hinge = side;
          this.picker.row = undefined;
        } }));
    },
    /** the picker below its cell, or above it when there is no room */
    openPicker(row, event, mode) {
      if (this.picker.row === row && this.picker.mode === mode) {
        this.picker.row = undefined;
        return;
      }
      const { currentTarget } = event;
      if (!(currentTarget instanceof HTMLElement)) return;
      const rect = currentTarget.getBoundingClientRect();
      const high = mode === 'type' ? 220 : mode === 'tags' ? 40 + 30 * this.tagsOf(row.type).length
        : mode === 'handle' ? 190 : 120;
      this.picker = { row, mode, x: Math.min(rect.left, innerWidth - 260),
        y: rect.bottom + high < innerHeight ? rect.bottom + 2 : Math.max(4, rect.top - high - 2) };
    },
    hover(event) {
      const { target } = event;
      const item = target instanceof Element ? target.closest('.item') : null;
      const drawing = this.$refs.drawing;
      if (!(item instanceof HTMLElement) && !(item instanceof SVGElement) || !drawing) {
        this.tip.show = false;
        return;
      }
      const rect = drawing.getBoundingClientRect();
      this.tip = { show: true, x: event.clientX - rect.left + 15, y: event.clientY - rect.top - 35,
        text: describe({ ...item.dataset }) };
    },
    say(text, error = false) {
      clearTimeout(this.timer);
      this.status = { text, error };
      if (text && !error) {
        this.timer = window.setTimeout(() => {
          this.status = { text: '', error: false };
        }, 5000);
      }
    },
    exportFile() {
      if (!this.opened || !this.design.file) {
        this.say('Nothing to export.', true);
        return;
      }
      const name = `${this.opened.id}.cabinets.json`;
      const count = this.design.issues.length;
      ui.download(cabinets.stringify(this.design.file), 'application/json', name);
      this.say(`Downloaded ${name}${count ? ` with ${count} ${count === 1 ? 'issue' : 'issues'}`
        + ' in the data' : ''}: put it in data/room/ with git.`, count > 0);
    },
    async showIn3d() {
      if (!this.opened || !this.design.file) return;
      const why = await host.show(this.opened.id, this.design.file);
      const count = this.design.issues.length;
      if (why) this.say(why, true);
      else {
        this.say(`Shown in 3D until the page is loaded again${count ? ` (${count} ${count === 1
          ? 'issue' : 'issues'} in the data)` : ''}; Export downloads the file.`, count > 0);
      }
    },
    back() {
      if (!this.opened) return;
      DRAFTS.delete(this.opened.id);
      this.setFile(this.opened.file);
      this.say('The file as the repo has it.');
    }
  };
}
ui.component('cabinetDesign', cabinetDesign);

export const cabinetTables: CabinetTables = {
  empty: EMPTY, rowsOf, fileOf, designOf, elevationOf, describe, materialsOf
};
