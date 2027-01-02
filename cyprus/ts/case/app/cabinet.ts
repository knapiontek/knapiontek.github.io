// ts/case/app/cabinet.ts: the use cases of app/cabinet, as the Cabinet mode uses it on the
// kitchen's cabinets file: the file as tables; a cell changed, the file as the tables say;
// a row empty or wrong left out and said; a component the cabinets skip, its row flagged; the
// fronts drawn, a part of the drawing in words; the materials' table.
// Each story names, in its prototype line, the calls of the prototype it stands for (file:line).
// Run: npx tsx ts/case/app/cabinet.ts > ts/case/app/cabinet.out

/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import type { ComponentRow, Rows } from '../../api/app/cabinet';
import { cabinetTables as implemented } from '../../src/app/cabinet';
import { catalogs } from '../../src/library/catalog';
import { cabinets } from '../../src/room/cabinets';
import { covered, show, story, told } from '../../show';

console.log('app/cabinet');

/** the app reads its files by fetch; here they come from the disk */
async function fromDisk(input: RequestInfo | URL): Promise<Response> {
  const url = input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url);
  return new Response(await readFile(url));
}
globalThis.fetch = fromDisk;

const tables = covered(implemented);
const DATA = new URL('../../../data/', import.meta.url);
const catalog = await catalogs.open(new URL('library/', DATA));
const file = await cabinets.read(new URL('room/kitchen_06.cabinets.json', DATA));
const rows: Rows = tables.rowsOf(file);
const BLANK: ComponentRow = { id: 0, group: '', column: '', span: '', type: '', tags: '',
  carcass: '', height: '', handle: '', hinge: '', gapLeft: '', gapRight: '', gapTop: '',
  gapBottom: '', note: '' };

story('The kitchen\'s file as tables, and back', () => {
  // prototype: app/cabinet.js:54 (rowsOf), 85 (fileOf)
  show('its rows: groups, columns, components, notes', [rows.groups.length, rows.columns.length,
    rows.components.length, rows.notes.length], [3, file.groups.flatMap(group =>
    group.columns).length, file.components.length, file.notes?.length ?? 0]);
  const first = rows.components[0];
  show('a component\'s cells: text, as typed', [first?.group, first?.type, typeof first?.height],
    ['1', 'space', 'string']);
  show('the tables back: the file as read', cabinets.stringify(tables.fileOf(file, rows).file)
    === cabinets.stringify(file), true);
});

story('A cell changed: the file as the tables say; a row empty or wrong left out, said', () => {
  // prototype: app/cabinet.js:85 (fileOf), 45 (EMPTY)
  const changed: Rows = { ...rows, components: rows.components.map((row, i) =>
    (i === 0 ? { ...row, height: '120' } : row)) };
  show('the first component 120 high', tables.fileOf(file, changed).file.components[0]?.height,
    120);
  const odd: Rows = { ...rows, columns: [...rows.columns, { id: 0, group: '9', width: '600' }],
    notes: [...rows.notes, { id: 0, name: '', description: '', details: '' }] };
  const tabled = tables.fileOf(file, odd);
  show('a column of no group: flagged, said', [tabled.flags.columns.at(-1), tabled.issues],
    ['invalid', [{ where: 'Columns', skipped: true,
      text: 'A group of the table Groups, the width whole mm ≥ 0.' }]]);
  show('an empty note: left out', [tables.empty.notes({ id: 0, name: '', description: '',
    details: '' }), tabled.file.notes?.length], [true, file.notes?.length]);
  show('an empty row of each table', [tables.empty.groups({ id: 0, group: '', name: ' ',
    offset: '', depth: '' }), tables.empty.columns({ id: 0, group: '', width: '' }),
  tables.empty.components({ ...BLANK, note: 'a note alone' })], [true, true, true]);
});

story('The tables drawn: the fronts; a component the cabinets skip, its row flagged', () => {
  // prototype: app/cabinet.js:128 (designOf), 189 (elevationOf), 213 (describe)
  const design = tables.designOf(file, rows, catalog, 2600);
  show('drawn, nothing wrong', [design.svg.startsWith('<svg'), design.issues], [true, []]);
  show('each part with its facts', (design.svg.match(/class="item"/g) ?? []).length,
    file.components.length);
  const skipped: Rows = { ...rows, components: [...rows.components,
    { ...rows.components[0] ?? BLANK, id: 0, group: '7' }] };
  const wrong = tables.designOf(file, skipped, catalog, 2600);
  show('a component in no group: skipped by the cabinets, its row flagged',
    [wrong.flags.components.at(-1), wrong.issues],
    ['invalid', [{ index: file.components.length, where: 'G7[1]', text: 'No group 7 - skipped.',
      skipped: true }]]);
  show('a part in words', tables.describe({ g: '1', c: '2', s: '1', k: 'K11', type: 'drawer',
    tags: 'hob', w: '800', h: '300', fw: '796', fh: '296', gaps: '2:2:2:2', note: 'by the hob' }),
  'G1[2] · K11 · drawer, hob · 800 × 300 · front 796 × 296 · gaps 2:2:2:2 · by the hob');
  show('a design with no group: nothing to draw', tables.elevationOf(cabinets.assemble(
    { ...file, groups: [], components: [] }, catalog, 2600), file, catalog), '');
});

story('The issues: the heights off a line, the designer\'s feedback, nothing more', () => {
  // the user's rule (doc/cabinets.md, 9): no prototype's line
  const design = tables.designOf(file, rows, catalog, 2600);
  show('the kitchen: no issue', design.issues, []);
  const index = rows.components.findIndex(row => row.type === 'drawer');
  const higher: Rows = { ...rows, components: rows.components.map((row, i) =>
    (i === index ? { ...row, height: String(Number(row.height) + 3) } : row)) };
  show('a drawer 3 higher: the one over it skipped; its top off the line at 570, the line\'s'
    + ' edges listed',
    tables.designOf(file, higher, catalog, 2600).issues, [
      { index: 8, where: 'G1[5]', text: 'The drawer overlaps another - skipped.', skipped: true },
      { where: 'G1[5]', skipped: false, text: 'The drawer\'s top at'
        + ' 573: 3 mm off the line at 570 of:\n– G1[9] drawer top\n– G1[9] drawer bottom'
        + '\n– G3[4] drawer top\n– G3[4] drawer bottom\n– G3[6] drawer top'
        + '\n– G3[6] drawer bottom' }]);
});

story('The materials\' table: each use\'s board, its size, colour, lacquer; the thickest first',
  () => {
    // prototype: app/cabinet.js:226 (materialsOf)
    const materials = tables.materialsOf(file, catalog);
    show('as many as the file\'s uses', materials.length, Object.keys(file.materials).length);
    show('the thickest first: a worktop', materials[0]?.size.endsWith('× 38'), true);
    show('a lacquered front', materials.some(each => each.use === 'cabinet' && each.lacquered),
      true);
  });

told();
