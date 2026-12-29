// ts/src/app/docs.ts: app/docs, implemented. Its contract: api/app/docs.d.ts.
//
// In sections: the elements; the test; the book; the XLSX; the screen; the module.

import type { CellObject, WorkSheet } from 'xlsx';
import type { AppDocs, Docs, Scope } from '../../api/app/docs.js';
import type { Check, TreeNode } from '../../api/core/hierarchy.js';
import type {
  Book, Cell, Column, LinkCell, MarkCell, Row, Sheet, SheetLink
} from '../../api/core/sheet.js';
import type { Catalog } from '../../api/library/catalog.js';
import type { AlpineComponent } from 'alpinejs';
import { sheets } from '../core/sheet.js';
import { ui } from '../core/ui.js';
import { houseDocs } from '../house/docs.js';
import { cabinets } from '../room/cabinets.js';
import { roomDocs } from '../room/docs.js';

/* ================= THE ELEMENTS ================= */

/** a node's name: its data's, else its id */
const nameOf = (node: TreeNode<object>): string => ('name' in node.data
  && typeof node.data.name === 'string' ? node.data.name : node.id);
const mm = (value: number): number => Math.round(value * 10) / 10;

function elementsSheet(title: string, nodes: readonly TreeNode<object>[]): Sheet {
  const columns: readonly Column[] = [{ width: 44, share: 3 }, { width: 40, share: 2 },
    ...Array.from({ length: 6 }, (): Column => ({ width: 9, fix: 7 }))];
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

const mark = (ok: boolean, text: string): MarkCell => ({ text, mark: ok ? '✓' : '✗' });

function testSheet(title: string, checks: readonly Check[]): Sheet {
  const columns: readonly Column[] = [{ width: 44, share: 2 }, { width: 70, share: 4 },
    { width: 10, fix: 8 }];
  const rows: Row[] = [{ kind: 'title', cells: [`Test of ${title}`] },
    { kind: 'head', cells: ['Test', 'Details: what it checks', 'Result'] }];
  for (const check of checks) {
    rows.push({ level: 0, cells: [check.name, check.about, check.items.length
      ? mark(false, `✗ ${check.items.length}`) : mark(true, '✓')] },
    ...check.items.map((item): Row => ({ level: 1, cells: [item] })));
  }
  rows.push({ cells: ['Result: ✓ nothing to correct; ✗ and how many to correct (listed under'
    + ' it).'] });
  return { name: 'Test', columns, rows, tree: 'open' };
}

/* ================= THE BOOK ================= */

function roomBook(scope: Extract<Scope, { readonly kind: 'room' }>, catalog: Catalog): Book {
  const { design, docs } = scope;
  const own = design === undefined || docs === undefined ? undefined
    : roomDocs.sheets(scope.room, design, docs, catalog);
  return { title: scope.name, sheets: [...own?.sheets ?? [],
    elementsSheet(scope.name, scope.room.nodes),
    testSheet(scope.name, [...scope.checks,
      cabinets.check([{ id: scope.id, issues: scope.room.issues }]),
      roomDocs.check(own === undefined ? [] : [{ id: scope.id, faults: own.faults }])])] };
}

function houseBook(scope: Extract<Scope, { readonly kind: 'house' }>, catalog: Catalog): Book {
  const { model, house, docs, files } = scope;
  const title = model.house.name ?? model.house.id;
  /* each room's docs file against its room as assembled */
  const faults = house.rooms.flatMap(({ id, room }) => {
    const file = docs[id];
    const design = files[id]?.cabinets;
    return file === undefined || design === undefined ? []
      : [{ id, faults: roomDocs.sheets(room, design, file, catalog).faults }];
  });
  return { title, sheets: [...houseDocs.sheets(model, house, catalog),
    elementsSheet(title, [house.tree]),
    testSheet(title, [...scope.checks, cabinets.check(house.rooms.map(({ id, room }) =>
      ({ id, issues: room.issues }))), roomDocs.check(faults)])] };
}

const bookOf = (scope: Scope, catalog: Catalog): Book =>
  (scope.kind === 'house' ? houseBook(scope, catalog) : roomBook(scope, catalog));

/* ================= THE XLSX ================= */

/** what a link shows: its name, or for a bare address its site */
const linkText = (link: SheetLink): string => (link.text && link.text !== link.href ? link.text
  : /^\w+:\/\/(?:www\.)?([^/?#]+)/.exec(link.href)?.[1] ?? link.href);
/** a text with links as one text: the text, then its links' texts */
const linkCellText = (cell: LinkCell): string => [cell.text, cell.links.map(linkText)
  .join(' · ')].filter(Boolean).join('\n');

/** a cell as the workbook holds it: a number with its format (a percentage's: 0%), counted
    with its formula; a text; a text with links: its first link the cell's; a mark: its text */
function cellOf(cell: Cell, column: Column | undefined): CellObject | undefined {
  if (cell === undefined || cell === '') return undefined;
  const format = column?.format;
  if (typeof cell === 'number') return { t: 'n', v: cell, ...(format ? { z: format } : {}) };
  if (typeof cell === 'string') return { t: 's', v: cell };
  if ('mark' in cell) return { t: 's', v: cell.text };
  if ('value' in cell) {
    const z = cell.percent ? '0%' : format;
    return { t: 'n', v: cell.value, ...(cell.formula === undefined ? {} : { f: cell.formula }),
      ...(z ? { z } : {}) };
  }
  const [first] = cell.links;
  return { t: 's', v: linkCellText(cell), ...(first ? { l: { Target: first.href } } : {}) };
}

async function saveXlsx(book: Book, file: string): Promise<void> {
  const xlsx = await import('xlsx');
  const workbook = xlsx.utils.book_new();
  for (const sheet of book.sheets) {
    const worksheet: WorkSheet = {};
    let width = sheet.columns.length;
    sheet.rows.forEach((row, r) => row.cells.forEach((cell, c) => {
      const its = cellOf(cell, sheet.columns[c]);
      if (its === undefined) return;
      worksheet[`${sheets.letter(c)}${r + 1}`] = its;
      width = Math.max(width, c + 1);
    }));
    worksheet['!ref'] = `A1:${sheets.letter(Math.max(0, width - 1))}${Math.max(1,
      sheet.rows.length)}`;
    worksheet['!cols'] = sheet.columns.map(column => ({ wch: column.width }));
    /* a tree's outline */
    if (sheet.rows.some(row => row.level !== undefined)) {
      worksheet['!rows'] = sheet.rows.map(row => (row.level ? { level: Math.min(row.level, 7) }
        : {}));
    }
    /* Excel's limit on a sheet's name: 31 characters */
    xlsx.utils.book_append_sheet(workbook, worksheet, sheet.name.slice(0, 31));
  }
  xlsx.writeFile(workbook, file);
}

/* ================= THE SCREEN ================= */

const escaped = (value: string): string => value.replace(/[&<>"]/g, character =>
  (character === '&' ? '&amp;' : character === '<' ? '&lt;' : character === '>' ? '&gt;'
    : '&quot;'));
/** a link into the book: its sheet, its row ('#\'Notes\'!A12'); none: another place */
const target = (href: string): readonly [string, number] | undefined => {
  const found = /^#'?([^'!]+)'?!\$?[A-Z]+\$?(\d+)$/.exec(href);
  return found?.[1] === undefined ? undefined : [found[1], Number(found[2])];
};
/** a link as HTML: one into the book carries its sheet and its row */
const anchor = (link: SheetLink): string => {
  const to = target(link.href);
  return `<a href="${escaped(link.href)}" title="${escaped(link.href)}"${to
    ? ` data-sheet="${escaped(to[0])}" data-row="${to[1]}"` : ' target="_blank" rel="noopener"'}>`
    + `${escaped(linkText(link))}</a>`;
};
/** a text as HTML, an address in it a link with its site's name */
const linked = (text: string): string => text.split(/(https?:\/\/[^\s)]+)/)
  .map((part, k) => (k % 2 ? anchor({ text: '', href: part }) : escaped(part))).join('');
const foldHtml = (row: number, open: boolean): string => `<button class="fold"`
  + ` data-fold="${row}" title="${open ? 'Close' : 'Open'}">${open ? '−' : '+'}</button>`;

/** a cell as the table shows it: its class, its span, its HTML */
interface GridCell {
  cls: string;
  span: number | false;
  style: string;
  html: string;
  title?: string;
  gone?: true;
}
/** a row as the table shows it: its number, its kind, hidden (a closed parent), its parents,
    the row it opens and closes, its cells */
interface GridRow {
  readonly i: number;
  readonly kind: string;
  hidden: boolean;
  readonly parents: readonly number[];
  readonly fold?: number;
  readonly cells: GridCell[];
}

/** the cells of a sheet as the table shows them, a tree's open rows open */
function grid(sheet: Sheet, open: ReadonlySet<number>): GridRow[] {
  const parent: number[] = [];
  return sheet.rows.map((row, ri) => {
    let parents: readonly number[] = [];
    let hidden = false;
    let fold: number | undefined;
    const { level } = row;
    if (level !== undefined) {
      parent.length = level;
      hidden = parent.some(each => !open.has(each));
      parents = parent.slice(0, level);
      parent[level] = ri;
      const next = sheet.rows[ri + 1]?.level;
      if (next !== undefined && next > level) fold = ri;
    }
    const cells: GridCell[] = row.cells.map((cell, ci) => {
      const td: GridCell = { cls: '', span: false, style: '', html: '' };
      if (typeof cell === 'number') {
        td.cls = 'n';
        td.html = escaped(sheets.shown(cell, sheet.columns[ci]?.digits));
      } else if (typeof cell === 'string') td.html = linked(cell);
      else if (cell && 'value' in cell) {
        td.cls = 'n';
        td.html = escaped(sheets.shown(cell.value, sheet.columns[ci]?.digits, cell.percent));
        if (cell.formula !== undefined) td.title = `=${cell.formula}`;
      }
      else if (cell && 'mark' in cell) {
        td.cls = `mark ${cell.mark === '✓' ? 'ok' : 'fail'}`;
        td.html = escaped(cell.text);
      } else if (cell) {
        td.html = (cell.text ? linked(`${cell.text}\n`) : '') + cell.links.map(anchor).join(' · ');
      }
      if (ci === 0 && level !== undefined) {
        td.cls = `${td.cls} node`.trim();
        td.style = `padding-left: ${0.5 + level * 1.1}em;`;
        td.html = (fold !== undefined ? foldHtml(ri, open.has(ri)) : '<span class="fold"></span>')
          + td.html;
      }
      return td;
    });
    /* a title or a category runs across */
    const [only] = cells;
    if (cells.length === 1 && only) only.span = sheet.columns.length;
    else spanText(row.cells, cells, sheet.columns.length);
    return { i: ri, kind: row.kind === 'category' ? 'cat' : row.kind ?? '', hidden, parents,
      ...(fold === undefined ? {} : { fold }), cells: cells.filter(td => !td.gone) };
  });
}
/** as in a spreadsheet, a text runs on over the empty cells after it: to the end of the row,
    or, from the first column, to a number given (a label before its value) */
function spanText(cells: readonly Cell[], tds: GridCell[], count: number): void {
  for (let i = cells.length - 1; i >= 0; i--) {
    const cell = cells[i];
    if (typeof cell !== 'string' || !cell) continue;
    let j = i + 1;
    while (j < cells.length && (cells[j] === undefined || cells[j] === '')) j++;
    const next = cells[j];
    const label = i === 0 && typeof next === 'object' && 'value' in next
      && next.formula === undefined;
    const end = j >= cells.length ? count : j;
    if (end - i < 2 || (j < cells.length && !label)) continue;
    for (let k = i + 1; k < Math.min(j, cells.length); k++) {
      const td = tds[k];
      if (td) td.gone = true;
    }
    const td = tds[i];
    if (td) td.span = end - i;
  }
}

ui.part('docs', '<div id="documents" aria-label="Documents" x-show="mode === \'documents\'"'
  + ' x-cloak><template x-if="docs"><div class="docview" x-data="sheetView(docs)"><template'
  + ' x-part="sheet"></template></div></template></div>');
ui.part('sheet', '<h1 x-text="title"></h1><p class="sub" x-show="subtitle" x-text="subtitle">'
  + '</p>\n'
  + '  <div class="docsheets">\n'
  + '    <div class="toggle sheettabs" role="tablist" x-show="names.length > 1"><template'
  + ' x-for="(name, i) in names" :key="i">\n'
  + '      <button role="tab" :aria-selected="String(i === current)"'
  + ' :data-on="i === current && \'\'" @click="pick(i)" x-text="name"></button></template>'
  + '</div>\n'
  + '    <div class="sheetbody" x-ref="body"><div class="sheetwrap" x-ref="wrap"'
  + ' x-show="rows.length">\n'
  + '      <table class="sheet" x-ref="table" @click="click($event)"><template'
  + ' x-for="row in rows" :key="row.i">\n'
  + '        <tr :class="row.kind" :hidden="row.hidden"><template x-for="(c, ci) in row.cells"'
  + ' :key="ci">\n'
  + '          <td :class="c.cls" :colspan="c.span" :title="c.title" :style="c.style"'
  + ' x-html="c.html"></td>'
  + '</template></tr></template></table></div></div>\n'
  + '  </div>');

/** a tree sheet: its open rows */
const OPEN = new WeakMap<Sheet, Set<number>>();

/** the Documents screen: tabs (a sheet each) over the table of the current one */
function sheetView(docs: Docs): AlpineComponent<{
  title: string;
  subtitle: string;
  names: readonly string[];
  current: number;
  rows: GridRow[];
  init(): void;
  start(): void;
  draw(): void;
  pick(i: number): void;
  click(event: MouseEvent): void;
  go(sheet: string, row: number): void;
  set(book: Book, title: string, subtitle: string): void;
}> {
  let book = docs.book;
  let fit = (): void => undefined;
  return {
    title: docs.title,
    subtitle: docs.subtitle,
    names: [],
    current: 0,
    rows: [],
    /* after the piece is in */
    init() {
      void this.$nextTick(() => this.start());
    },
    start() {
      this.names = book.sheets.map(sheet => sheet.name);
      const { wrap, table } = this.$refs;
      fit = () => {
        const sheet = book.sheets[this.current];
        const room = (wrap?.clientWidth ?? 0) - 2;
        if (sheet && room > 0 && table instanceof HTMLTableElement) {
          ui.setColumns(table, sheet.columns.map(column => (column.fix || column.share ? column
            : { share: column.width })), room);
        }
      };
      if (wrap) new ResizeObserver(() => requestAnimationFrame(fit)).observe(wrap);
      void document.fonts.ready.then(fit);
      this.draw();
      docs.ready({ set: (next, title, subtitle) => this.set(next, title, subtitle),
        xlsx: file => saveXlsx(book, file) });
    },
    /** the current sheet: its rows, its widths */
    draw() {
      const sheet = book.sheets[this.current];
      if (!sheet) {
        this.rows = [];
        return;
      }
      let open = OPEN.get(sheet);
      if (!open) {
        open = new Set(sheet.tree === 'open' ? sheet.rows.map((_, ri) => ri) : []);
        OPEN.set(sheet, open);
      }
      this.rows = grid(sheet, open);
      const { body, table } = this.$refs;
      if (body) body.scrollTop = 0;
      /* a new sheet measured in its own layout, not in the last one's widths */
      if (table instanceof HTMLTableElement) {
        table.querySelector(':scope > colgroup')?.remove();
        table.style.tableLayout = '';
        table.style.width = '';
      }
      void this.$nextTick(fit);
    },
    pick(i) {
      if (i === this.current) return;
      this.current = i;
      this.draw();
    },
    /** a row opens or closes its children, the view where it is; a link into the book opens
        its sheet, its row in view and flashed */
    click(event) {
      const clicked = event.target;
      const link = clicked instanceof Element ? clicked.closest('a[data-sheet]') : null;
      if (link instanceof HTMLElement) {
        event.preventDefault();
        this.go(link.dataset.sheet ?? '', Number(link.dataset.row));
        return;
      }
      const button = clicked instanceof Element ? clicked.closest('[data-fold]') : null;
      const sheet = book.sheets[this.current];
      if (!(button instanceof HTMLElement) || !sheet) return;
      const ri = Number(button.dataset.fold);
      const open = OPEN.get(sheet);
      if (!open) return;
      if (open.has(ri)) open.delete(ri);
      else open.add(ri);
      for (const row of this.rows) {
        row.hidden = row.parents.some(each => !open.has(each));
        const first = row.cells[0];
        if (row.fold === ri && first) {
          first.html = first.html.replace(/^<button[^>]*>[^<]*<\/button>/,
            foldHtml(ri, open.has(ri)));
        }
      }
    },
    go(name, row) {
      const i = book.sheets.findIndex(sheet => sheet.name === name);
      if (i < 0) return;
      this.current = i;
      this.draw();
      void this.$nextTick(() => {
        const { table } = this.$refs;
        const tr = table instanceof HTMLTableElement ? table.rows[row - 1] : undefined;
        if (!tr) return;
        tr.scrollIntoView({ block: 'center' });
        tr.classList.remove('flash');
        void tr.offsetWidth;
        tr.classList.add('flash');
      });
    },
    /** a new book (what is shown changed), its title: the same tab stays open */
    set(next, title, subtitle) {
      this.title = title;
      this.subtitle = subtitle;
      const name = book.sheets[this.current]?.name;
      book = next;
      this.names = book.sheets.map(sheet => sheet.name);
      this.current = Math.max(0, book.sheets.findIndex(sheet => sheet.name === name));
      this.draw();
    }
  };
}
ui.component('sheetView', sheetView);

/* ================= THE MODULE ================= */

export const appDocs: AppDocs = { bookOf, saveXlsx };
