// doc/flow.svg: one flow a screen, one under another (one file, read by scrolling): streams into rivers into the ocean. The ocean: the output (the 3D view, the 2D view,
// the documents, the Cabinet editor); the springs: the repo's JSON files, each where it is read; the rivers: the modules, the
// data running from a module to the one that imports it; the tributaries: what the screen chooses, flowing in with the files.
// core/ is one band under it all. Made from the code: the reads and the imports found in the modules; what app/app.js hands each
// output is written here (OCEANS), and checked against app/app.js's imports, so it cannot go stale unseen.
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

/** a module's imports in the repo (paths from the repo's folder) @param {string} R @param {string} f */
const importsOf = (R, f) => [...readFileSync(join(R, f), 'utf8').matchAll(/^(?:import|export)\s+(?:[^;']*?\s+from\s+)?'([^']+)'/gm)]
  .map(m => m[1]).filter(t => !t.startsWith('http')).map(t => normalize(join(dirname(f), t)).replace(/\\/g, '/'));

/* what app/app.js hands each output (feeds), what it hands on between them (handoffs: [from, to, what]), and what the screen adds
   (tributaries: [who, what, into]) */
const DRAFTS = [['Cabinet', 'Show in 3D: its draft', 'house/assembly.js'], ['Finish', 'a finish: its drafts', 'house/assembly.js']];
const OCEANS = [
  { name: '3d', ocean: 'app/view3d.js', title: 'the 3D view', feeds: ['house/assembly.js', 'library/catalog.js', 'app/app.json'],
    tributaries: [['the panel', 'layers, floors, the sun, the camera', 'app/view3d.js'], ...DRAFTS] },
  { name: '2d', ocean: 'app/view2d.js', title: 'the 2D view', feeds: ['house/assembly.js', 'library/catalog.js', 'app/app.json'],
    tributaries: [['the panel', 'a floor, a room', 'app/view2d.js'], ...DRAFTS] },
  { name: 'documents', ocean: 'app/docs.js', title: 'the documents', feeds: ['house/assembly.js', 'library/catalog.js', 'house/docs.js', 'room/docs.js'],
    handoffs: [['house/assembly.js', 'house/docs.js', 'the tree, laid'], ['house/assembly.js', 'room/docs.js', 'a room as assembled'], ['library/catalog.js', 'house/docs.js'], ['library/catalog.js', 'room/docs.js']],
    tributaries: [['the panel', 'the house, a floor, a room', 'app/docs.js']] },
  { name: 'cabinet', ocean: 'app/cabinet.js', title: 'the Cabinet editor', feeds: ['house/assembly.js', 'library/catalog.js'],
    tributaries: [['the person', 'the tables, edited', 'app/cabinet.js']] }
];

/** @param {string} R  the repo's folder @returns {Promise<string>}  the flows, one under another, as one SVG */
export async function flowSvg(R) {
  const reads = readsOf(R), app = readFileSync(join(R, 'app/app.js'), 'utf8'), appImports = importsOf(R, 'app/app.js');
  const readers = new Map();
  for (const [m, f] of reads) readers.set(f, [...(readers.get(f) || []), m]);
  const twice = [...readers].filter(([, m]) => m.length > 1).map(([f, m]) => `${f} (${m.join(', ')})`);
  const id = s => s.replace(/[^\w]/g, '_');
  const out = [];
  for (const O of OCEANS) {
    for (const f of [O.ocean, ...O.feeds]) {
      const handed = f.endsWith('.json') ? app.includes(`'${f.split('/').pop()}'`) : appImports.includes(f);
      if (!handed) throw new Error(`doc/svg/flow.mjs: app/app.js does not take ${f} (OCEANS: ${O.name})`);
    }
    /* the rivers: the output, what it is handed, and all they import (core: one band) */
    const mods = new Set(), core = new Set(), todo = [O.ocean, ...O.feeds.filter(f => f.endsWith('.js'))];
    while (todo.length) {
      const f = /** @type {string} */ (todo.pop());
      if (f.startsWith('core/')) { core.add(f); continue; }
      if (mods.has(f) || f === 'types.js') continue;
      mods.add(f); todo.push(...importsOf(R, f));
    }
    const edges = [], seen = new Set();
    const add = (from, to, kind, label) => { const k = from + '>' + to; if (!seen.has(k)) { seen.add(k); edges.push({ from: id(from), to: id(to), kind, ...(label ? { label } : {}) }); } };
    for (const m of mods) for (const t of importsOf(R, m)) if (mods.has(t)) add(t, m, 'flow');
    for (const f of O.feeds) add(f, O.ocean, f.endsWith('.json') ? 'read' : 'flow', 'app/app.js');
    for (const [a, b, what] of O.handoffs || []) add(a, b, 'flow', 'app/app.js' + (what ? ': ' + what : ''));
    const springs = new Set(O.feeds.filter(f => f.endsWith('.json')));
    for (const [m, f] of reads) if (mods.has(m)) { springs.add(f); add(f, m, 'read'); }
    O.tributaries.forEach(([who, what, into], i) => edges.push({ from: 't' + i, to: id(into), kind: 'user' }));
    edges.push({ from: id(O.ocean), to: 'core', kind: 'order' });

    const node = (f, kind) => ({ id: id(f), kind, title: f.split('/').pop(), lines: kind === 'data' ? [readers.get(f)?.length > 1 ? 'read in ' + readers.get(f).length + ' places' : ''] .filter(Boolean) : [] });
    const byFolder = d => [...mods].filter(m => m.startsWith(d + '/') && m !== O.ocean).sort().map(m => node(m, 'module'));
    const children = [
      { id: 'springs', title: 'the springs: the repo\'s files', note: 'each where it is read', fill: '#fffdf5', children: [...springs].sort().map(f => ({ ...node(f, 'data'), title: f })) },
      ...['library', 'house', 'room', 'app'].map(d => ({ id: 'dir_' + d, title: d + '/', children: byFolder(d) })).filter(c => c.children.length),
      { id: 'trib', title: 'the tributaries: what the screen chooses', fill: '#f5fbf6', children: O.tributaries.map(([who, what], i) => ({ id: 't' + i, kind: 'screen', title: who, mono: false, lines: [what] })) },
      { id: id(O.ocean), kind: 'screen', title: O.title, mono: false, lines: [O.ocean] },
      { id: 'core', kind: 'memory', title: 'core/', lines: wrap([...core].sort().map(f => f.slice(5)), 60) }
    ];
    out.push(await draw({
      title: 'Cyprus: the flow into ' + O.title,
      subtitle: 'The springs (the files) run through the rivers (the modules: from a module to the one that imports it) into the ocean; app/app.js hands it what it is made of.'
        + (twice.length ? ' Read twice: ' + twice.join('; ') + '.' : ' Every file is read in one place.'),
      legend: [{ kind: 'data', text: 'a file of the repo' }, { kind: 'module', text: 'a module' }, { kind: 'screen', text: 'the screen' }, { kind: 'memory', text: 'core/: used under it all' },
        { edge: 'read', text: 'read' }, { edge: 'flow', text: 'data' }, { edge: 'user', text: 'chosen on the screen' }],
      children, edges, direction: 'DOWN', spacing: 22, layer: 44,
      footer: 'Made by doc/svg/make.mjs from the repository: the reads and imports from the code; what app/app.js hands each output from doc/svg/flow.mjs (OCEANS, checked against app/app.js); laid out by ELK.'
    }));
  }
  return stack(out);
}

/** SVGs one under another, as one: each at its own size, the widest setting the width; the markers once (the same in each) @param {string[]} svgs */
function stack(svgs, gap = 40) {
  let y = 0, width = 0, defs = '';
  const parts = svgs.map((svg, i) => {
    const [, w, h] = /** @type {RegExpMatchArray} */ (svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/)).map(Number);
    let inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    const d = inner.match(/<defs>[\s\S]*?<\/defs>/);
    if (d) { if (i === 0) defs = d[0]; inner = inner.replace(d[0], ''); }
    const part = `<svg x="0" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
    y += h + gap; width = Math.max(width, w);
    return part;
  });
  const height = y - gap;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Segoe UI, Helvetica, Arial, sans-serif">\n${defs}\n${parts.join('\n')}\n</svg>\n`;
}
