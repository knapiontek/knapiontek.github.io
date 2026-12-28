// doc/types.svg: the hierarchy's node types as assembleHouse builds them (who holds whom, how many, their layers),
// and the contracts of types.js (their fields, what each refers to, the modules that use it)
import { readFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { draw, wrap } from './render.mjs';
import { tagsOf } from './flow.mjs';

/** the house as assembleHouse builds it: each node type, how many, its layers and parts; each type under each parent type @param {string} R */
async function treeOf(R) {
  const real = globalThis.fetch;   // the library reads its files by fetch: here from the disk
  globalThis.fetch = async (u, i) => { const s = String(u); if (!s.startsWith('file:')) return real(u, i); try { return new Response(await readFile(fileURLToPath(s))); } catch { return new Response('', { status: 404 }); } };
  const { openCatalog } = await import(pathToFileURL(R + '/library/catalog.js').href);
  const { assembleHouse } = await import(pathToFileURL(R + '/house/assembly.js').href);
  const { hierarchy: H } = await assembleHouse(await openCatalog());
  const model = JSON.parse(readFileSync(join(R, 'house/model.json'), 'utf8')), written = new Set(), rooms = new Set();
  (function seen(n) { written.add(n.type); if (n.area) rooms.add(n.type); (n.children || []).forEach(seen); })(model);
  const edges = new Map(), types = new Map();
  const visit = (n, pt) => {
    const e = types.get(n.type) || { count: 0, layers: new Set(), parts: 0 }; e.count++; e.layers.add(H.layer(n)); e.parts += (n.parts || []).length; types.set(n.type, e);
    if (pt) { const k = pt + '>' + n.type; edges.set(k, (edges.get(k) || 0) + 1); }
    for (const c of n.children || []) visit(c, n.type);
  };
  visit(H.root, null);
  return { written, rooms, types: [...types].map(([t, e]) => ({ type: t, count: e.count, layers: [...e.layers], parts: e.parts })), edges: [...edges].map(([k, n]) => ({ from: k.split('>')[0], to: k.split('>')[1], n })) };
}

/** @param {string} R  the repo's folder */
export async function typesSvg(R) {
const tree = await treeOf(R);

/* --- the node types: a room's merged (a node with an area in the model); each by who makes it: the model's file, or the
   modules that say they add it (@diagram makes:, in the code); a type built that none says, or said and not built: a fault --- */
const MAKES = new Map();
for (const { file, note } of tagsOf(R).filter(t => t.what === 'makes')) for (const t of note.split(/,\s*/)) MAKES.set(t, [...(MAKES.get(t) || []), file]);
const built = new Set(tree.types.map(t => t.type).filter(t => !tree.written.has(t)));
for (const t of built) if (!MAKES.has(t)) throw new Error(`doc/svg: the node type ${t}: built, and no module says it makes it (@diagram makes:)`);
for (const t of MAKES.keys()) if (!built.has(t)) throw new Error(`doc/svg: the node type ${t}: said made (@diagram makes:), never built`);
const makerOf = t => tree.written.has(t) ? 'house/model.json' : /** @type {string[]} */ (MAKES.get(t)).join(', ');
const tid = t => 't_' + (tree.rooms.has(t) ? 'rooms' : t);
const types = new Map();
for (const t of tree.types) {
  const k = tid(t.type), e = types.get(k) || { types: [], count: 0, layers: new Set(), parts: 0 };
  e.types.push(t.type); e.count += t.count; t.layers.forEach(l => e.layers.add(l)); e.parts += t.parts; types.set(k, e);
}
const nodeOf = ([k, e]) => {
  const title = k === 't_rooms' ? 'a room' : e.types[0];
  const layers = [...e.layers].filter(l => l !== 'site');
  const lines = [`×${e.count}${e.parts ? ` · ${e.parts} parts` : ''}`];
  if (k === 't_rooms') lines.push(...wrap(e.types, 34));
  if (k === 't_product') lines.push(`${layers.length} layers by what it is:`, ...wrap(layers.slice(0, 8), 34), '…');
  else if (layers.length) lines.push(...wrap(layers, 34).map((l, i) => (i ? '' : 'layer ') + l));
  return { id: k, kind: 'node', title, lines };
};
const all = [...types];
const byMaker = new Map();
for (const [k, e] of all) { const m = makerOf(e.types[0]); byMaker.set(m, [...(byMaker.get(m) || []), [k, e]]); }
const nodeClusters = [...byMaker].map(([m, list], i) => ({ id: 'n_' + i, title: m, note: 'made by it', children: list.map(nodeOf) }));
const merged = new Map();
for (const e of tree.edges) { const k = tid(e.from) + '>' + tid(e.to); merged.set(k, (merged.get(k) || 0) + e.n); }
const childEdges = [...merged].filter(([k]) => k.split('>')[0] !== k.split('>')[1]).map(([k, n]) => ({ from: k.split('>')[0], to: k.split('>')[1], kind: 'child', label: '×' + n }));

/* --- the contracts --- */
const src = readFileSync(join(R, 'types.js'), 'utf8');
const H = readFileSync(join(R, 'core/hierarchy.js'), 'utf8');
const defs = [];
const parse = (text, file) => {
  for (const m of text.matchAll(/\/\*\*?\s*\n?\s*\*?\s*@typedef \{([\s\S]*?)\} (\w+)\s+([^\n*]*)([\s\S]*?)\*\//g)) {
    const [, body, name, about, rest] = m;
    const props = [...rest.matchAll(/@property \{[^}]*(?:\{[^}]*\}[^}]*)?\} \[?(\w+)\]?/g)].map(p => p[1]);
    const base = body.match(/^(\w+) &/)?.[1], inline = [...(base ? [base + ' &'] : []), ...[...body.matchAll(/(\w+)\??:/g)].map(p => p[1])];
    defs.push({ name, file, at: m.index, about: about.trim(), fields: props.length ? props : inline, body: body + rest });
  }
};
parse(src, 'types.js');
parse(H.slice(0, H.indexOf('export')), 'core/hierarchy.js');
const names = defs.map(d => d.name);
const users = new Map(names.map(n => [n, new Set()]));
const scan = d => { for (const f of readdirSync(join(R, d)).filter(f => f.endsWith('.js'))) {
  const t = readFileSync(join(R, d, f), 'utf8');
  for (const m of t.matchAll(/import\('[./]*(?:core\/)?(types|hierarchy)\.js'\)\.(\w+)/g)) users.get(m[2])?.add(d + '/' + f.replace('.js', ''));
} };
['app', 'core', 'house', 'room', 'library'].forEach(scan);
const typeNodes = defs.map(d => {
  const lines = [...wrap(d.fields, 40)];
  if (!d.fields.length) lines.push(d.body.replace(/\s+/g, ' ').slice(0, 40));
  const u = [...users.get(d.name)].sort();
  if (u.length) lines.push(...wrap(u, 40).map((l, i) => (i ? '  ' : 'used by ') + l));
  return { id: 'd_' + d.name, kind: 'type', title: d.name + (d.file === 'types.js' ? '' : '  (' + d.file + ')'), lines };
});
const refEdges = [];
for (const d of defs) for (const n of names) if (n !== d.name && new RegExp(`\\b${n}\\b`).test(d.body.replace(d.about, ''))) refEdges.push({ from: 'd_' + d.name, to: 'd_' + n, kind: 'ref' });
/* types.js's sections, one under another (a column, read by scrolling): each a comment line of its own in the file */
const SECTIONS = [...src.matchAll(/^\/\* (?:-+ )?([^*]+?)[:(\n]/gm)].map((m, i) => ({ id: 's_' + i, title: m[1].trim(), from: m.index }));
const sectionOf = d => d.file !== 'types.js' ? 's_hierarchy' : [...SECTIONS].reverse().find(s => d.at >= s.from)?.id ?? SECTIONS[0].id;
const sections = [...SECTIONS, { id: 's_hierarchy', title: 'core/hierarchy.js: the node' }]
  .map(s => ({ id: s.id, title: s.title, fill: '#ffffff', children: typeNodes.filter((t, i) => sectionOf(defs[i]) === s.id) }))
  .filter(s => s.children.length);
const order = sections.slice(1).map((s, i) => ({ from: sections[i].id, to: s.id, kind: 'order' }));
const contracts = { id: 'c_types', title: 'types.js: the contracts', note: 'what one module counts on from another; a module takes one by import(\'…/types.js\') in a comment', children: sections };

return draw({
  title: 'Cyprus: the types',
  subtitle: 'Above: the hierarchy as assembleHouse builds it (a node type under its parent, how many; its layers). Below: the contracts of types.js and the hierarchy\'s node, their fields and who uses them.',
  legend: [{ kind: 'node', text: 'a node type: ×count · parts · layers' }, { edge: 'child', text: 'holds (×children)' }, { kind: 'type', text: 'a contract: its fields, used by' }, { edge: 'ref', text: 'refers to' }],
  children: [{ id: 'nodes', title: 'the hierarchy (core/hierarchy.js): node types', note: 'counted on the house as built; a room\'s types merged', fill: '#fbfbfc', children: nodeClusters }, contracts],
  edges: [...childEdges, ...refEdges, { from: 'nodes', to: 'c_types', kind: 'order' }, ...order], direction: 'DOWN', spacing: 16, layer: 34,   // the contracts under the hierarchy: one column, read by scrolling
  footer: 'Made by doc/svg/make.mjs from the repository: the tree by running assembleHouse, the contracts from the typedefs; laid out by ELK (elkjs, layered, orthogonal).'
});
}
