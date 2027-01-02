// ts/src/room/docs.ts: room/docs, implemented. Its contract: api/room/docs.d.ts.
//
// In sections: the docs file; the cut list's rows; the sources; a quantity; the sheets (Cut
// list, Estimate, Notes); the module.

import * as v from 'valibot';
import type { Check } from '../../api/core/hierarchy.js';
import type { Fields } from '../../api/core/json.js';
import type { Column, Counted, Row, Sheet, SheetLink } from '../../api/core/sheet.js';
import type { Catalog, Options, Product } from '../../api/library/catalog.js';
import type { Room } from '../../api/room/assembly.js';
import type { CabinetsFile, Cutout, Edge, Piece, PieceKind } from '../../api/room/cabinets.js';
import type {
  Block, Category, DocsFile, DocsNote, FrontName, Item, Quantity, RoomDocs, RoomSheets, Term
} from '../../api/room/docs.js';
import { json } from '../core/json.js';
import { cabinets } from './cabinets.js';

/* ================= THE DOCS FILE ================= */

const FORMAT = 'docs';
const VERSION = 5;
const text = v.string();
const number = v.number();
const optional = v.exactOptional;
const TERM = v.union([text, number, v.array(v.union([text, number]))]);
const QUANTITY = v.strictObject({ of: v.array(TERM), times: optional(v.array(TERM)),
  allowance: optional(TERM), per: optional(TERM), up: optional(number) } satisfies
  Fields<Quantity>);
const ITEM = v.strictObject({ id: text, product: optional(text),
  options: optional(v.record(text, text)), material: optional(v.picklist(cabinets.vocabulary.uses)),
  name: optional(text), spec: optional(text), use: optional(text),
  quantity: v.union([number, QUANTITY]) } satisfies Fields<Item>);
const NOTE = v.strictObject({ topic: text,
  description: optional(text), assumed: optional(text), decide: optional(text),
  links: optional(v.array(v.strictObject({ name: text, url: text }))) } satisfies
  Fields<DocsNote>);
const DOCS_FILE = v.strictObject({
  page: v.strictObject({ heading: text, info: text, excluded: v.array(text) }),
  params: v.strictObject({ waste: number, sheet: number, sheetLabel: text, reserve: number }),
  rates: v.record(text, number),
  fronts: v.array(v.strictObject({ type: text, tags: optional(v.array(text)),
    name: text } satisfies Fields<FrontName>)),
  cutList: v.strictObject({ title: text, note: text }),
  blocks: v.array(v.strictObject({ id: text, code: text, title: text,
    heads: optional(v.tuple([text, text, text, text])),
    cut: optional(v.literal(true)) } satisfies Fields<Block>)),
  categories: v.array(v.strictObject({ name: text, appliances: optional(v.literal(true)),
    items: v.array(ITEM) } satisfies Fields<Category>)),
  notes: v.array(v.strictObject({ name: text, notes: v.array(NOTE) }))
} satisfies Fields<DocsFile>);

const read = (url: URL): Promise<DocsFile> =>
  json.read(url, FORMAT, VERSION, `room: ${url.pathname.split('/').pop() ?? ''}`, DOCS_FILE);

/* ================= THE CUT LIST'S ROWS ================= */

/** a block of its own for these kinds of part; every other part: by its board (its use's) */
const BLOCK_OF: { readonly [kind in PieceKind]?: string } = {
  front: 'fronts', strip: 'strips', plinth: 'plinths', frontPanel: 'frontPanels',
  islandBackPanel: 'frontPanels', wallPanel: 'wallPanels', plasterboard: 'plaster',
  worktop: 'worktops', endPanel: 'endPanels'
};
const OWN_BLOCKS: ReadonlySet<string> = new Set(Object.values(BLOCK_OF));
/** a cut-out's code on the cut list, its name; in the legend's order */
const CUTOUT: { readonly [purpose in Cutout['purpose']]: readonly [string, string] } = {
  sink: ['CS', 'sink cut-out'], hob: ['CH', 'hob cut-out'], basin: ['CB', 'basin hole'] };

/** the same parts together: its name, sizes, edges (along its first size: 0), lacquer; how
    many, where, its cut-outs' lines */
interface CutRow {
  readonly name: string;
  readonly a: number;
  readonly b: number;
  readonly edges: readonly Edge[];
  readonly lacquer?: Piece['lacquer'];
  readonly count: number;
  readonly where: string;
  readonly cutouts: readonly string[];
}

const edgeLength = (edges: readonly Edge[]): number =>
  edges.reduce((sum, edge) => sum + edge.length, 0);
/** a cut-out as its line: CS 680×420 @ 110x20, unbroken */
const cutoutLine = (cutout: Cutout): string => `${CUTOUT[cutout.purpose][0]} ${cutout.round
  ? `Ø${cutout.size[0]}` : `${cutout.size[0]}×${cutout.size[1]}`} @ ${cutout.on[0]}x${
  cutout.on[1]}`.replace(/ /g, '\u00a0');

/** parts of one name, size, banding and lacquer together, a row each */
function together(parts: readonly { readonly piece: Piece; readonly name: string }[]): CutRow[] {
  const rows = new Map<string, { first: Piece; name: string; count: number;
    where: Map<string, number>; cutouts: Set<string> }>();
  for (const { piece, name } of parts) {
    const key = JSON.stringify([name, piece.size, piece.edges, piece.lacquer ?? '']);
    const row = rows.get(key) ?? { first: piece, name, count: 0, where: new Map(),
      cutouts: new Set() };
    row.count++;
    const at = piece.carcass ?? piece.place;
    row.where.set(at, (row.where.get(at) ?? 0) + 1);
    for (const cutout of piece.cutouts) row.cutouts.add(cutoutLine(cutout));
    rows.set(key, row);
  }
  return [...rows.values()].map(({ first, name, count, where, cutouts }) => ({
    name, a: first.size[0], b: first.size[1], edges: first.edges,
    ...(first.lacquer ? { lacquer: first.lacquer } : {}), count,
    where: [...where].map(([at, times]) => (times > 1 ? `${at} ×${times}` : at)).join(', '),
    cutouts: [...cutouts] }));
}
/** the longer side first, its edges turned with it */
const longFirst = (row: CutRow): CutRow => (row.a >= row.b ? row : { ...row, a: row.b,
  b: row.a, edges: row.edges.map(edge => ({ ...edge, along: edge.along === 0 ? 1 : 0 })) });
/** by name, then the longest first */
const sorted = (rows: CutRow[]): CutRow[] => rows.sort((x, y) => x.name.localeCompare(y.name)
  || y.a - x.a || y.b - x.b);
/** how many finished edges along its length and its width: lacquered, else banded */
function edgesAlong(row: CutRow): readonly [number, number] {
  const { lacquer } = row;
  if (lacquer) return row.a >= row.b ? [lacquer.long, lacquer.short]
    : [lacquer.short, lacquer.long];
  return [row.edges.filter(edge => edge.along === 0).length,
    row.edges.filter(edge => edge.along === 1).length];
}

/* ================= THE SOURCES ================= */

/** every number of a record by its dotted path ('drawers.drawer') */
function flatten(prefix: string, value: unknown, into: Map<string, number>): void {
  if (typeof value === 'number') into.set(prefix, value);
  else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    for (const [key, each] of Object.entries(value)) {
      flatten(prefix ? `${prefix}.${key}` : key, each, into);
    }
  }
}

/** a term's value and its formula's text */
interface Valued {
  readonly value: number;
  readonly formula: string;
}
const given = (value: number): Valued => ({ value, formula: String(value) });

/* ================= A QUANTITY ================= */

const roundUp = (value: number, digits: number): number => {
  const scale = 10 ** digits;
  return Math.sign(value) * Math.ceil(Math.abs(value) * scale - 1e-9) / scale;
};
const round2 = (value: number): number =>
  Math.sign(value) * Math.round(Math.abs(value) * 100) / 100;

/** a quantity's value and formula: (the sum of) its terms, times its factors, times 1 + its
    allowance, over its per, rounded up */
function counted(quantity: Quantity, term: (each: Term) => Valued): Valued {
  const terms = quantity.of.map(term);
  let value = terms.reduce((sum, each) => sum + each.value, 0);
  let formula = terms.map(each => each.formula).join('+') || '0';
  const more = quantity.times !== undefined || quantity.allowance !== undefined
    || quantity.per !== undefined;
  if (more && terms.length > 1) formula = `(${formula})`;
  for (const factor of (quantity.times ?? []).map(term)) {
    value *= factor.value;
    formula += `*${factor.formula}`;
  }
  if (quantity.allowance !== undefined) {
    const allowance = term(quantity.allowance);
    value *= 1 + allowance.value;
    formula += `*(1+${allowance.formula})`;
  }
  if (quantity.per !== undefined) {
    const per = term(quantity.per);
    value /= per.value;
    formula += `/${per.formula}`;
  }
  if (quantity.up !== undefined) {
    value = roundUp(value, quantity.up);
    formula = `ROUNDUP(${formula},${quantity.up})`;
  }
  return { value, formula };
}

/* ================= THE SHEETS ================= */

const MONEY = '#,##0.00';
const CUT_COLUMNS: readonly Column[] = [{ width: 9, fix: 6 },
  { width: 40, share: 2, min: 9, max: 36 }, { width: 12, fix: 6 }, { width: 6, fix: 3 },
  { width: 12, fix: 6 }, { width: 6, fix: 3 }, { width: 10, fix: 6, digits: 3, format: '0.000' },
  { width: 8, fix: 5 }, { width: 15, fix: 7, digits: 2, format: '0.00' },
  { width: 12, fix: 6, digits: 2, format: '0.00' }, { width: 34, fix: 21 },
  { width: 14, share: 1, min: 8, max: 24 }];
const ESTIMATE_COLUMNS: readonly Column[] = [{ width: 5, fix: 4 }, { width: 36, share: 3 },
  { width: 40, share: 3 }, { width: 30, share: 3 }, { width: 10, fix: 8 }, { width: 6, fix: 5 },
  { width: 13, fix: 10, digits: 2, format: MONEY }, { width: 14, fix: 10, digits: 2,
    format: MONEY }, { width: 50, share: 4 }];
const NOTES_COLUMNS: readonly Column[] = [{ width: 6, fix: 3 }, { width: 34, share: 2, max: 40 },
  { width: 70, share: 5 }, { width: 42, share: 2 }, { width: 40, share: 4 }];
const HEADS: readonly [string, string, string, string] = ['Part', 'Length', 'Width', 'Qty'];
/** a sum of a column's rows */
const sumOf = (rows: readonly Row[], column: number, letter: string, first: number,
  last: number): Counted => ({
  value: rows.slice(first - 1, last).reduce((sum, row) => {
    const cell = row.cells[column];
    return sum + (typeof cell === 'object' && 'value' in cell ? cell.value
      : typeof cell === 'number' ? cell : 0);
  }, 0),
  formula: `SUM(${letter}${first}:${letter}${last})` });
const linksOf = (product: Product): readonly SheetLink[] => product.links.flatMap(link =>
  (link.url === undefined ? [] : [{ text: link.name, href: link.url }]));

function sheetsOf(room: Room, design: CabinetsFile, docs: DocsFile, catalog: Catalog,
  location: string): RoomSheets {
  const faults: string[] = [];
  const built = room.cabinets;
  if (built === undefined) return { sheets: [], faults: ['no cabinets assembled'] };
  const { pieces, fronts, counts } = built.making;
  const product = (key: string, options?: Options): Product | undefined => {
    try {
      return catalog.product(key, options);
    } catch (error) {
      faults.push(`${key}: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  };

  /* ---------- the Cut list ---------- */
  const frontName = (piece: Piece): string => {
    const component = piece.component;
    if (component === undefined) return 'front';
    return docs.fronts.find(each => each.type === component.type && (each.tags === undefined
      || each.tags.some(tag => component.tags.some(own => own === tag))))?.name
      ?? component.type;
  };
  const rowsOf = (block: Block): CutRow[] => {
    if (OWN_BLOCKS.has(block.id)) {
      const parts = pieces.filter(piece => BLOCK_OF[piece.kind] === block.id).map(piece =>
        ({ piece, name: piece.kind === 'front' ? frontName(piece) : piece.name }));
      return block.id === 'fronts' ? sorted(together(parts))
        : sorted(together(parts).map(longFirst));
    }
    const board = design.materials[cabinets.vocabulary.uses.find(use => use === block.id)
      ?? 'carcass'];
    if (!cabinets.vocabulary.uses.some(use => use === block.id) || board === undefined) {
      faults.push(`blocks: ${block.id}: not a kind of part, nor a use of the design`);
      return [];
    }
    return sorted(together(pieces.filter(piece => BLOCK_OF[piece.kind] === undefined
      && piece.board === board).map(piece => ({ piece, name: piece.name }))).map(longFirst));
  };
  const cut: Row[] = [{ kind: 'title', cells: [docs.cutList.title] },
    { cells: [docs.cutList.note] }, { kind: 'category', cells: ['Labels and cut-outs'] },
    { cells: ['Label', `the code in the first column (e.g. KO-${location}-07: the block, the`
      + ' room (its floor, its number), the row; unique in the house): one code for each size'
      + ' of part – stick it on the parts when collecting them from the wholesaler'] }];
  const order = Object.keys(CUTOUT);
  const kinds = [...new Map(pieces.flatMap(piece => piece.cutouts).map(cutout =>
    [cutout.purpose + (cutout.round ? cutout.size[0] : ''), cutout])).values()]
    .sort((p, q) => order.indexOf(p.purpose) - order.indexOf(q.purpose));
  for (const cutout of kinds) {
    const [code, name] = CUTOUT[cutout.purpose];
    cut.push({ cells: [code, `${name} ${cutout.round ? `Ø${cutout.size[0]}`
      : `${cutout.size[0]} × ${cutout.size[1]}`} – worktop; x from the left end, y from the`
      + ' back (seen from the front); check the size with the maker\'s template'] });
  }
  cut.push({ cells: ['Notation', 'a cut-out: CODE width×depth @ x x y of its left back corner'
    + ' (a round one: of its centre), mm'] }, { cells: [] });
  /** each block's sums' row; its length (m) */
  const sums = new Map<string, number>();
  const lengths = new Map<string, number>();
  for (const block of docs.blocks) {
    const [part, size1, size2, many] = block.heads ?? HEADS;
    cut.push({ kind: 'category', cells: [block.title] }, { kind: 'head', cells: ['Label', part,
      `${size1} [mm]`, 'Edge', `${size2} [mm]`, 'Edge', 'm²', many, 'Banding [m]', 'Cuts [m]',
      'Cut-outs', 'Where'] });
    const first = cut.length + 1;
    const rows = rowsOf(block);
    rows.forEach((row, i) => {
      const r = cut.length + 1;
      const [alongA, alongB] = edgesAlong(row);
      const banding = Math.round(edgeLength(row.edges) * 10) / 10;
      const label = `${block.code}-${location}-${String(i + 1).padStart(2, '0')}`;
      cut.push({ cells: [label, row.name, row.a,
        alongA, row.b, alongB, { value: row.a * row.b * row.count / 1e6,
          formula: `C${r}*E${r}*H${r}/1000000` }, row.count,
        row.edges.length ? { value: banding * row.count / 1000,
          formula: `${banding}*H${r}/1000` } : undefined,
        block.cut ? { value: (row.a + row.b) * row.count / 1000,
          formula: `(C${r}+E${r})*H${r}/1000` } : undefined,
        row.cutouts.length ? row.cutouts.join('\n') : undefined, row.where] });
    });
    const last = cut.length;
    sums.set(block.id, last + 1);
    lengths.set(block.id, rows.reduce((sum, row) => sum + Math.max(row.a, row.b) * row.count,
      0) / 1000);
    cut.push({ kind: 'sum', cells: [undefined, 'Total', undefined, undefined, undefined,
      undefined, sumOf(cut, 6, 'G', first, last), sumOf(cut, 7, 'H', first, last),
      sumOf(cut, 8, 'I', first, last), sumOf(cut, 9, 'J', first, last)] }, { cells: [] });
  }

  /* ---------- the sources ---------- */
  const flat = new Map<string, number>();
  flatten('count', counts, flat);
  for (const front of fronts) {
    const length = front.drawer?.board?.runnerLength;
    if (length !== undefined) {
      const key = `count.runners.${length}`;
      flat.set(key, (flat.get(key) ?? 0) + 1);
    }
  }
  flatten('setting', design.settings, flat);
  for (const laying of room.laid) {
    const key = `tiles.${laying.where}`;
    flat.set(key, (flat.get(key) ?? 0) + laying.count.area);
  }
  const place = (block: string, column: string): string =>
    `'Cut list'!$${column}$${sums.get(block) ?? 0}`;
  const sumCell = (block: string, column: number): number => {
    const cell = cut[(sums.get(block) ?? 0) - 1]?.cells[column];
    return typeof cell === 'object' && 'value' in cell ? cell.value : Number.NaN;
  };
  const source = (name: string, where: string): Valued => {
    if (name === 'waste') return { value: docs.params.waste, formula: '$C$3' };
    if (name === 'sheet') return { value: docs.params.sheet, formula: '$C$4' };
    const measure = /^(\w+)\.(m2|cut|edge|length)$/.exec(name);
    if (measure && sums.has(measure[1] ?? '')) {
      const block = measure[1] ?? '';
      if (measure[2] === 'm2') return { value: sumCell(block, 6), formula: place(block, 'G') };
      if (measure[2] === 'edge') return { value: sumCell(block, 8), formula: place(block, 'I') };
      if (measure[2] === 'cut') return { value: sumCell(block, 9), formula: place(block, 'J') };
      return given(lengths.get(block) ?? 0);
    }
    if (name.startsWith('rate.')) {
      const rate = docs.rates[name.slice(5)];
      if (rate !== undefined) return given(rate);
    } else if (name.startsWith('count.') || name.startsWith('tiles.')) {
      return given(flat.get(name) ?? 0);   // none counted: 0
    } else if (name.startsWith('setting.')) {
      const setting = flat.get(name);
      if (setting !== undefined) return given(setting);
    }
    faults.push(`${where}: ${name}: not a source of the room`);
    return { value: Number.NaN, formula: 'NA()' };
  };
  const termOf = (where: string) => (term: Term): Valued => {
    if (typeof term === 'number') return given(term);
    if (typeof term === 'string') return source(term, where);
    const parts = term.map(each => (typeof each === 'number' ? given(each)
      : source(each, where)));
    return { value: parts.reduce((product, each) => product * each.value, 1),
      formula: parts.map(each => each.formula).join('*') };
  };

  /* ---------- the Notes ---------- */
  const notes: Row[] = [{ kind: 'title', cells: ['Notes – open questions / assumptions'] },
    { cells: [] },
    { kind: 'head', cells: ['No.', 'Topic', 'Description', 'Assumed in the estimate',
      'To decide'] }];
  let numbered = 0;
  docs.notes.forEach((section, i) => {
    notes.push({ kind: 'category', cells: [`${String.fromCharCode(65 + i)}. ${section.name}`] });
    for (const note of section.notes) {
      notes.push({ cells: [String(++numbered), note.topic, { text: note.description ?? '',
        links: (note.links ?? []).map(link => ({ text: link.name, href: link.url })) },
      note.assumed, note.decide] });
    }
  });

  /* ---------- the Estimate ---------- */
  const estimate: Row[] = [{ kind: 'title', cells: [docs.page.heading] },
    { cells: [docs.page.info] },
    { cells: ['Board waste allowance', undefined, { value: docs.params.waste, percent: true }] },
    { cells: [docs.params.sheetLabel, undefined, { value: docs.params.sheet }] }, { cells: [] },
    { kind: 'head', cells: ['No.', 'Item', 'Specification', 'Where it goes', 'Qty', 'Unit',
      'Unit price [PLN]', 'Value [PLN]', 'Price source / remarks'] }];
  const categoryRows: { readonly row: number; readonly appliances: boolean;
    readonly value: number }[] = [];
  let no = 0;
  for (const category of docs.categories) {
    const at = estimate.length;
    estimate.push({ cells: [] });
    let sum = 0;
    for (const item of category.items) {
      const n = estimate.length + 1;
      const where = `${category.name}: ${item.id}`;
      const board = item.material === undefined ? undefined : design.materials[item.material];
      if (item.material !== undefined && board === undefined) {
        faults.push(`${where}: no ${item.material} in the design's materials`);
      }
      const its = item.material !== undefined ? board === undefined ? undefined : product(board)
        : item.product === undefined ? undefined : product(item.product, item.options);
      if (item.material === undefined && item.product === undefined) {
        faults.push(`${where}: no product, no material`);
      }
      const quantity: Counted = typeof item.quantity === 'number' ? { value: item.quantity }
        : counted(item.quantity, termOf(where));
      const price = its?.price?.amount;
      const value = price === undefined ? undefined : round2(quantity.value * price);
      if (value !== undefined) sum += value;
      const name = item.material !== undefined ? item.name : its?.name ?? item.id;
      const spec = item.material !== undefined ? item.spec
        : [its?.spec, item.spec].filter(Boolean).join(', ') || undefined;
      estimate.push({ cells: [++no, name, spec, item.use, quantity, its?.unit,
        price === undefined ? undefined : { value: price },
        value === undefined ? undefined : { value, formula: `ROUND(E${n}*G${n},2)` },
        { text: '', links: its ? linksOf(its) : [] }] });
    }
    estimate[at] = { kind: 'category', cells: [undefined, category.name, undefined, undefined,
      undefined, undefined, undefined, { value: sum,
        formula: `SUM(H${at + 2}:H${Math.max(at + 2, estimate.length)})` }] };
    categoryRows.push({ row: at + 1, appliances: category.appliances === true, value: sum });
  }
  estimate.push({ cells: [] });
  const first = estimate.length + 1;
  const total = (appliances: boolean): Counted => {
    const its = categoryRows.filter(each => each.appliances === appliances);
    return { value: its.reduce((sum, each) => sum + each.value, 0),
      formula: its.map(each => `H${each.row}`).join('+') || '0' };
  };
  const furniture = total(false);
  const appliancesTotal = total(true);
  const reserve = round2(furniture.value * docs.params.reserve);
  estimate.push(
    { kind: 'sum', cells: [undefined, 'Furniture (materials) total', undefined, undefined,
      undefined, undefined, undefined, furniture] },
    { kind: 'sum', cells: [undefined, 'Appliances total', undefined, undefined, undefined,
      undefined, undefined, appliancesTotal] },
    { kind: 'sum', cells: [undefined, 'Reserve for small items / estimated prices',
      '% of the furniture', undefined, undefined, undefined,
      { value: docs.params.reserve, percent: true },
      { value: reserve, formula: `ROUND(H${first}*G${first + 2},2)` }] },
    { kind: 'grand', cells: [undefined, 'TOTAL GROSS', undefined, undefined, undefined,
      undefined, undefined, { value: furniture.value + appliancesTotal.value + reserve,
        formula: `H${first}+H${first + 1}+H${first + 2}` }] });
  if (docs.page.excluded.length) {
    estimate.push({ cells: [] }, { cells: [undefined, 'Not included'] },
      ...docs.page.excluded.map((each): Row => ({ cells: [undefined, `• ${each}`] })));
  }
  estimate.push({ cells: [undefined, { text: '', links: [{
    text: '• Questions and assumptions: see the sheet Notes.', href: '#\'Notes\'!A1' }] }] });

  const sheets: readonly Sheet[] = [
    { name: 'Estimate', columns: ESTIMATE_COLUMNS, rows: estimate },
    { name: 'Cut list', columns: CUT_COLUMNS, rows: cut },
    { name: 'Notes', columns: NOTES_COLUMNS, rows: notes }];
  return { sheets, faults };
}

/* ================= THE MODULE ================= */

function check(rooms: readonly { readonly id: string; readonly faults: readonly string[] }[]):
  Check {
  return { name: 'Documents: the rooms\' docs files', about: 'What a docs file names and its'
    + ' room has not: a block, a source, a rate, a product.',
  items: rooms.flatMap(({ id, faults }) => faults.map(fault => `${id}: ${fault}`)) };
}

export const roomDocs: RoomDocs = { read, sheets: sheetsOf, check };
