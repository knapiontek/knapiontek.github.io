// doc/flow.svg: the data, from the repo's files through the modules to the screens and the downloads
import { draw } from './render.mjs';

export function flowSvg() {
const n = (id, kind, title, ...lines) => ({ id, kind, title, lines, mono: kind === 'module' || kind === 'data' });
const children = [
  { id: 'repo', title: 'the repo (read only: the app never writes it)', children: [
    n('model', 'data', 'house/model.json', 'the site and the house: the tree, types,', 'openings, rooms (area, files)'),
    n('scene', 'data', 'room/<room>.scene.json', 'where things stand, fixtures, built-ins,', 'lamps, metal, tiles'),
    n('cab', 'data', 'room/<room>.cabinets.json', 'materials, settings, groups,', 'components, notes'),
    n('docs', 'data', 'room/<room>.docs.json', 'estimate items, cut-list blocks, notes'),
    n('lib', 'data', 'library/*.json', 'catalog, products, materials, shops, textures'),
    n('appj', 'data', 'app/app.json', 'layers, edges, light, plans, walker')
  ] },
  { id: 'build', title: 'built once a page load (and again for a draft)', children: [
    n('catalog', 'module', 'openCatalog()', 'library/catalog.js → Catalog'),
    n('house', 'module', 'assembleHouse(catalog, drafts)', 'house/assembly.js: model.json as a hierarchy;', 'houseShapes: every element a prism'),
    n('rooms', 'module', 'assembleRooms(H, catalog, drafts)', 'room/assembly.js: each room with a scene:', 'its cabinets, fixtures, built-ins, lamps, tiles'),
    n('cabinets', 'module', 'cabinetsOf(file, catalog)', 'room/cabinets.js: layout, the tree,', 'pieces, fronts, counts, problems'),
    n('tiles', 'module', 'layTiles / tiledSurfaces', 'room/tiles.js: the pieces, the count'),
    n('shapes', 'module', 'shapeOf / holesOf', 'library/shapes.js: a product as parts,', 'the makers\' rules'),
    n('result', 'memory', '{ hierarchy, problems, laid }', 'the tree (what is drawn); beside it the', 'cabinets\' problems, the tiles laid')
  ] },
  { id: 'screen', title: 'the page (app/app.js, Alpine): its modes', children: [
    n('v3', 'screen', '3D', 'app/view3d.js: show, layers, floors,', 'cameras, sun, holes, walk (core/walk.js)'),
    n('v2', 'screen', '2D', 'app/view2d.js planOf → core/plan.js', 'a sheet a floor, SVG'),
    n('book', 'screen', 'Documents', 'house/docs.js, room/docs.js → a book;', 'core/sheet.js evaluator, core/estimate.js'),
    n('cabmode', 'screen', 'Cabinet', 'app/cabinet.js: the file in tables,', 'designOf, elevationOf'),
    n('finish', 'screen', 'Finish (panel)', 'app/finish.js + room/finish.js:', 'metal, boards, the floor\'s tiles')
  ] },
  { id: 'out', title: 'downloads (to put in the repo by hand)', children: [
    n('xlsx', 'download', 'XLSX', 'the book, formulas live (SheetJS)'),
    n('cabx', 'download', '<room>.cabinets.json', 'Cabinet → Export (cabinetsText)'),
    n('finx', 'download', 'scene / cabinets JSON', 'Finish → Export (exportsOf)')
  ] }
];
const e = (from, to, label, kind = 'flow') => ({ from, to, label, kind });
const edges = [
  e('lib', 'catalog', 'read'), e('model', 'house', 'read'), e('scene', 'rooms', 'read'), e('cab', 'rooms', 'read'),
  e('catalog', 'house', 'Catalog'), e('house', 'rooms', 'H, a room\'s node'), e('rooms', 'cabinets', 'a cabinets file'), e('rooms', 'tiles', 'surfaces, tile, lay'),
  e('cabinets', 'shapes', 'a product'), e('rooms', 'shapes', 'a fixture'), e('rooms', 'result', 'nodes, problems, laid'), e('house', 'result', 'the tree'),
  e('appj', 'v3', 'layers, light, walker'), e('appj', 'v2', 'plan cuts'),
  e('result', 'v3', 'hierarchy'), e('result', 'v2', 'hierarchy'), e('result', 'book', 'hierarchy, laid, checks'),
  e('cab', 'book', 'read'), e('docs', 'book', 'read'), e('cab', 'cabmode', 'read'), e('scene', 'finish', 'read'),
  e('cabmode', 'house', 'Show in 3D: a draft', 'user'), e('finish', 'house', 'a choice: drafts', 'user'),
  e('book', 'xlsx', 'Download'), e('cabmode', 'cabx', 'Export'), e('finish', 'finx', 'Export')
];
return draw({
  title: 'Cyprus: the data flow',
  subtitle: 'From the repo\'s JSON to the screens and the downloads. Nothing is written back: a draft (Cabinet, Finish) lives in the page until a reload; an export is a download.',
  legend: [{ kind: 'data', text: 'a file of the repo' }, { kind: 'module', text: 'a function (its module)' }, { kind: 'memory', text: 'in memory' },
    { kind: 'screen', text: 'a mode on screen' }, { kind: 'download', text: 'a download' }, { edge: 'flow', text: 'data' }, { edge: 'user', text: 'a draft, the person\'s' }],
  children, edges, direction: 'DOWN', spacing: 24, layer: 50,
  footer: 'Made by doc/svg/make.mjs: the flow as the modules run it (written in doc/svg/flow.mjs from their code), laid out by ELK (elkjs, layered, orthogonal).'
});
}
