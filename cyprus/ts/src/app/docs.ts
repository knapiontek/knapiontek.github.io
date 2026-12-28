// ts/src/app/docs.ts: app/docs, implemented. Its contract: api/app/docs.d.ts.
//
// In sections: the pieces; the house's sheets; the cut list; the estimate; the products; the
// notes; the elements; the test; the book; the XLSX; the module.

import type { TreeNode, Check } from '../../api/core/hierarchy.js';
import type {
  AppDocs, Book, Cell, Column, MarkCell, Row, Sheet, Scope
} from '../../api/app/docs.js';
import type { House, ModelFile, RoomPlace, RoomProblem } from '../../api/house/assembly.js';
import type { Catalog, Product } from '../../api/library/catalog.js';
import type { CutBlock, DocsFile, Estimate, NoteGroup, EstimateRoom } from '../../api/room/docs.js';
import { houseDocs } from '../house/docs.js';
import { roomDocs } from '../room/docs.js';

/* ================= THE PIECES ================= */

/** money as a spreadsheet writes it */
const MONEY = '#,##0.00';
/** to 0.01 */
const cents = (value: number): number => Math.round(value * 100) / 100;
/** the sum of a column's numbers, to 0.01: its empty cells out */
const sumOf = (rows: readonly Row[], column: number): number => cents(rows.reduce((sum, row) => {
  const cell = row.cells[column];
  return typeof cell === 'number' ? sum + cell : sum;
}, 0));
const mark = (ok: boolean, text: string): MarkCell => ({ text, mark: ok ? '✓' : '✗' });

/** a product's name (with its spec), with its pages and its shop's when it has any */
function named(product: Product, spec = true): Cell {
  const links = [...product.links, ...product.price?.shop?.links ?? []].flatMap(link =>
    (link.url === undefined ? [] : [{ text: link.name, href: link.url }]));
  const text = !spec || product.spec === undefined ? product.name
    : `${product.name}, ${product.spec}`;
  return links.length ? { text, links } : text;
}
const roomName = (room: RoomPlace): string => `${room.number}. ${room.name ?? room.id}`;
/** every room of the model, its name */
const namesOf = (model: ModelFile): ReadonlyMap<string, string> =>
  new Map(model.house.floors.flatMap(floor => floor.rooms).map(room => [room.id, roomName(room)]));

/* ================= THE HOUSE'S SHEETS ================= */

function roomsSheet(model: ModelFile): Sheet {
  const columns: readonly Column[] = [{ width: 34, share: 2, max: 40 },
    { width: 14, digits: 2, fix: 9 }, { width: 14, digits: 2, fix: 9 }];
  const rows: Row[] = [{ kind: 'title', cells: [model.house.name ?? model.house.id] },
    { kind: 'head', cells: ['Room', 'Model [m²]', 'Archon [m²]'] }];
  for (const floor of houseDocs.rooms(model)) {
    rows.push({ kind: 'category', cells: [floor.floor] },
      ...floor.rooms.map((room): Row => ({ cells: [`${room.number}. ${room.name ?? room.id}`,
        room.model, room.archon] })),
      { kind: 'sum', cells: ['Total', floor.model, floor.archon] });
  }
  rows.push({ cells: ['The model at the blocks\' faces; archon after plaster.'] });
  return { name: 'Rooms', columns, rows };
}

function tilesSheet(model: ModelFile, house: House, catalog: Catalog): Sheet {
  const columns: readonly Column[] = [{ width: 40, share: 3 }, { width: 24, share: 2 },
    { width: 10, share: 1 }, { width: 34, share: 2 },
    { width: 12, digits: 2, fix: 9, format: MONEY },
    { width: 14, digits: 2, fix: 10, format: MONEY },
    { width: 14, digits: 2, fix: 10, format: MONEY }];
  const laid = houseDocs.tiles(model, house, catalog);
  const rows = laid.map((each): Row => ({ cells: [named(each.product),
    `${each.room.number}. ${each.room.name ?? each.room.id}`, each.where,
    `${each.count.tiles} tiles: ${each.count.whole} whole, ${each.count.cut} cut`,
    each.count.area, each.product.price?.amount, each.value] }));
  return { name: 'Tiles', columns, rows: [{ kind: 'title', cells: ['Tiles'] }, { kind: 'head',
    cells: ['Tile', 'Room', 'Where', 'Laid', 'Area [m²]', 'Price [zł/m²]', 'Value [zł]'] },
  ...rows, { kind: 'sum', cells: ['Total', undefined, undefined, undefined, sumOf(rows, 4),
    undefined, sumOf(rows, 6)] },
  { cells: ['As laid by the rooms\' scenes (3D); the glue, the grout, the silicone and the work'
    + ' not counted.'] }] };
}

function doorsSheet(model: ModelFile, catalog: Catalog): Sheet {
  const columns: readonly Column[] = [{ width: 34, share: 2 }, { width: 14, share: 1 },
    { width: 50, share: 4 }, { width: 12, digits: 2, fix: 10, format: MONEY }];
  const rows = houseDocs.doors(model, catalog).flatMap(door => door.products.map((product):
    Row => ({ cells: [`${door.label} ${door.id.replace(/^door_/, '').replace(/_/g, ' ')}`,
    door.floor, named(product), product.price?.amount] })));
  return { name: 'Doors', columns, rows: [{ kind: 'title', cells: ['Inner doors'] },
    { kind: 'head', cells: ['Door', 'Floor', 'Bought', 'Price [zł]'] }, ...rows,
    { kind: 'sum', cells: ['Total', undefined, undefined, sumOf(rows, 3)] }] };
}

/* ================= THE CUT LIST ================= */

const edgesText = (row: CutBlock['rows'][number]): string => row.edges
  .map(edge => `${edge.side} ${edge.length}`).join(' + ');

function cutListSheet(title: string, blocks: readonly CutBlock[], catalog: Catalog): Sheet {
  const columns: readonly Column[] = [{ width: 8 }, { width: 26, share: 2 },
    { width: 14 }, { width: 30, share: 2 }, { width: 6, fix: 4 }, { width: 24, share: 2 },
    { width: 22, share: 1 }, { width: 10, digits: 3, fix: 6 }, { width: 10, digits: 2, fix: 6 },
    { width: 10, digits: 2, fix: 6 }];
  const rows: Row[] = [{ kind: 'title', cells: [`Cut list – ${title}`] }, { kind: 'head',
    cells: ['Code', 'Piece', 'Size [mm]', 'Finished edges', 'Pcs', 'Where', 'Cut-outs',
      'Area [m²]', 'Banding [m]', 'Cutting [m]'] }];
  for (const block of blocks) {
    const board = block.board === undefined ? undefined : catalog.product(block.board);
    rows.push({ kind: 'category', cells: [block.code, board === undefined ? block.id
      : named(board)] });
    block.rows.forEach((row, i) => rows.push({ cells: [
      `${block.code}-${String(i + 1).padStart(2, '0')}`,
      row.board === undefined || row.board === block.board ? row.name
        : `${row.name} (${catalog.product(row.board).name})`,
      `${row.size[0]} × ${row.size[1]}`,
      [edgesText(row), row.lacquer ? `lacquered ${row.lacquer.sides.join(', ')}` : '']
        .filter(Boolean).join('; ') || undefined,
      row.count, row.where.join(', '),
      row.cutouts.map(cutout => `${cutout.purpose} ${cutout.size[0]} × ${cutout.size[1]}`)
        .join(', ') || undefined,
      row.area, row.banding, row.cutting] }));
    rows.push({ kind: 'sum', cells: ['', 'Total', undefined, undefined, block.count, undefined,
      undefined, block.area, block.banding, block.cutting] });
  }
  rows.push({ cells: ['Sizes: the longer side first (a front: width × height). Banding: the'
    + ' finished edges\' length × the pieces; cutting: (length + width) × the pieces.'] });
  return { name: 'Cut list', columns, rows };
}

/* ================= THE ESTIMATE ================= */

function estimateSheet(title: string, estimate: Estimate): Sheet {
  const columns: readonly Column[] = [{ width: 44, share: 3 }, { width: 30, share: 2 },
    { width: 10, digits: 2, fix: 7 }, { width: 7 }, { width: 12, digits: 2, fix: 9,
      format: MONEY }, { width: 14, digits: 2, fix: 10, format: MONEY },
    { width: 44, share: 3 }, { width: 30, share: 2 }];
  const rows: Row[] = [{ kind: 'title', cells: [`Estimate – ${title}`] }, { kind: 'head',
    cells: ['Item', 'What for', 'Qty', 'Unit', 'Price [zł]', 'Value [zł]', 'Counted',
      'Where'] }];
  for (const category of estimate.categories) {
    rows.push({ kind: 'category', cells: [category.name] },
      ...category.items.map((item): Row => ({ cells: [named(item.product), item.use,
        item.quantity, item.unit, item.price, item.value, item.basis.join('; '),
        item.where.join(', ') || undefined] })),
      { kind: 'sum', cells: ['Sum', undefined, undefined, undefined, undefined, category.sum] });
  }
  rows.push({ kind: 'sum', cells: ['Total', undefined, undefined, undefined, undefined,
    estimate.total] },
  { cells: [estimate.unpriced ? `${estimate.unpriced} items with no price known: their value`
    + ' empty, out of the sums.' : 'Every item priced.'] },
  { cells: ['A thing bought whole (a sheet, a piece, a pack), a measure (m, m²) as counted; no'
    + ' waste, no reserve. Gross prices, materials only.'] });
  return { name: 'Estimate', columns, rows };
}

/* ================= THE PRODUCTS ================= */

function productsSheet(estimate: Estimate): Sheet {
  const columns: readonly Column[] = [{ width: 40, share: 3 }, { width: 14 }, { width: 22 },
    { width: 16 }, { width: 40, share: 3 }, { width: 40, share: 3 }, { width: 30, share: 2 },
    { width: 12, digits: 2, fix: 9, format: MONEY }, { width: 7 }, { width: 22 }, { width: 9 }];
  const rows: Row[] = [{ kind: 'title', cells: ['Products: as their makers give them'] },
    { kind: 'head', cells: ['Product', 'Code', 'Decor', 'Maker', 'Spec', 'Sizes read from',
      'Note', 'Price [zł]', 'Unit', 'Shop', 'Checked'] }];
  for (const category of estimate.categories) {
    rows.push({ kind: 'category', cells: [category.name] },
      ...category.items.map(({ product }): Row => ({ cells: [named(product, false),
        product.code, product.decor, product.maker, product.spec, product.source, product.note,
        product.price?.amount, product.unit, product.price?.shop?.name,
        product.price?.checked] })));
  }
  return { name: 'Products', columns, rows };
}

/* ================= THE NOTES ================= */

/** a group's notes, each its references marked: every one found ✓, else ✗ and those not */
function noteRows(groups: readonly NoteGroup[], within?: string): Row[] {
  return groups.flatMap((group): Row[] => [
    { kind: 'category', cells: [within === undefined ? group.name : `${within}: ${group.name}`] },
    ...group.notes.map((note): Row => {
      const lost = note.references.filter(reference => !reference.found)
        .map(reference => reference.id);
      const ids = note.references.map(reference => reference.id).join(', ');
      return { cells: [note.topic, note.description, note.assumed, note.decide,
        note.references.length === 0 ? undefined
          : mark(lost.length === 0, lost.length ? `${ids} (not found: ${lost.join(', ')})`
            : ids)] };
    })]);
}

function notesSheet(title: string, rows: readonly Row[]): Sheet {
  const columns: readonly Column[] = [{ width: 30, share: 2 }, { width: 70, share: 5 },
    { width: 40, share: 3 }, { width: 40, share: 3 }, { width: 30, share: 2 }];
  return { name: 'Notes', columns, rows: [{ kind: 'title', cells: [`Notes – ${title}`] },
    { kind: 'head', cells: ['Topic', 'What to know', 'Assumed', 'To decide', 'About'] },
    ...rows] };
}

/* ================= THE ELEMENTS ================= */

/** a node's name: its data's, else its id */
const nameOf = (node: TreeNode<object>): string => ('name' in node.data
  && typeof node.data.name === 'string' ? node.data.name : node.id);
const mm = (value: number): number => Math.round(value * 10) / 10;

function elementsSheet(title: string, nodes: readonly TreeNode<object>[]): Sheet {
  const columns: readonly Column[] = [{ width: 44, share: 3 }, { width: 40, share: 2 },
    ...Array.from({ length: 6 }, (): Column => ({ width: 9, digits: 1, fix: 6 }))];
  const rows: Row[] = [{ kind: 'title', cells: [title] }, { kind: 'head',
    cells: ['Node', 'Path', 'x', 'y', 'h', 'Size x', 'Size y', 'Size h'] }];
  const walk = (node: TreeNode<object>, above: string, level: number): void => {
    const path = above ? `${above}/${node.id}` : node.id;
    const { extent } = node;
    rows.push({ level, ...(level ? {} : { kind: 'category' }), cells: [nameOf(node), path,
      ...node.offset.map(mm), ...(extent ? [extent.x, extent.y, extent.h]
        .map(range => mm(range[1] - range[0])) : [])] });
    for (const child of node.children ?? []) walk(child, path, level + 1);
  };
  for (const node of nodes) walk(node, '', 0);
  rows.push({ cells: ['A node at its offset from its parent\'s zero, in its parent\'s axes; its'
    + ' size: its box\'s (mm).'] });
  return { name: 'Elements', columns, rows };
}

/* ================= THE TEST ================= */

function testSheet(title: string, checks: readonly Check[]): Sheet {
  const columns: readonly Column[] = [{ width: 44, share: 2 }, { width: 70, share: 4 },
    { width: 10, fix: 8 }];
  const rows: Row[] = [{ kind: 'title', cells: [`Test of ${title}`] },
    { kind: 'head', cells: ['Test', 'What it checks', 'Result'] }];
  for (const check of checks) {
    rows.push({ level: 0, cells: [check.name, check.about, check.items.length
      ? mark(false, `✗ ${check.items.length}`) : mark(true, '✓')] },
    ...check.items.map((item): Row => ({ level: 1, cells: [item] })));
  }
  rows.push({ cells: ['Result: ✓ nothing to correct; ✗ and how many to correct (listed under'
    + ' it).'] });
  return { name: 'Test', columns, rows };
}

/** the checks every book adds: what is wrong in the cabinets' files, the notes' references not
    found */
function ownChecks(problems: readonly string[], lost: readonly string[]): readonly Check[] {
  return [{ name: 'Cabinets: what is wrong in their files', about: 'A fault in a component of'
    + ' a cabinets file: built without it (skipped) or as it could be.', items: problems },
  { name: 'Notes: what they refer to', about: 'Each note\'s carcass, place, node or product:'
    + ' in the room as assembled, in its estimate.', items: lost }];
}
/** a problem of a room's cabinets as the test says it */
const said = (problem: RoomProblem): string =>
  `${problem.room}: ${problem.text}${problem.skipped ? ' (skipped)' : ''}`;
const lostOf = (groups: readonly NoteGroup[], within: string): readonly string[] =>
  groups.flatMap(group => group.notes.flatMap(note => note.references
    .filter(reference => !reference.found)
    .map(reference => `${within}: ${note.topic}: ${reference.id}`)));

/* ================= THE BOOK ================= */

function roomBook(scope: Extract<Scope, { readonly kind: 'room' }>, catalog: Catalog): Book {
  const entry: EstimateRoom = scope.docs === undefined ? { id: scope.id, room: scope.room }
    : { id: scope.id, room: scope.room, docs: scope.docs };
  const estimate = roomDocs.estimate([entry], [], catalog);
  const notes = scope.docs === undefined ? [] : roomDocs.notes(scope.room, scope.docs, estimate);
  const blocks = roomDocs.cutList(scope.room);
  const problems = scope.room.problems.map(problem => said({ ...problem, room: scope.id }));
  return { title: scope.name, sheets: [estimateSheet(scope.name, estimate),
    ...(blocks.length ? [cutListSheet(scope.name, blocks, catalog)] : []),
    productsSheet(estimate), notesSheet(scope.name, noteRows(notes)),
    elementsSheet(scope.name, scope.room.nodes),
    testSheet(scope.name, [...scope.checks, ...ownChecks(problems, lostOf(notes, scope.id))])] };
}

function houseBook(scope: Extract<Scope, { readonly kind: 'house' }>, catalog: Catalog): Book {
  const { model, house, docs } = scope;
  const title = model.house.name ?? model.house.id;
  const names = namesOf(model);
  const estimate = houseDocs.estimate(model, house, docs, catalog);
  const roomNotes = house.rooms.flatMap(({ id, room }) => {
    const file: DocsFile | undefined = docs[id];
    /* each room's notes against its own estimate: a product of another room is not its */
    return file === undefined ? [] : [{ id, notes: roomDocs.notes(room, file,
      roomDocs.estimate([{ id, room, docs: file }], [], catalog)) }];
  });
  const own = houseDocs.notes(model);
  const notes: Row[] = [{ kind: 'category', cells: [own.source] },
    ...own.notes.map((note): Row => ({ cells: [undefined, note] })),
    ...roomNotes.flatMap(each => noteRows(each.notes, names.get(each.id) ?? each.id))];
  const problems = house.problems.map(said);
  return { title, sheets: [roomsSheet(model), tilesSheet(model, house, catalog),
    doorsSheet(model, catalog), estimateSheet(title, estimate), productsSheet(estimate),
    notesSheet(title, notes), elementsSheet(title, [house.tree]),
    testSheet(title, [...scope.checks, ...ownChecks(problems,
      roomNotes.flatMap(each => lostOf(each.notes, each.id)))])] };
}

const bookOf = (scope: Scope, catalog: Catalog): Book =>
  (scope.kind === 'house' ? houseBook(scope, catalog) : roomBook(scope, catalog));

/* ================= THE XLSX ================= */

/** a cell as the workbook holds it: a number with its column's format, a text; a link's text
    with its first link */
function cellOf(cell: Cell, column: Column | undefined): object | undefined {
  if (cell === undefined) return undefined;
  if (typeof cell === 'number') {
    return { t: 'n', v: cell, ...(column?.format === undefined ? {} : { z: column.format }) };
  }
  if (typeof cell === 'string') return { t: 's', v: cell };
  if ('mark' in cell) return { t: 's', v: cell.text };
  const [first] = cell.links;
  return { t: 's', v: cell.text, ...(first === undefined ? {} : { l: { Target: first.href } }) };
}

async function saveXlsx(book: Book, file: string): Promise<void> {
  const xlsx = await import('xlsx');
  const workbook = xlsx.utils.book_new();
  for (const sheet of book.sheets) {
    const cells = sheet.rows.map(row => row.cells.map((cell, c) =>
      cellOf(cell, sheet.columns[c])));
    const worksheet = xlsx.utils.aoa_to_sheet(cells);
    worksheet['!cols'] = sheet.columns.map(column => ({ wch: column.width }));
    /* Excel's limit on a sheet's name: 31 characters */
    xlsx.utils.book_append_sheet(workbook, worksheet, sheet.name.slice(0, 31));
  }
  xlsx.writeFile(workbook, file);
}

/* ================= THE MODULE ================= */

export const appDocs: AppDocs = { bookOf, saveXlsx };
