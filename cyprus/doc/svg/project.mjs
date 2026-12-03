// doc/project.svg: the folders, their modules (what each exports), the files they read, who imports whom
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { draw, wrap } from './render.mjs';

/** @param {string} R  the repo's folder */
export async function projectSvg(R) {
const FOLDERS = { '': 'the page', app: 'the app: its modes and settings', core: 'general code, no project', house: 'the site and the house', room: 'what stands in the rooms', library: 'the outside world: products, materials, shops' };
const js = d => readdirSync(join(R, d)).filter(f => f.endsWith('.js')).sort().map(f => (d ? d + '/' : '') + f);
const files = ['index.html', 'types.js', ...['app', 'core', 'house', 'room', 'library'].flatMap(js)];
const exportsOf = f => [...readFileSync(join(R, f), 'utf8').matchAll(/^export (?:async )?(?:function|const|let) (\w+)/gm)].map(m => m[1]);
const id = f => f.replace(/[^\w]/g, '_');

/* the data files: by kind, as the modules read them */
const rooms = readdirSync(join(R, 'room')).filter(f => f.endsWith('.scene.json')).length;
const DATA = {
  'app/app.json': ['layers of the panel; view: edges,', 'light, plans, the walker'],
  'house/model.json': ['the site and the house as a tree:', 'nodes, their types, openings, rooms'],
  'room/*.scene.json': [`${rooms} rooms: where things stand, tiles,`, 'fixtures, lamps, metal'],
  'room/*.cabinets.json': ['the designer\'s cabinets: materials,', 'settings, groups, components, notes'],
  'room/*.docs.json': ['what Documents say beyond the model:', 'estimate items, cut-list blocks, notes'],
  'library/catalog.json': ['the product groups, in order'],
  'library/products/*.json': [`${readdirSync(join(R, 'library/products')).filter(f => f.endsWith('.json')).length} groups: products as sold and sized`],
  'library/materials.json': ['how a material looks (3D, 2D)'],
  'library/shops.json': ['the shops and workshops'],
  'library/textures/*.json': ['a decor\'s or a tile\'s images']
};
const READS = [
  ['app/app.js', 'app/app.json'], ['app/app.js', 'room/*.cabinets.json'], ['app/app.js', 'room/*.scene.json'],
  ['house/assembly.js', 'house/model.json'],
  ['room/assembly.js', 'room/*.scene.json'], ['room/assembly.js', 'room/*.cabinets.json'],
  ['room/docs.js', 'room/*.cabinets.json'], ['room/docs.js', 'room/*.docs.json'],
  ['library/catalog.js', 'library/catalog.json'], ['library/catalog.js', 'library/products/*.json'], ['library/catalog.js', 'library/materials.json'],
  ['library/catalog.js', 'library/shops.json'], ['library/catalog.js', 'library/textures/*.json']
];
const CDN = { three: ['three.js 0.187', 'jsDelivr: the 3D, OrbitControls'], alpine: ['Alpine 3.14', 'jsDelivr: the page\'s state'], xlsx: ['SheetJS 0.18', 'cdnjs: the XLSX, loaded when asked'] };

const edges = [], seen = new Set();
const add = (from, to, kind) => { const k = from + '>' + to; if (!seen.has(k)) { seen.add(k); edges.push({ from, to, kind }); } };
for (const f of files) {
  const src = readFileSync(join(R, f), 'utf8');
  for (const m of src.matchAll(/^import\s+(?:[\s\S]*?\s+from\s+)?'([^']+)'/gm)) {
    const t = m[1];
    if (t.startsWith('http')) add(id(f), t.includes('three') ? 'cdn_three' : 'cdn_x', 'cdn');
    else add(id(f), id(normalize(join(dirname(f), t)).replace(/\\/g, '/')), 'import');
  }
}
add('index_html', 'app_app_js', 'import'); add('index_html', 'cdn_alpine', 'cdn'); add('index_html', 'core_ui_css', 'import'); add('app_docs_js', 'cdn_xlsx', 'cdn');
for (const [a, b] of READS) add(id(a), id(b), 'read');

const moduleNode = f => {
  const ex = exportsOf(f);
  let lines = ex.length ? wrap(ex, 46) : [];
  if (f === 'types.js') lines = ['the contracts between modules (types only)'];
  if (lines.length > 4) { const rest = ex.length - wrap(ex, 46).slice(0, 3).join(' ').split(',').length; lines = [...lines.slice(0, 3), `… ${rest} more`]; }
  return { id: id(f), kind: f === 'index.html' ? 'page' : 'module', title: f.split('/').pop(), lines };
};
const clusters = Object.entries(FOLDERS).map(([d, note]) => ({
  id: 'dir_' + (d || 'root'), title: d ? d + '/' : 'cyprus/', note,
  children: [
    ...files.filter(f => (f.includes('/') ? f.split('/')[0] : '') === d).map(moduleNode),
    ...(d === 'core' ? [{ id: 'core_ui_css', kind: 'page', title: 'ui.css', lines: ['the screen\'s look, light and dark'] }] : []),
    ...Object.entries(DATA).filter(([p]) => p.split('/')[0] === d).map(([p, lines]) => ({ id: id(p), kind: 'data', title: p.slice(d.length + 1), lines }))
  ]
}));
const cdn = { id: 'dir_cdn', title: 'CDN', note: 'nothing is loaded locally', fill: '#faf7ff', stroke: '#cdbfe8', children: Object.entries(CDN).map(([k, [t, l]]) => ({ id: 'cdn_' + k, kind: 'cdn', title: t, mono: false, lines: [l] })) };

return draw({
  title: 'Cyprus: the project',
  subtitle: 'Folders, their modules with what each exports, the JSON each reads; an arrow: who uses whom. Types only (import(…) in comments) are left out: doc/types.svg. Tests: test/<module path>, one each.',
  legend: [{ kind: 'module', text: 'module (.js)' }, { kind: 'data', text: 'data (JSON, read only)' }, { kind: 'page', text: 'page, style' }, { kind: 'cdn', text: 'library from a CDN' },
    { edge: 'import', text: 'imports' }, { edge: 'read', text: 'reads (fetch)' }, { edge: 'cdn', text: 'loads' }],
  children: [...clusters, cdn], edges, direction: 'DOWN', spacing: 22, layer: 40, extra: { 'elk.layered.mergeEdges': 'true' }
});
}
