// doc/flow.svg: the flow from the repo's files into the outputs, from the code alone (no list by hand): the springs (the JSON
// files, each where it is read), the rivers (the modules: data from a module to the one that imports it), app/app.js the
// junction, the oceans (the outputs it imports from app/). core/ is one band under it all.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { draw, wrap } from './render.mjs';

const FOLDERS = ['app', 'core', 'house', 'room', 'library'];

/**
 * The repo's JSON files each module reads (by readFormat, fetch or its own read): [module, file], a room's or a group's name as *.
 * @param {string} R  the repo's folder @returns {[string, string][]}
 */
export function readsOf(R) {
  const out = [];
  for (const d of FOLDERS) for (const f of readdirSync(join(R, d)).filter(f => f.endsWith('.js'))) {
    const src = readFileSync(join(R, d, f), 'utf8').split('\n').filter(l => /\b(readFormat|fetch|read)\(/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    for (const m of src.matchAll(/['`]([^'`\s]*?\.json)['`]/g)) {
      const file = normalize(join(d, m[1].replace(/\$\{[^}]*\}/g, '*'))).replace(/\\/g, '/');
      if (!out.some(([a, b]) => a === d + '/' + f && b === file)) out.push([d + '/' + f, file]);
    }
  }
  return out;
}

/**
 * The code's notes for the diagrams: every `@diagram <what>: <note>` line in the page, types.js and the modules: a folder's
 * or a file's note; `makes:` the node types a module adds. What a diagram needs and finds no note for is a fault.
 * @param {string} R  the repo's folder @returns {{ file: string, what: string, note: string }[]}
 */
export function tagsOf(R) {
  const files = ['index.html', 'types.js', ...FOLDERS.flatMap(d => readdirSync(join(R, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f))];
  return files.flatMap(file => [...readFileSync(join(R, file), 'utf8').matchAll(/@diagram ([^:\n]+): (.+?)\s*(?:-->)?$/gm)].map(m => ({ file, what: m[1], note: m[2] })));
}

/** the one note of what a diagram shows @param {ReturnType<typeof tagsOf>} tags @param {string} what @returns {string} */
export function noteOf(tags, what) {
  const n = tags.filter(t => t.what === what);
  if (n.length !== 1) throw new Error(`doc/svg: ${what}: ${n.length ? 'two @diagram notes' : 'no @diagram note in the code'}`);
  return n[0].note;
}

/** a module's imports in the repo (paths from the repo's folder) @param {string} R @param {string} f */
const importsOf = (R, f) => [...readFileSync(join(R, f), 'utf8').matchAll(/^(?:import|export)\s+(?:[^;']*?\s+from\s+)?'([^']+)'/gm)]
  .map(m => m[1]).filter(t => !t.startsWith('http')).map(t => normalize(join(dirname(f), t)).replace(/\\/g, '/'));

/**
 * The flow, from the code alone: the springs (the repo's files) run into the module that reads each; a module's data into
 * the one that imports it (the rivers); app/app.js the junction: what it imports from app/ are the outputs (the oceans:
 * the 3D and 2D views, the documents, the Cabinet editor, Finish), it hands them what it holds; an output takes from its own
 * imports too. core/ is one band under it all.
 * @param {string} R  the repo's folder @returns {Promise<string>}
 */
export async function flowSvg(R) {
  const reads = readsOf(R), APP = 'app/app.js';
  const readers = new Map();
  for (const [m, f] of reads) readers.set(f, [...(readers.get(f) || []), m]);
  const twice = [...readers].filter(([, m]) => m.length > 1).map(([f, m]) => `${f} (${m.join(', ')})`);
  const id = (/** @type {string} */ s) => s.replace(/[^\w]/g, '_');
  const oceans = importsOf(R, APP).filter(f => f.startsWith('app/'));
  /* every module the page reaches, from app/app.js down (core: one band) */
  const mods = new Set(), core = new Set(), todo = [APP];
  while (todo.length) {
    const f = /** @type {string} */ (todo.pop());
    if (f.startsWith('core/')) { core.add(f); continue; }
    if (mods.has(f) || f === 'types.js') continue;
    mods.add(f); todo.push(...importsOf(R, f));
  }
  const edges = [], seen = new Set();
  const add = (/** @type {string} */ from, /** @type {string} */ to, /** @type {string} */ kind) => { const k = from + '>' + to; if (!seen.has(k)) { seen.add(k); edges.push({ from: id(from), to: id(to), kind }); } };
  for (const m of mods) for (const t of importsOf(R, m)) if (mods.has(t)) {
    if (m === APP && oceans.includes(t)) add(APP, t, 'user');   // the junction hands an output what it holds
    else add(t, m, 'flow');
  }
  const springs = new Set();
  for (const [m, f] of reads) if (mods.has(m)) { springs.add(f); add(f, m, 'read'); }
  for (const o of oceans) edges.push({ from: id(o), to: 'core', kind: 'order' });

  const node = (/** @type {string} */ f, /** @type {string} */ kind) => ({ id: id(f), kind, title: f.split('/').pop(), lines: [] });
  const byFolder = (/** @type {string} */ d) => [...mods].filter(m => m.startsWith(d + '/') && m !== APP && !oceans.includes(m)).sort().map(m => node(m, 'module'));
  const children = [
    { id: 'springs', title: 'the springs: the repo\'s files', note: 'each where it is read', fill: '#fffdf5', children: [...springs].sort().map(f => ({ ...node(f, 'data'), title: f, lines: readers.get(f)?.length > 1 ? ['read in ' + readers.get(f).length + ' places'] : [] })) },
    ...['library', 'house', 'room', 'app'].map(d => ({ id: 'dir_' + d, title: d + '/', children: byFolder(d) })).filter(c => c.children.length),
    { id: id(APP), kind: 'memory', title: 'app.js', lines: ['the junction: hands the outputs', 'what it holds'] },
    { id: 'oceans', title: 'the oceans: the outputs', fill: '#f5fbf6', children: oceans.map(o => ({ id: id(o), kind: 'screen', title: o.split('/').pop(), lines: [] })) },
    { id: 'core', kind: 'memory', title: 'core/', lines: wrap([...core].sort().map(f => f.slice(5)), 60) }
  ];
  return draw({
    title: 'Cyprus: the flow from the files into the outputs',
    subtitle: 'The springs (the files) run into the module that reads each, a module\'s data into the one that imports it, into app/app.js, which hands the outputs what it holds; an output takes from its own imports too.'
      + (twice.length ? ' Read twice: ' + twice.join('; ') + '.' : ' Every file is read in one place.'),
    legend: [{ kind: 'data', text: 'a file of the repo' }, { kind: 'module', text: 'a module' }, { kind: 'screen', text: 'an output' }, { kind: 'memory', text: 'app.js; core/: used under it all' },
      { edge: 'read', text: 'read' }, { edge: 'flow', text: 'data (to the importer)' }, { edge: 'user', text: 'handed by app.js' }],
    children, edges, direction: 'DOWN', spacing: 22, layer: 44,
    footer: 'Made by doc/svg/make.mjs from the code alone: the reads and the imports; nothing written by hand. Laid out by ELK.'
  });
}
